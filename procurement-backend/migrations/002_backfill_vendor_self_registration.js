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

const runBackfill = async ({ dryRun = false } = {}) => {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME
    });

    try {
        // Inspect which Migration 002 columns/tables currently exist
        const [cols] = await connection.query(
            `SELECT TABLE_NAME, COLUMN_NAME
             FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME IN ('users', 'vendor_profiles', 'vendor_code_sequences')`
        );
        const colSet = new Set(cols.map((c) => `${c.TABLE_NAME}.${c.COLUMN_NAME}`));

        const required002Cols = [
            'users.normalized_email',
            'users.mobile',
            'users.normalized_mobile',
            'users.email_verified',
            'users.mobile_verified',
            'vendor_profiles.registration_code',
            'vendor_profiles.registration_source',
            'vendor_profiles.normalized_email_1',
            'vendor_profiles.normalized_mobile_1',
            'vendor_profiles.pan_hash'
        ];
        const missing002Cols = required002Cols.filter((rc) => !colSet.has(rc));
        const schema002Applied = missing002Cols.length === 0;

        if (!dryRun && !schema002Applied) {
            throw new Error(
                `Migration 002 schema columns missing: ${missing002Cols.join(', ')}. Execute 002_vendor_self_registration.sql first.`
            );
        }

        if (dryRun) {
            // Strictly read-only mode: zero UPDATE, zero INSERT, zero locks beyond snapshot
            await connection.query('SET SESSION TRANSACTION READ ONLY');
            await connection.beginTransaction();
        } else {
            await connection.beginTransaction();
        }

        const lockSuffix = dryRun ? '' : ' FOR UPDATE';

        const userSelectCols = [
            'u.user_id',
            'u.username',
            'u.role',
            'u.supplier_id',
            'u.email',
            'u.is_active',
            colSet.has('users.normalized_email') ? 'u.normalized_email' : 'NULL AS normalized_email',
            colSet.has('users.mobile') ? 'u.mobile' : 'NULL AS mobile',
            colSet.has('users.normalized_mobile') ? 'u.normalized_mobile' : 'NULL AS normalized_mobile',
            colSet.has('users.email_verified') ? 'u.email_verified' : '0 AS email_verified',
            's.phone AS supplier_phone',
            's.email AS supplier_email',
            'vp.mobile_1 AS profile_mobile_1',
            'vp.email_1 AS profile_email_1'
        ];

        const [users] = await connection.query(
            `SELECT ${userSelectCols.join(', ')}
             FROM users u
             LEFT JOIN suppliers s ON s.supplier_id = u.supplier_id
             LEFT JOIN vendor_profiles vp ON vp.supplier_id = u.supplier_id
             ORDER BY u.user_id ASC${lockSuffix}`
        );

        const [suppliers] = await connection.query(
            `SELECT supplier_id, supplier_code, supplier_name, phone, email, gst_number, is_active
             FROM suppliers
             ORDER BY supplier_id ASC${lockSuffix}`
        );

        const profileSelectCols = [
            'vp.profile_id',
            'vp.supplier_id',
            'vp.vendor_code',
            'vp.approval_type',
            colSet.has('vendor_profiles.registration_code') ? 'vp.registration_code' : 'NULL AS registration_code',
            colSet.has('vendor_profiles.registration_source') ? 'vp.registration_source' : 'NULL AS registration_source',
            'vp.email_1',
            colSet.has('vendor_profiles.normalized_email_1') ? 'vp.normalized_email_1' : 'NULL AS normalized_email_1',
            'vp.mobile_1',
            colSet.has('vendor_profiles.normalized_mobile_1') ? 'vp.normalized_mobile_1' : 'NULL AS normalized_mobile_1',
            'vp.gst_number',
            'vp.encrypted_pan',
            colSet.has('vendor_profiles.pan_hash') ? 'vp.pan_hash' : 'NULL AS pan_hash',
            's.email AS supplier_email',
            's.phone AS supplier_phone'
        ];

        const [profiles] = await connection.query(
            `SELECT ${profileSelectCols.join(', ')}
             FROM vendor_profiles vp
             INNER JOIN suppliers s ON s.supplier_id = vp.supplier_id
             ORDER BY vp.profile_id ASC${lockSuffix}`
        );

        const [existingSeqRows] = await connection.query(
            `SELECT seq_key, last_number FROM vendor_code_sequences ORDER BY seq_key ASC${lockSuffix}`
        );

        // 1. Cross-table Email & Mobile uniqueness check across users, suppliers, vendor_profiles
        //    Records linked to the same supplier_id share ownerKey = `supplier:${supplier_id}`.
        const emailOwners = new Map();
        const mobileOwners = new Map();
        const crossTableEntityMismatches = [];

        for (const u of users) {
            const ownerKey = u.supplier_id ? `supplier:${u.supplier_id}` : `user:${u.user_id}`;
            const uEmail = normalizeEmail(u.email);
            const uMobile = normalizeMobile(u.mobile);
            recordCrossTableValue(emailOwners, uEmail, ownerKey, { table: 'users', user_id: u.user_id, role: u.role, supplier_id: u.supplier_id });
            recordCrossTableValue(mobileOwners, uMobile, ownerKey, { table: 'users', user_id: u.user_id, role: u.role, supplier_id: u.supplier_id });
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

        // Check if same supplier_id has inconsistent email/mobile between users, suppliers, vendor_profiles
        const supById = new Map(suppliers.map((s) => [Number(s.supplier_id), s]));
        const profBySupId = new Map(profiles.map((p) => [Number(p.supplier_id), p]));
        for (const u of users) {
            if (!u.supplier_id) continue;
            const sid = Number(u.supplier_id);
            const s = supById.get(sid);
            const p = profBySupId.get(sid);
            const emails = new Set([normalizeEmail(u.email), s ? normalizeEmail(s.email) : null, p ? normalizeEmail(p.email_1) : null].filter(Boolean));
            const mobiles = new Set([normalizeMobile(u.mobile), s ? normalizeMobile(s.phone) : null, p ? normalizeMobile(p.mobile_1) : null].filter(Boolean));
            if (emails.size > 1 || mobiles.size > 1) {
                crossTableEntityMismatches.push({
                    supplier_id: sid,
                    user_id: u.user_id,
                    distinctEmails: [...emails],
                    distinctMobiles: [...mobiles]
                });
            }
        }

        const crossTableEmailConflicts = collectCrossTableConflicts(emailOwners, 'email');
        const crossTableMobileConflicts = collectCrossTableConflicts(mobileOwners, 'mobile');

        // 2. GST inspection (NEVER silently modify GST values; report exact IDs & proposed changes)
        const gstProposedChanges = [];
        const gstDuplicates = [];
        const gstMap = new Map();

        for (const p of profiles) {
            if (p.gst_number !== null) {
                const trimmedUpper = normalizeGst(p.gst_number);
                if (trimmedUpper === null) {
                    gstProposedChanges.push({
                        table: 'vendor_profiles',
                        profile_id: p.profile_id,
                        supplier_id: p.supplier_id,
                        vendor_code: p.vendor_code,
                        current_gst: p.gst_number,
                        proposed_gst: null,
                        reason: 'Whitespace-only gst_number should be NULL before unique GST index'
                    });
                } else if (p.gst_number !== trimmedUpper) {
                    gstProposedChanges.push({
                        table: 'vendor_profiles',
                        profile_id: p.profile_id,
                        supplier_id: p.supplier_id,
                        vendor_code: p.vendor_code,
                        current_gst: p.gst_number,
                        proposed_gst: trimmedUpper,
                        reason: 'Normalize gst_number to trimmed uppercase'
                    });
                }
                if (trimmedUpper) {
                    if (!gstMap.has(trimmedUpper)) gstMap.set(trimmedUpper, []);
                    gstMap.get(trimmedUpper).push({
                        profile_id: p.profile_id,
                        supplier_id: p.supplier_id,
                        vendor_code: p.vendor_code
                    });
                }
            }
        }

        for (const s of suppliers) {
            if (s.gst_number !== null) {
                const trimmedUpper = normalizeGst(s.gst_number);
                if (trimmedUpper === null) {
                    gstProposedChanges.push({
                        table: 'suppliers',
                        supplier_id: s.supplier_id,
                        supplier_code: s.supplier_code,
                        current_gst: s.gst_number,
                        proposed_gst: null,
                        reason: 'Whitespace-only gst_number should be NULL'
                    });
                } else if (s.gst_number !== trimmedUpper) {
                    gstProposedChanges.push({
                        table: 'suppliers',
                        supplier_id: s.supplier_id,
                        supplier_code: s.supplier_code,
                        current_gst: s.gst_number,
                        proposed_gst: trimmedUpper,
                        reason: 'Normalize gst_number to trimmed uppercase'
                    });
                }
            }
        }

        for (const [gstVal, rows] of gstMap.entries()) {
            if (rows.length > 1) {
                gstDuplicates.push({ gstNumber: gstVal, count: rows.length, profiles: rows });
            }
        }

        // 3. Plan User Updates
        const plannedUserUpdates = [];
        for (const u of users) {
            const normEmail = normalizeEmail(u.email) || (u.role === 'SUPPLIER' ? normalizeEmail(u.profile_email_1 || u.supplier_email) : null);
            const rawMobile = u.mobile || (u.role === 'SUPPLIER' ? (u.profile_mobile_1 || u.supplier_phone) : null);
            const normMobile = normalizeMobile(rawMobile);

            const fields = {};
            if (normEmail && u.normalized_email !== normEmail) {
                fields.normalized_email = normEmail;
            }
            if (rawMobile && !u.mobile) {
                fields.mobile = String(rawMobile).trim();
            }
            if (normMobile && u.normalized_mobile !== normMobile) {
                fields.normalized_mobile = normMobile;
            }
            if (Number(u.is_active) === 1 && normEmail && Number(u.email_verified) === 0) {
                fields.email_verified = 1;
            }

            if (Object.keys(fields).length > 0) {
                plannedUserUpdates.push({
                    user_id: u.user_id,
                    username: u.username,
                    role: u.role,
                    supplier_id: u.supplier_id,
                    fields
                });
            }
        }

        // 4. Plan Vendor Profile Updates + Safe Per-Record PAN Decryption (never log PAN or ciphertext)
        const plannedProfileUpdates = [];
        const panDecryptErrors = [];
        const panHashDuplicates = [];
        const panHashBuckets = new Map();

        for (const p of profiles) {
            const fields = {};

            const targetSource = p.approval_type === 'LEGACY'
                ? 'LEGACY'
                : (p.registration_code ? 'SELF_REGISTERED' : 'ADMIN_INVITED');
            if (p.registration_source !== targetSource) {
                fields.registration_source = targetSource;
            }

            const normEmail1 = normalizeEmail(p.email_1 || p.supplier_email);
            if (normEmail1 && p.normalized_email_1 !== normEmail1) {
                fields.normalized_email_1 = normEmail1;
            }

            const normMobile1 = normalizeMobile(p.mobile_1 || p.supplier_phone);
            if (normMobile1 && p.normalized_mobile_1 !== normMobile1) {
                fields.normalized_mobile_1 = normMobile1;
            }

            let effectivePanHash = p.pan_hash || null;
            if (p.encrypted_pan && !p.pan_hash) {
                try {
                    const plainPan = String(decryptVendorData(p.encrypted_pan)).trim().toUpperCase();
                    effectivePanHash = computePanHash(plainPan);
                    fields.pan_hash = effectivePanHash;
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

            if (effectivePanHash) {
                if (!panHashBuckets.has(effectivePanHash)) panHashBuckets.set(effectivePanHash, []);
                panHashBuckets.get(effectivePanHash).push({
                    profile_id: p.profile_id,
                    supplier_id: p.supplier_id,
                    vendor_code: p.vendor_code || null
                });
            }

            if (Object.keys(fields).length > 0) {
                plannedProfileUpdates.push({
                    profile_id: p.profile_id,
                    supplier_id: p.supplier_id,
                    vendor_code: p.vendor_code,
                    fields: Object.keys(fields).reduce((acc, k) => {
                        acc[k] = k === 'pan_hash' ? '[HMAC_SHA256_COMPUTED]' : fields[k];
                        return acc;
                    }, {}),
                    _rawFields: fields
                });
            }
        }

        for (const [hashVal, rows] of panHashBuckets.entries()) {
            if (rows.length > 1) {
                panHashDuplicates.push({
                    panHashPrefix: hashVal.slice(0, 12),
                    count: rows.length,
                    profiles: rows
                });
            }
        }

        // 5. Reconcile REG and VND sequences across users, suppliers, vendor_profiles
        const existingSeqMap = new Map(existingSeqRows.map((r) => [r.seq_key, Number(r.last_number || 0)]));
        let maxReg = existingSeqMap.get('REG') || 0;
        let maxVnd = existingSeqMap.get('VND') || 0;

        for (const p of profiles) {
            maxReg = Math.max(maxReg, extractTrailingSeqNumber(p.registration_code, 'REG'));
            maxVnd = Math.max(maxVnd, extractTrailingSeqNumber(p.vendor_code, 'VND'));
        }
        for (const s of suppliers) {
            maxReg = Math.max(maxReg, extractTrailingSeqNumber(s.supplier_code, 'REG'));
            maxVnd = Math.max(maxVnd, extractTrailingSeqNumber(s.supplier_code, 'VND'));
        }
        for (const u of users) {
            maxReg = Math.max(maxReg, extractTrailingSeqNumber(u.username, 'REG'));
            maxVnd = Math.max(maxVnd, extractTrailingSeqNumber(u.username, 'VND'));
        }

        const sequencesPreview = {
            REG: { current: existingSeqMap.get('REG') ?? null, reconciledLastNumber: maxReg },
            VND: { current: existingSeqMap.get('VND') ?? null, reconciledLastNumber: maxVnd }
        };

        const blockingIssues = [];
        if (crossTableEmailConflicts.length > 0) {
            blockingIssues.push(`Cross-table email conflicts found (${crossTableEmailConflicts.length})`);
        }
        if (crossTableMobileConflicts.length > 0) {
            blockingIssues.push(`Cross-table mobile conflicts found (${crossTableMobileConflicts.length})`);
        }
        if (gstDuplicates.length > 0) {
            blockingIssues.push(`Duplicate GST numbers found (${gstDuplicates.length})`);
        }
        if (panDecryptErrors.length > 0) {
            blockingIssues.push(
                `PAN decryption failed for profile_id(s): ${panDecryptErrors.map((e) => `${e.profile_id} (supplier_id=${e.supplier_id})`).join(', ')}`
            );
        }

        const report = {
            dryRun,
            readOnlyEnforced: dryRun,
            schema002Applied,
            missing002Cols,
            plannedChanges: {
                userUpdatesCount: plannedUserUpdates.length,
                userUpdates: plannedUserUpdates,
                profileUpdatesCount: plannedProfileUpdates.length,
                profileUpdates: plannedProfileUpdates.map(({ _rawFields, ...rest }) => rest),
                gstProposedChangesCount: gstProposedChanges.length,
                gstProposedChanges,
                sequencesPreview
            },
            validationChecks: {
                crossTableEmailConflicts,
                crossTableMobileConflicts,
                crossTableEntityMismatches,
                gstDuplicates,
                panDecryptErrors,
                panHashDuplicates,
                blockingIssues
            },
            executedWrites: false
        };

        if (dryRun) {
            await connection.rollback();
            console.log(JSON.stringify(report, null, 2));
            return report;
        }

        // Live Mode: abort cleanly before any write if any blocking issue exists
        if (blockingIssues.length > 0) {
            throw new Error(`Backfill aborted due to validation failures: ${blockingIssues.join(' | ')}`);
        }

        // Apply planned user updates
        for (const item of plannedUserUpdates) {
            const colsToSet = Object.keys(item.fields);
            const setClause = colsToSet.map((c) => `\`${c}\` = ?`).join(', ');
            const params = colsToSet.map((c) => item.fields[c]);
            params.push(item.user_id);
            await connection.execute(
                `UPDATE users SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?`,
                params
            );
        }

        // Apply planned profile updates (explicitly excludes gst_number - never silently modified)
        for (const item of plannedProfileUpdates) {
            const colsToSet = Object.keys(item._rawFields);
            const setClause = colsToSet.map((c) => `\`${c}\` = ?`).join(', ');
            const params = colsToSet.map((c) => item._rawFields[c]);
            params.push(item.profile_id);
            await connection.execute(
                `UPDATE vendor_profiles SET ${setClause}, updated_at = CURRENT_TIMESTAMP WHERE profile_id = ?`,
                params
            );
        }

        // Reconcile REG and VND sequences
        await connection.execute(
            `INSERT INTO vendor_code_sequences (seq_key, last_number)
             VALUES ('REG', ?), ('VND', ?)
             ON DUPLICATE KEY UPDATE last_number = GREATEST(last_number, VALUES(last_number))`,
            [maxReg, maxVnd]
        );

        await connection.commit();
        report.executedWrites = true;
        console.log(JSON.stringify(report, null, 2));
        return report;
    } catch (error) {
        await connection.rollback().catch(() => {});
        throw error;
    } finally {
        await connection.end();
    }
};

if (require.main === module) {
    const dryRun = process.argv.includes('--dry-run');
    runBackfill({ dryRun }).catch((err) => {
        console.error('Backfill failed:', err.message);
        process.exit(1);
    });
}

module.exports = { runBackfill };
