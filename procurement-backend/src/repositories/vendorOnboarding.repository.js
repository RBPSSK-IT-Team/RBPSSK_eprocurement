const db = require('../config/db');
const { normalizeEmail, normalizeMobile } = require('../utils/vendorNormalization.util');

const generateNextSequenceCode = async (connection, { seqKey, prefix, padLength }) => {
    await connection.execute(
        `INSERT IGNORE INTO vendor_code_sequences (seq_key, last_number) VALUES (?, 0)`,
        [seqKey]
    );

    const [rows] = await connection.execute(
        `SELECT last_number FROM vendor_code_sequences WHERE seq_key = ? FOR UPDATE`,
        [seqKey]
    );

    let nextNumber = Number(rows[0]?.last_number || 0) + 1;
    let candidate = `${prefix}-${String(nextNumber).padStart(padLength, '0')}`;

    // Guard against any manually inserted or cross-table codes in suppliers, vendor_profiles, or users
    // eslint-disable-next-line no-constant-condition
    while (true) {
        const [dupRows] = await connection.execute(
            `SELECT 1 FROM suppliers WHERE supplier_code = ?
             UNION ALL
             SELECT 1 FROM vendor_profiles WHERE vendor_code = ? OR registration_code = ?
             UNION ALL
             SELECT 1 FROM users WHERE username = ?
             LIMIT 1`,
            [candidate, candidate, candidate, candidate]
        );

        if (dupRows.length === 0) {
            break;
        }

        nextNumber += 1;
        candidate = `${prefix}-${String(nextNumber).padStart(padLength, '0')}`;
    }

    await connection.execute(
        `UPDATE vendor_code_sequences SET last_number = ? WHERE seq_key = ?`,
        [nextNumber, seqKey]
    );

    return candidate;
};

const generateNextVendorCode = async (connection, padLength = 4) =>
    generateNextSequenceCode(connection, { seqKey: 'VND', prefix: 'VND', padLength });

const generateNextPermanentVendorCode = async (connection) =>
    generateNextSequenceCode(connection, { seqKey: 'VND', prefix: 'VND', padLength: 5 });

const generateNextRegistrationCode = async (connection) =>
    generateNextSequenceCode(connection, { seqKey: 'REG', prefix: 'REG', padLength: 5 });

const insertSupplier = async (connection, { vendorCode, vendorName, contactPerson, phone, email }) => {
    const [result] = await connection.execute(
        `INSERT INTO suppliers
        (supplier_code, supplier_name, contact_person, phone, email, is_active)
        VALUES (?, ?, ?, ?, ?, FALSE)`,
        [vendorCode, vendorName, contactPerson || null, phone || null, email || null]
    );

    return result.insertId;
};

const insertVendorUser = async (connection, {
    username,
    passwordHash,
    supplierId,
    fullName,
    email,
    mobile = null,
    mustChangePassword = 1,
    emailVerified = 1
}) => {
    const normEmail = normalizeEmail(email);
    const normMobile = normalizeMobile(mobile);

    const [result] = await connection.execute(
        `INSERT INTO users
        (
            username, password_hash, role, supplier_id, full_name,
            email, normalized_email, mobile, normalized_mobile,
            is_active, email_verified, must_change_password
        )
        VALUES (?, ?, 'SUPPLIER', ?, ?, ?, ?, ?, ?, TRUE, ?, ?)`,
        [
            username,
            passwordHash,
            supplierId,
            fullName,
            email || null,
            normEmail,
            mobile || null,
            normMobile,
            emailVerified ? 1 : 0,
            mustChangePassword ? 1 : 0
        ]
    );

    return result.insertId;
};

