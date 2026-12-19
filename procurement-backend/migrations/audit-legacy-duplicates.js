require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const crypto = require('crypto');
const mysql = require('mysql2/promise');
const { decryptVendorData } = require('../src/services/encryption.service');

const normalizeEmail = (val) => {
    if (val === undefined || val === null) {
        return null;
    }
    const cleaned = String(val).trim().toLowerCase();
    return cleaned === '' ? null : cleaned;
};

const normalizeMobile = (val) => {
    if (val === undefined || val === null) {
        return null;
    }
    const digits = String(val).replace(/\D/g, '');
    if (!digits) {
        return null;
    }
    if (digits.length === 12 && digits.startsWith('91')) {
        return digits.slice(2);
    }
    if (digits.length === 11 && digits.startsWith('0')) {
        return digits.slice(1);
    }
    return digits;
};

const normalizeGst = (val) => {
    if (val === undefined || val === null) {
        return null;
    }
    const cleaned = String(val).trim().toUpperCase();
    return cleaned === '' ? null : cleaned;
};

const maskPan = (pan) => {
    if (!pan || pan.length < 4) {
        return '***';
    }
    return `${pan.slice(0, 2)}******${pan.slice(-2)}`;
};

const computePanHash = (upperPan) => {
    const hashKey = process.env.VENDOR_DATA_HASH_KEY || process.env.VENDOR_DATA_ENCRYPTION_KEY;
    if (!hashKey) {
        throw new Error('VENDOR_DATA_HASH_KEY or VENDOR_DATA_ENCRYPTION_KEY is required');
    }
    return crypto.createHmac('sha256', hashKey).update(upperPan).digest('hex');
};

const extractTrailingSeqNumber = (code, prefix) => {
    if (!code || typeof code !== 'string') {
        return 0;
    }
    const re = new RegExp(`^${prefix}-([0-9]+)$`);
    const match = code.trim().match(re);
    return match ? Number(match[1]) : 0;
};

const groupDuplicates = (items, keyFn) => {
    const map = new Map();
    for (const item of items) {
        const key = keyFn(item);
        if (!key) {
            continue;
        }
        if (!map.has(key)) {
            map.set(key, []);
        }
        map.get(key).push(item);
    }

    const duplicates = [];
    for (const [key, list] of map.entries()) {
        if (list.length > 1) {
            duplicates.push({ key, count: list.length, rows: list });
        }
    }
    return duplicates;
};

const recordCrossTableValue = (ownerMap, normalizedValue, ownerKey, sourceRecord) => {
    if (!normalizedValue) {
        return;
    }
    if (!ownerMap.has(normalizedValue)) {
        ownerMap.set(normalizedValue, new Map());
    }
    const entityOwners = ownerMap.get(normalizedValue);
    if (!entityOwners.has(ownerKey)) {
        entityOwners.set(ownerKey, []);
    }
    entityOwners.get(ownerKey).push(sourceRecord);
};

const collectCrossTableConflicts = (ownerMap, fieldLabel) => {
    const conflicts = [];
    for (const [value, entityOwners] of ownerMap.entries()) {
        if (entityOwners.size > 1) {
            const owners = [];
            for (const [ownerKey, sources] of entityOwners.entries()) {
                owners.push({ ownerKey, sources });
            }
            conflicts.push({ field: fieldLabel, value, distinctEntityCount: entityOwners.size, owners });
        }
    }
    return conflicts;
};