const insertInitialProfile = async (connection, {
    supplierId,
    registrationCode = null,
    vendorCode = null,
    registrationSource = 'ADMIN_INVITED',
    vendorName,
    contactFirstName,
    contactMiddleName,
    contactLastName,
    mobile1,
    email1,
    createdBy
}) => {
    const normEmail1 = normalizeEmail(email1);
    const normMobile1 = normalizeMobile(mobile1);

    const [result] = await connection.execute(
        `INSERT INTO vendor_profiles
        (
            supplier_id, registration_code, vendor_code, approval_status, approval_type, registration_source, profile_version,
            vendor_name, contact_first_name, contact_middle_name, contact_last_name,
            mobile_1, normalized_mobile_1, email_1, normalized_email_1, created_by
        )
        VALUES (?, ?, ?, 'DRAFT', 'STANDARD', ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            supplierId,
            registrationCode || null,
            vendorCode || null,
            registrationSource,
            vendorName,
            contactFirstName || null,
            contactMiddleName || null,
            contactLastName || null,
            mobile1 || null,
            normMobile1,
            email1 || null,
            normEmail1,
            createdBy || null
        ]
    );

    return result.insertId;
};

const findProfileBySupplierId = async (supplierId, connection = db, forUpdate = false) => {
    const lockClause = forUpdate ? ' FOR UPDATE' : '';
    const [rows] = await connection.execute(
        `SELECT
            vp.*,
            s.is_active AS supplier_is_active,
            s.supplier_code AS current_supplier_code,
            u.user_id,
            u.username,
            u.is_active AS user_is_active,
            u.must_change_password,
            u.email_verified
         FROM vendor_profiles vp
         INNER JOIN suppliers s ON s.supplier_id = vp.supplier_id
         LEFT JOIN users u ON u.supplier_id = vp.supplier_id AND u.role = 'SUPPLIER'
         WHERE vp.supplier_id = ?
         LIMIT 1${lockClause}`,
        [supplierId]
    );

    return rows[0] || null;
};

const findAllProfiles = async ({
    approvalStatus,
    search,
    registrationSource,
    reopenRequestStatus
} = {}) => {
    const conditions = [];
    const params = [];

    if (approvalStatus && approvalStatus !== 'ALL') {
        conditions.push('vp.approval_status = ?');
        params.push(approvalStatus);
    }

    if (registrationSource && registrationSource !== 'ALL') {
        conditions.push('vp.registration_source = ?');
        params.push(registrationSource);
    }

    if (reopenRequestStatus && reopenRequestStatus !== 'ALL') {
        conditions.push('vp.reopen_request_status = ?');
        params.push(reopenRequestStatus);
    }

    if (search && String(search).trim()) {
        const term = `%${String(search).trim()}%`;
        conditions.push(
            `(vp.vendor_code LIKE ? OR vp.registration_code LIKE ? OR vp.vendor_name LIKE ? OR vp.email_1 LIKE ? OR vp.mobile_1 LIKE ? OR u.username LIKE ?)`
        );
        params.push(term, term, term, term, term, term);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await db.execute(
        `SELECT
            vp.profile_id,
            vp.supplier_id,
            vp.registration_code,
            vp.vendor_code,
            vp.approval_status,
            vp.approval_type,
            vp.registration_source,
            vp.profile_version,
            vp.vendor_name,
            vp.industry_type,
            vp.year_of_establishment,
            vp.contact_first_name,
            vp.contact_middle_name,
            vp.contact_last_name,
            vp.mobile_1,
            vp.email_1,
            vp.gst_registered,
            vp.gst_number,
            vp.is_material_supplier,
            vp.is_service_supplier,
            vp.is_manufacturer,
            vp.is_authorized_dealer,
            vp.submitted_at,
            vp.approved_at,
            vp.rejected_at,
            vp.rejection_reason,
            vp.reopened_at,
            vp.reopen_reason,
            vp.reopen_request_status,
            vp.reopen_requested_at,
            vp.reopen_request_reason,
            vp.reopen_request_reviewed_at,
            vp.reopen_request_review_note,
            vp.office_decision,
            vp.approval_date,
            vp.created_at,
            vp.updated_at,
            s.is_active AS supplier_is_active,
            u.username,
            u.must_change_password,
            u.email_verified,
            (
                SELECT COUNT(*)
                FROM vendor_documents vd
                WHERE vd.supplier_id = vp.supplier_id AND vd.is_active = 1
            ) AS document_count,
            (
                SELECT COUNT(*)
                FROM vendor_documents vd
                WHERE vd.supplier_id = vp.supplier_id
                  AND vd.is_active = 1
                  AND vd.expiry_date IS NOT NULL
                  AND vd.expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)
            ) AS expiring_doc_count
         FROM vendor_profiles vp
         INNER JOIN suppliers s ON s.supplier_id = vp.supplier_id
         LEFT JOIN users u ON u.supplier_id = vp.supplier_id AND u.role = 'SUPPLIER'
         ${whereClause}
         ORDER BY
            (vp.reopen_request_status = 'PENDING') DESC,
            FIELD(vp.approval_status, 'PENDING_APPROVAL', 'REOPENED', 'REJECTED', 'DRAFT', 'APPROVED'),
            vp.updated_at DESC`,
        params
    );

    return rows;
};

const updateProfileFields = async (connection, supplierId, fields) => {
    const columns = Object.keys(fields);
    if (columns.length === 0) {
        return 0;
    }

    const setClause = columns.map((col) => `\`${col}\` = ?`).join(', ');
    const values = columns.map((col) => fields[col]);
    values.push(supplierId);

    const [result] = await connection.execute(
        `UPDATE vendor_profiles
         SET ${setClause}, updated_at = CURRENT_TIMESTAMP
         WHERE supplier_id = ?`,
        values
    );

    return result.affectedRows;
};