const runAudit = async () => {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME
    });

    try {
        await connection.query('SET SESSION TRANSACTION READ ONLY');

        const [tables] = await connection.query(
            `SELECT TABLE_NAME
             FROM INFORMATION_SCHEMA.TABLES
             WHERE TABLE_SCHEMA = DATABASE()`
        );
        const tableSet = new Set(tables.map((t) => t.TABLE_NAME));

        const [userCols] = await connection.query(
            `SELECT COLUMN_NAME
             FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users'`
        );
        const userColSet = new Set(userCols.map((c) => c.COLUMN_NAME));

        const userSelectCols = [
            'user_id',
            'username',
            'role',
            'supplier_id',
            'full_name',
            'email',
            userColSet.has('mobile') ? 'mobile' : 'NULL AS mobile',
            'is_active'
        ];
        const [users] = await connection.query(
            `SELECT ${userSelectCols.join(', ')} FROM users ORDER BY user_id ASC`
        );

        const [suppliers] = await connection.query(
            `SELECT supplier_id, supplier_code, supplier_name, phone, email, gst_number, is_active
             FROM suppliers
             ORDER BY supplier_id ASC`
        );

        let profiles = [];
        if (tableSet.has('vendor_profiles')) {
            const [vpCols] = await connection.query(
                `SELECT COLUMN_NAME
                 FROM INFORMATION_SCHEMA.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles'`
            );
            const vpColSet = new Set(vpCols.map((c) => c.COLUMN_NAME));

            const [vpRows] = await connection.query(
                `SELECT profile_id, supplier_id, vendor_code,
                        ${vpColSet.has('registration_code') ? 'registration_code' : 'NULL AS registration_code'},
                        approval_status, approval_type,
                        vendor_name, email_1, mobile_1, gst_registered, gst_number, encrypted_pan
                 FROM vendor_profiles
                 ORDER BY supplier_id ASC`
            );
            profiles = vpRows;
        }

        let sequences = [];
        if (tableSet.has('vendor_code_sequences')) {
            const [seqRows] = await connection.query(
                `SELECT seq_key, last_number, updated_at FROM vendor_code_sequences`
            );
            sequences = seqRows;
        }

        let docCount = 0;
        if (tableSet.has('vendor_documents')) {
            const [docRows] = await connection.query(`SELECT COUNT(*) AS cnt FROM vendor_documents`);
            docCount = Number(docRows[0]?.cnt || 0);
        }

        // 1. Per-table duplicates
        const duplicateUserEmails = groupDuplicates(users, (u) => normalizeEmail(u.email)).map((g) => ({
            normalizedEmail: g.key,
            count: g.count,
            users: g.rows.map((r) => ({
                user_id: r.user_id,
                username: r.username,
                role: r.role,
                supplier_id: r.supplier_id,
                is_active: Boolean(r.is_active)
            }))
        }));

        const duplicateProfileEmails = groupDuplicates(profiles, (p) => normalizeEmail(p.email_1)).map((g) => ({
            normalizedEmail: g.key,
            count: g.count,
            profiles: g.rows.map((r) => ({
                profile_id: r.profile_id,
                supplier_id: r.supplier_id,
                vendor_code: r.vendor_code,
                approval_status: r.approval_status,
                approval_type: r.approval_type
            }))
        }));

        const duplicateSupplierEmails = groupDuplicates(suppliers, (s) => normalizeEmail(s.email)).map((g) => ({
            normalizedEmail: g.key,
            count: g.count,
            suppliers: g.rows.map((r) => ({
                supplier_id: r.supplier_id,
                supplier_code: r.supplier_code,
                supplier_name: r.supplier_name,
                is_active: Boolean(r.is_active)
            }))
        }));

        const duplicateProfileMobiles = groupDuplicates(profiles, (p) => normalizeMobile(p.mobile_1)).map((g) => ({
            normalizedMobile: g.key,
            count: g.count,
            profiles: g.rows.map((r) => ({
                profile_id: r.profile_id,
                supplier_id: r.supplier_id,
                vendor_code: r.vendor_code,
                raw_mobile_1: r.mobile_1
            }))
        }));

        const duplicateSupplierPhones = groupDuplicates(suppliers, (s) => normalizeMobile(s.phone)).map((g) => ({
            normalizedMobile: g.key,
            count: g.count,
            suppliers: g.rows.map((r) => ({
                supplier_id: r.supplier_id,
                supplier_code: r.supplier_code,
                raw_phone: r.phone
            }))
        }));

        // 2. Cross-table Email & Mobile uniqueness (same supplier_id allowed)
        const emailOwners = new Map();
        const mobileOwners = new Map();

        for (const u of users) {
            const ownerKey = u.supplier_id ? `supplier:${u.supplier_id}` : `user:${u.user_id}`;
            recordCrossTableValue(emailOwners, normalizeEmail(u.email), ownerKey, { table: 'users', user_id: u.user_id, role: u.role, supplier_id: u.supplier_id });
            recordCrossTableValue(mobileOwners, normalizeMobile(u.mobile), ownerKey, { table: 'users', user_id: u.user_id, role: u.role, supplier_id: u.supplier_id });
        }
        for (const s of suppliers) {
            const ownerKey = `supplier:${s.supplier_id}`;
            recordCrossTableValue(emailOwners, normalizeEmail(s.email), ownerKey, { table: 'suppliers', supplier_id: s.supplier_id, supplier_code: s.supplier_code });
            recordCrossTableValue(mobileOwners, normalizeMobile(s.phone), ownerKey, { table: 'suppliers', supplier_id: s.supplier_id, supplier_code: s.supplier_code });
        }
        for (const p of profiles) {
            const ownerKey = `supplier:${p.supplier_id}`;
            recordCrossTableValue(emailOwners, normalizeEmail(p.email_1), ownerKey, { table: 'vendor_profiles', profile_id: p.profile_id, supplier_id: p.supplier_id, vendor_code: p.vendor_code });
            recordCrossTableValue(mobileOwners, normalizeMobile(p.mobile_1), ownerKey, { table: 'vendor_profiles', profile_id: p.profile_id, supplier_id: p.supplier_id, vendor_code: p.vendor_code });
        }

        const crossTableEmailConflicts = collectCrossTableConflicts(emailOwners, 'email');
        const crossTableMobileConflicts = collectCrossTableConflicts(mobileOwners, 'mobile');

        // 3. GSTIN duplicates & explicit proposed cleanup report (no automatic changes)
        const duplicateProfileGst = groupDuplicates(profiles, (p) => normalizeGst(p.gst_number)).map((g) => ({
            gstNumber: g.key,
            count: g.count,
            profiles: g.rows.map((r) => ({
                profile_id: r.profile_id,
                supplier_id: r.supplier_id,
                vendor_code: r.vendor_code,
                approval_type: r.approval_type
            }))
        }));

        const duplicateSupplierGst = groupDuplicates(suppliers, (s) => normalizeGst(s.gst_number)).map((g) => ({
            gstNumber: g.key,
            count: g.count,
            suppliers: g.rows.map((r) => ({
                supplier_id: r.supplier_id,
                supplier_code: r.supplier_code,
                supplier_name: r.supplier_name
            }))
        }));

        const gstProposedChanges = [];
        for (const p of profiles) {
            if (p.gst_number !== null) {
                const norm = normalizeGst(p.gst_number);
                if (norm === null || p.gst_number !== norm) {
                    gstProposedChanges.push({
                        table: 'vendor_profiles',
                        profile_id: p.profile_id,
                        supplier_id: p.supplier_id,
                        vendor_code: p.vendor_code,
                        current_gst: p.gst_number,
                        proposed_gst: norm
                    });
                }
            }
        }
        for (const s of suppliers) {
            if (s.gst_number !== null) {
                const norm = normalizeGst(s.gst_number);
                if (norm === null || s.gst_number !== norm) {
                    gstProposedChanges.push({
                        table: 'suppliers',
                        supplier_id: s.supplier_id,
                        supplier_code: s.supplier_code,
                        current_gst: s.gst_number,
                        proposed_gst: norm
                    });
                }
            }
        }

        const nonStandardLegacyGst = suppliers
            .filter((s) => {
                const g = normalizeGst(s.gst_number);
                return g && !/^[0-9A-Z]{15}$/.test(g);
            })
            .map((s) => ({
                supplier_id: s.supplier_id,
                supplier_code: s.supplier_code,
                gst_number: s.gst_number
            }));

        // 4. Encrypted PAN audit (in-memory decrypt; never log raw PAN or ciphertext)
        const decryptedPanRecords = [];
        const panDecryptErrors = [];
        for (const p of profiles) {
            if (!p.encrypted_pan) {
                continue;
            }
            try {
                const plainPan = String(decryptVendorData(p.encrypted_pan)).trim().toUpperCase();
                decryptedPanRecords.push({
                    profile_id: p.profile_id,
                    supplier_id: p.supplier_id,
                    vendor_code: p.vendor_code,
                    maskedPan: maskPan(plainPan),
                    panHashPrefix: computePanHash(plainPan).slice(0, 12),
                    panHash: computePanHash(plainPan)
                });
            } catch (err) {
                panDecryptErrors.push({
                    profile_id: p.profile_id,
                    supplier_id: p.supplier_id,
                    vendor_code: p.vendor_code || null,
                    registration_code: p.registration_code || null,
                    error: err.message
                });
            }
        }

        const duplicatePanRecords = groupDuplicates(decryptedPanRecords, (r) => r.panHash).map((g) => ({
            panHashPrefix: g.key.slice(0, 12),
            maskedPan: g.rows[0].maskedPan,
            count: g.count,
            profiles: g.rows.map((r) => ({
                profile_id: r.profile_id,
                supplier_id: r.supplier_id,
                vendor_code: r.vendor_code
            }))
        }));

        // 5. Cross-table entity consistency (users <-> suppliers <-> vendor_profiles)
        const supplierMap = new Map(suppliers.map((s) => [s.supplier_id, s]));
        const profileMap = new Map(profiles.map((p) => [p.supplier_id, p]));

        const supplierUsersMissingEntities = users
            .filter((u) => u.role === 'SUPPLIER')
            .filter((u) => !u.supplier_id || !supplierMap.has(u.supplier_id) || !profileMap.has(u.supplier_id))
            .map((u) => ({
                user_id: u.user_id,
                username: u.username,
                supplier_id: u.supplier_id,
                hasSupplier: Boolean(u.supplier_id && supplierMap.has(u.supplier_id)),
                hasProfile: Boolean(u.supplier_id && profileMap.has(u.supplier_id))
            }));

        const suppliersMissingProfiles = suppliers
            .filter((s) => !profileMap.has(s.supplier_id))
            .map((s) => ({
                supplier_id: s.supplier_id,
                supplier_code: s.supplier_code,
                supplier_name: s.supplier_name
            }));

        const crossTableEntityMismatches = [];
        for (const u of users) {
            if (!u.supplier_id) continue;
            const vp = profileMap.get(u.supplier_id);
            const sup = supplierMap.get(u.supplier_id);
            const emails = new Set([normalizeEmail(u.email), vp ? normalizeEmail(vp.email_1) : null, sup ? normalizeEmail(sup.email) : null].filter(Boolean));
            const mobiles = new Set([normalizeMobile(u.mobile), vp ? normalizeMobile(vp.mobile_1) : null, sup ? normalizeMobile(sup.phone) : null].filter(Boolean));
            if (emails.size > 1 || mobiles.size > 1) {
                crossTableEntityMismatches.push({
                    user_id: u.user_id,
                    supplier_id: u.supplier_id,
                    distinctEmails: [...emails],
                    distinctMobiles: [...mobiles]
                });
            }
        }

        // 6. Sequence reconciliation check across users, suppliers, vendor_profiles
        const seqMap = new Map(sequences.map((s) => [s.seq_key, Number(s.last_number || 0)]));
        let expectedReg = seqMap.get('REG') || 0;
        let expectedVnd = seqMap.get('VND') || 0;
        for (const p of profiles) {
            expectedReg = Math.max(expectedReg, extractTrailingSeqNumber(p.registration_code, 'REG'));
            expectedVnd = Math.max(expectedVnd, extractTrailingSeqNumber(p.vendor_code, 'VND'));
        }
        for (const s of suppliers) {
            expectedReg = Math.max(expectedReg, extractTrailingSeqNumber(s.supplier_code, 'REG'));
            expectedVnd = Math.max(expectedVnd, extractTrailingSeqNumber(s.supplier_code, 'VND'));
        }
        for (const u of users) {
            expectedReg = Math.max(expectedReg, extractTrailingSeqNumber(u.username, 'REG'));
            expectedVnd = Math.max(expectedVnd, extractTrailingSeqNumber(u.username, 'VND'));
        }

        const report = {
            database: process.env.DB_NAME,
            readOnlyVerified: true,
            schemaStatus: {
                totalTables: tableSet.size,
                hasVendorProfiles: tableSet.has('vendor_profiles'),
                hasVendorDocuments: tableSet.has('vendor_documents'),
                hasVendorProfileHistory: tableSet.has('vendor_profile_history'),
                hasVendorCodeSequences: tableSet.has('vendor_code_sequences'),
                hasMustChangePasswordCol: userColSet.has('must_change_password'),
                hasNormalizedEmailCol: userColSet.has('normalized_email'),
                hasPendingVendorRegistrations: tableSet.has('pending_vendor_registrations'),
                hasVerificationOtps: tableSet.has('verification_otps')
            },
            summaryCounts: {
                users: users.length,
                suppliers: suppliers.length,
                vendorProfiles: profiles.length,
                vendorDocuments: docCount,
                encryptedPanRows: decryptedPanRecords.length
            },
            usersSummary: users.map((u) => ({
                user_id: u.user_id,
                username: u.username,
                role: u.role,
                supplier_id: u.supplier_id,
                email: u.email,
                is_active: Boolean(u.is_active)
            })),
            sequences,
            expectedReconciledSequences: {
                REG: expectedReg,
                VND: expectedVnd
            },
            existingCodes: {
                suppliers: suppliers.map((s) => ({
                    supplier_id: s.supplier_id,
                    supplier_code: s.supplier_code,
                    is_active: Boolean(s.is_active)
                })),
                profiles: profiles.map((p) => ({
                    profile_id: p.profile_id,
                    supplier_id: p.supplier_id,
                    vendor_code: p.vendor_code,
                    registration_code: p.registration_code,
                    approval_status: p.approval_status,
                    approval_type: p.approval_type
                }))
            },
            duplicates: {
                userEmails: duplicateUserEmails,
                vendorProfileEmails: duplicateProfileEmails,
                supplierEmails: duplicateSupplierEmails,
                vendorProfileMobiles: duplicateProfileMobiles,
                supplierPhones: duplicateSupplierPhones,
                vendorProfileGst: duplicateProfileGst,
                supplierGst: duplicateSupplierGst,
                encryptedPan: duplicatePanRecords,
                crossTableEmailConflicts,
                crossTableMobileConflicts
            },
            anomalies: {
                panDecryptErrors,
                gstProposedChanges,
                nonStandardLegacyGst,
                supplierUsersMissingEntities,
                suppliersMissingProfiles,
                crossTableEntityMismatches
            },
            uniqueConstraintReadiness: {
                usersNormalizedEmailReady: duplicateUserEmails.length === 0,
                vendorProfileEmail1Ready: duplicateProfileEmails.length === 0,
                vendorProfileMobile1Ready: duplicateProfileMobiles.length === 0,
                vendorProfileGstReady: duplicateProfileGst.length === 0 && gstProposedChanges.filter((c) => c.table === 'vendor_profiles').length === 0,
                panHashIndexReady: duplicatePanRecords.length === 0 && panDecryptErrors.length === 0,
                crossTableIdentityClean: crossTableEmailConflicts.length === 0 && crossTableMobileConflicts.length === 0
            }
        };

        console.log(JSON.stringify(report, null, 2));
    } finally {
        await connection.end();
    }
};

runAudit().catch((err) => {
    console.error('Audit failed:', err.message);
    process.exit(1);
});