const syncSupplierMaster = async (connection, supplierId, {
    supplierCode = undefined,
    supplierName,
    address,
    city,
    state,
    pincode,
    contactPerson,
    phone,
    email,
    gstNumber,
    isActive
}) => {
    const setParts = [
        'supplier_name = ?',
        'address = ?',
        'city = ?',
        'state = ?',
        'pincode = ?',
        'contact_person = ?',
        'phone = ?',
        'email = ?',
        'gst_number = ?',
        'is_active = ?',
        'updated_at = CURRENT_TIMESTAMP'
    ];
    const params = [
        supplierName,
        address || null,
        city || null,
        state || null,
        pincode || null,
        contactPerson || null,
        phone || null,
        email || null,
        gstNumber || null,
        isActive ? 1 : 0
    ];

    if (supplierCode) {
        setParts.unshift('supplier_code = ?');
        params.unshift(supplierCode);
    }

    params.push(supplierId);

    const [result] = await connection.execute(
        `UPDATE suppliers
         SET ${setParts.join(', ')}
         WHERE supplier_id = ?`,
        params
    );

    return result.affectedRows;
};

const syncSupplierUser = async (connection, supplierId, {
    username = undefined,
    fullName,
    email,
    mobile = undefined,
    isActive
}) => {
    const normEmail = normalizeEmail(email);
    const setParts = [
        'full_name = ?',
        'email = ?',
        'normalized_email = ?',
        'is_active = ?',
        'updated_at = CURRENT_TIMESTAMP'
    ];
    const params = [
        fullName,
        email || null,
        normEmail,
        isActive ? 1 : 0
    ];

    if (mobile !== undefined) {
        setParts.push('mobile = ?', 'normalized_mobile = ?');
        params.push(mobile || null, normalizeMobile(mobile));
    }

    if (username) {
        setParts.push('username = ?');
        params.push(username);
    }

    params.push(supplierId);

    await connection.execute(
        `UPDATE users
         SET ${setParts.join(', ')}
         WHERE supplier_id = ? AND role = 'SUPPLIER'`,
        params
    );
};

const findDuplicateEmailOwner = async (connection, normEmail, { excludeSupplierId = null, excludeUserId = null } = {}) => {
    if (!normEmail) return null;

    const [userRows] = await connection.execute(
        `SELECT user_id, supplier_id, role FROM users
         WHERE normalized_email = ?
           AND (? IS NULL OR user_id <> ?)
           AND (? IS NULL OR supplier_id IS NULL OR supplier_id <> ?)
         LIMIT 1`,
        [normEmail, excludeUserId, excludeUserId, excludeSupplierId, excludeSupplierId]
    );
    if (userRows[0]) return { table: 'users', ...userRows[0] };

    const [vpRows] = await connection.execute(
        `SELECT profile_id, supplier_id FROM vendor_profiles
         WHERE normalized_email_1 = ?
           AND (? IS NULL OR supplier_id <> ?)
         LIMIT 1`,
        [normEmail, excludeSupplierId, excludeSupplierId]
    );
    if (vpRows[0]) return { table: 'vendor_profiles', ...vpRows[0] };

    const [supRows] = await connection.execute(
        `SELECT supplier_id FROM suppliers
         WHERE LOWER(TRIM(email)) = ?
           AND (? IS NULL OR supplier_id <> ?)
         LIMIT 1`,
        [normEmail, excludeSupplierId, excludeSupplierId]
    );
    if (supRows[0]) return { table: 'suppliers', ...supRows[0] };

    return null;
};

const findDuplicateMobileOwner = async (connection, normMobile, { excludeSupplierId = null, excludeUserId = null } = {}) => {
    if (!normMobile) return null;

    const [userRows] = await connection.execute(
        `SELECT user_id, supplier_id, role FROM users
         WHERE normalized_mobile = ?
           AND (? IS NULL OR user_id <> ?)
           AND (? IS NULL OR supplier_id IS NULL OR supplier_id <> ?)
         LIMIT 1`,
        [normMobile, excludeUserId, excludeUserId, excludeSupplierId, excludeSupplierId]
    );
    if (userRows[0]) return { table: 'users', ...userRows[0] };

    const [vpRows] = await connection.execute(
        `SELECT profile_id, supplier_id FROM vendor_profiles
         WHERE normalized_mobile_1 = ?
           AND (? IS NULL OR supplier_id <> ?)
         LIMIT 1`,
        [normMobile, excludeSupplierId, excludeSupplierId]
    );
    if (vpRows[0]) return { table: 'vendor_profiles', ...vpRows[0] };

    const [supRows] = await connection.execute(
        `SELECT supplier_id, phone FROM suppliers
         WHERE phone IS NOT NULL AND TRIM(phone) <> ''
           AND (? IS NULL OR supplier_id <> ?)`,
        [excludeSupplierId, excludeSupplierId]
    );
    for (const row of supRows) {
        if (normalizeMobile(row.phone) === normMobile) {
            return { table: 'suppliers', supplier_id: row.supplier_id };
        }
    }

    return null;
};

const findDuplicateGstOwner = async (connection, normGst, { excludeSupplierId = null } = {}) => {
    if (!normGst) return null;

    const [vpRows] = await connection.execute(
        `SELECT profile_id, supplier_id FROM vendor_profiles
         WHERE gst_number = ?
           AND (? IS NULL OR supplier_id <> ?)
         LIMIT 1`,
        [normGst, excludeSupplierId, excludeSupplierId]
    );
    if (vpRows[0]) return { table: 'vendor_profiles', ...vpRows[0] };

    const [supRows] = await connection.execute(
        `SELECT supplier_id FROM suppliers
         WHERE UPPER(TRIM(gst_number)) = ?
           AND (? IS NULL OR supplier_id <> ?)
         LIMIT 1`,
        [normGst, excludeSupplierId, excludeSupplierId]
    );
    if (supRows[0]) return { table: 'suppliers', ...supRows[0] };

    return null;
};

const findDuplicatePanOwner = async (connection, panHash, { excludeSupplierId = null } = {}) => {
    if (!panHash) return null;

    const [vpRows] = await connection.execute(
        `SELECT profile_id, supplier_id FROM vendor_profiles
         WHERE pan_hash = ?
           AND (? IS NULL OR supplier_id <> ?)
         LIMIT 1`,
        [panHash, excludeSupplierId, excludeSupplierId]
    );
    return vpRows[0] || null;
};

const findActivePendingByEmailOrMobile = async (connection, normEmail, normMobile) => {
    const [rows] = await connection.execute(
        `SELECT *
         FROM pending_vendor_registrations
         WHERE consumed_at IS NULL
           AND expires_at > NOW()
           AND (normalized_email = ? OR normalized_mobile = ?)
         ORDER BY pending_id DESC`,
        [normEmail, normMobile]
    );
    return rows;
};

const findLatestActivePendingByEmail = async (connection, normEmail, forUpdate = false) => {
    const lockClause = forUpdate ? ' FOR UPDATE' : '';
    const [rows] = await connection.execute(
        `SELECT *
         FROM pending_vendor_registrations
         WHERE normalized_email = ?
           AND consumed_at IS NULL
           AND expires_at > NOW()
         ORDER BY pending_id DESC
         LIMIT 1${lockClause}`,
        [normEmail]
    );
    return rows[0] || null;
};

const upsertPendingRegistration = async (connection, {
    existingPendingId = null,
    vendorName,
    contactFirstName,
    contactMiddleName,
    contactLastName,
    normalizedEmail,
    normalizedMobile,
    passwordHash,
    captchaVerified,
    ipAddress,
    userAgent,
    expiresAt
}) => {
    if (existingPendingId) {
        await connection.execute(
            `UPDATE pending_vendor_registrations
             SET
                vendor_name = ?,
                contact_first_name = ?,
                contact_middle_name = ?,
                contact_last_name = ?,
                normalized_email = ?,
                normalized_mobile = ?,
                password_hash = ?,
                captcha_verified = ?,
                ip_address = ?,
                user_agent = ?,
                expires_at = ?,
                updated_at = CURRENT_TIMESTAMP
             WHERE pending_id = ?`,
            [
                vendorName,
                contactFirstName,
                contactMiddleName || null,
                contactLastName || null,
                normalizedEmail,
                normalizedMobile,
                passwordHash,
                captchaVerified ? 1 : 0,
                ipAddress || null,
                userAgent || null,
                expiresAt,
                existingPendingId
            ]
        );
        return existingPendingId;
    }

    const [result] = await connection.execute(
        `INSERT INTO pending_vendor_registrations
        (
            vendor_name, contact_first_name, contact_middle_name, contact_last_name,
            normalized_email, normalized_mobile, password_hash,
            captcha_verified, ip_address, user_agent, expires_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            vendorName,
            contactFirstName,
            contactMiddleName || null,
            contactLastName || null,
            normalizedEmail,
            normalizedMobile,
            passwordHash,
            captchaVerified ? 1 : 0,
            ipAddress || null,
            userAgent || null,
            expiresAt
        ]
    );

    return result.insertId;
};

const markPendingRegistrationConsumed = async (connection, pendingId, supplierId) => {
    await connection.execute(
        `UPDATE pending_vendor_registrations
         SET consumed_at = CURRENT_TIMESTAMP,
             created_supplier_id = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE pending_id = ?`,
        [supplierId, pendingId]
    );
};

const findActiveDocumentsBySupplierId = async (supplierId, connection = db) => {
    const [rows] = await connection.execute(
        `SELECT
            document_id,
            profile_id,
            supplier_id,
            document_type,
            original_file_name,
            stored_file_name,
            storage_path,
            mime_type,
            file_size,
            expiry_date,
            is_active,
            uploaded_by,
            uploaded_at
         FROM vendor_documents
         WHERE supplier_id = ? AND is_active = 1
         ORDER BY document_type ASC, uploaded_at DESC`,
        [supplierId]
    );

    return rows;
};

const findActiveDocumentByType = async (connection, supplierId, documentType) => {
    const [rows] = await connection.execute(
        `SELECT document_id, storage_path, original_file_name
         FROM vendor_documents
         WHERE supplier_id = ? AND document_type = ? AND is_active = 1
         LIMIT 1`,
        [supplierId, documentType]
    );

    return rows[0] || null;
};

const findDocumentById = async (documentId, connection = db) => {
    const [rows] = await connection.execute(
        `SELECT
            document_id,
            profile_id,
            supplier_id,
            document_type,
            original_file_name,
            stored_file_name,
            storage_path,
            mime_type,
            file_size,
            expiry_date,
            is_active,
            uploaded_by,
            uploaded_at
         FROM vendor_documents
         WHERE document_id = ?
         LIMIT 1`,
        [documentId]
    );

    return rows[0] || null;
};

const insertDocument = async (connection, {
    profileId,
    supplierId,
    documentType,
    originalFileName,
    storedFileName,
    storagePath,
    mimeType,
    fileSize,
    expiryDate = null,
    uploadedBy
}) => {
    const [result] = await connection.execute(
        `INSERT INTO vendor_documents
        (
            profile_id, supplier_id, document_type, original_file_name,
            stored_file_name, storage_path, mime_type, file_size, expiry_date, is_active, uploaded_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
        [
            profileId,
            supplierId,
            documentType,
            originalFileName,
            storedFileName,
            storagePath,
            mimeType,
            fileSize,
            expiryDate || null,
            uploadedBy
        ]
    );

    return result.insertId;
};

const deactivateDocument = async (connection, documentId, replacedByDocumentId = null) => {
    await connection.execute(
        `UPDATE vendor_documents
         SET is_active = 0, replaced_by_document_id = ?
         WHERE document_id = ?`,
        [replacedByDocumentId, documentId]
    );
};

const insertHistory = async (connection, {
    profileId,
    supplierId,
    profileVersion,
    action,
    fromStatus,
    toStatus,
    reason,
    profileSnapshot,
    actedBy
}) => {
    const [result] = await connection.execute(
        `INSERT INTO vendor_profile_history
        (
            profile_id, supplier_id, profile_version, action,
            from_status, to_status, reason, profile_snapshot, acted_by
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            profileId,
            supplierId,
            profileVersion,
            action,
            fromStatus || null,
            toStatus,
            reason || null,
            JSON.stringify(profileSnapshot),
            actedBy || null
        ]
    );

    return result.insertId;
};

const findHistoryBySupplierId = async (supplierId, connection = db) => {
    const [rows] = await connection.execute(
        `SELECT
            vph.history_id,
            vph.profile_id,
            vph.supplier_id,
            vph.profile_version,
            vph.action,
            vph.from_status,
            vph.to_status,
            vph.reason,
            vph.acted_by,
            vph.acted_at,
            u.username AS acted_by_username,
            u.full_name AS acted_by_name,
            u.role AS acted_by_role
         FROM vendor_profile_history vph
         LEFT JOIN users u ON u.user_id = vph.acted_by
         WHERE vph.supplier_id = ?
         ORDER BY vph.acted_at DESC, vph.history_id DESC`,
        [supplierId]
    );

    return rows;
};

const findHistoryWithSnapshotsBySupplierId = async (supplierId, connection = db) => {
    const [rows] = await connection.execute(
        `SELECT
            vph.history_id,
            vph.profile_id,
            vph.supplier_id,
            vph.profile_version,
            vph.action,
            vph.from_status,
            vph.to_status,
            vph.reason,
            vph.profile_snapshot,
            vph.acted_by,
            vph.acted_at,
            u.username AS acted_by_username,
            u.full_name AS acted_by_name,
            u.role AS acted_by_role
         FROM vendor_profile_history vph
         LEFT JOIN users u ON u.user_id = vph.acted_by
         WHERE vph.supplier_id = ?
         ORDER BY vph.acted_at DESC, vph.history_id DESC`,
        [supplierId]
    );

    return rows;
};

const insertChangeLogs = async (connection, entries = []) => {
    if (!Array.isArray(entries) || entries.length === 0) {
        return 0;
    }

    const placeholders = entries.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
    const params = [];
    for (const e of entries) {
        params.push(
            e.historyId || null,
            e.profileId,
            e.supplierId,
            e.profileVersion,
            e.changeSource,
            e.changeCategory || 'FIELD',
            e.fieldName,
            e.fieldLabel,
            e.previousValue ?? null,
            e.newValue ?? null,
            e.changedBy || null
        );
    }

    const [result] = await connection.execute(
        `INSERT INTO vendor_profile_change_logs
        (
            history_id, profile_id, supplier_id, profile_version,
            change_source, change_category, field_name, field_label,
            previous_value, new_value, changed_by
        )
        VALUES ${placeholders}`,
        params
    );

    return result.affectedRows;
};

const findChangeLogsBySupplierId = async (supplierId, connection = db) => {
    const [rows] = await connection.execute(
        `SELECT
            vpcl.change_id,
            vpcl.history_id,
            vpcl.profile_id,
            vpcl.supplier_id,
            vpcl.profile_version,
            vpcl.change_source,
            vpcl.change_category,
            vpcl.field_name,
            vpcl.field_label,
            vpcl.previous_value,
            vpcl.new_value,
            vpcl.changed_by,
            vpcl.changed_at,
            u.username AS changed_by_username,
            u.full_name AS changed_by_name,
            u.role AS changed_by_role
         FROM vendor_profile_change_logs vpcl
         LEFT JOIN users u ON u.user_id = vpcl.changed_by
         WHERE vpcl.supplier_id = ?
         ORDER BY vpcl.changed_at DESC, vpcl.change_id DESC`,
        [supplierId]
    );

    return rows;
};

const getAdminAlertCounts = async () => {
    const [[vpCounts], [docCounts]] = await Promise.all([
        db.execute(
            `SELECT
                SUM(CASE WHEN reopen_request_status = 'PENDING' THEN 1 ELSE 0 END) AS pendingReopenRequests,
                SUM(CASE WHEN approval_status = 'PENDING_APPROVAL' THEN 1 ELSE 0 END) AS pendingApprovals
             FROM vendor_profiles`
        ),
        db.execute(
            `SELECT COUNT(DISTINCT supplier_id) AS expiringDocuments
             FROM vendor_documents
             WHERE is_active = 1
               AND expiry_date IS NOT NULL
               AND expiry_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)`
        )
    ]);

    return {
        pendingReopenRequests: Number(vpCounts[0]?.pendingReopenRequests || 0),
        pendingApprovals: Number(vpCounts[0]?.pendingApprovals || 0),
        expiringDocuments: Number(docCounts[0]?.expiringDocuments || 0)
    };
};

const findSupplierApprovalState = async (supplierId) => {
    const [rows] = await db.execute(
        `SELECT
            s.supplier_id,
            s.is_active AS supplier_is_active,
            vp.approval_status,
            vp.approval_type
         FROM suppliers s
         LEFT JOIN vendor_profiles vp ON vp.supplier_id = s.supplier_id
         WHERE s.supplier_id = ?
         LIMIT 1`,
        [supplierId]
    );

    return rows[0] || null;
};

module.exports = {
    generateNextSequenceCode,
    generateNextVendorCode,
    generateNextPermanentVendorCode,
    generateNextRegistrationCode,
    insertSupplier,
    insertVendorUser,
    insertInitialProfile,
    findProfileBySupplierId,
    findAllProfiles,
    updateProfileFields,
    syncSupplierMaster,
    syncSupplierUser,
    findDuplicateEmailOwner,
    findDuplicateMobileOwner,
    findDuplicateGstOwner,
    findDuplicatePanOwner,
    findActivePendingByEmailOrMobile,
    findLatestActivePendingByEmail,
    upsertPendingRegistration,
    markPendingRegistrationConsumed,
    findActiveDocumentsBySupplierId,
    findActiveDocumentByType,
    findDocumentById,
    insertDocument,
    deactivateDocument,
    insertHistory,
    findHistoryBySupplierId,
    findHistoryWithSnapshotsBySupplierId,
    insertChangeLogs,
    findChangeLogsBySupplierId,
    getAdminAlertCounts,
    findSupplierApprovalState
};
