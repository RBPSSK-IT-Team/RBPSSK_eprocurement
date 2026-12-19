const db = require('../config/db');
const { normalizeEmail } = require('../utils/vendorNormalization.util');

const USER_AUTH_SELECT = `
    SELECT
        u.user_id,
        u.username,
        u.password_hash,
        u.role,
        u.supplier_id,
        u.full_name,
        u.email,
        u.normalized_email,
        u.mobile,
        u.normalized_mobile,
        u.is_active,
        u.email_verified,
        u.mobile_verified,
        u.must_change_password,
        u.password_changed_at,
        vp.approval_status,
        vp.approval_type,
        vp.vendor_code,
        vp.registration_code,
        vp.registration_source,
        s.is_active AS supplier_is_active
    FROM users u
    LEFT JOIN suppliers s
        ON s.supplier_id = u.supplier_id
    LEFT JOIN vendor_profiles vp
        ON vp.supplier_id = u.supplier_id
`;

const findUserByUsername = async (identifier) => {
    const raw = String(identifier || '').trim();
    const normEmail = normalizeEmail(raw);

    const [rows] = await db.execute(
        `
        ${USER_AUTH_SELECT}
        WHERE u.username = ?
           OR (u.normalized_email IS NOT NULL AND u.normalized_email = ?)
           OR (vp.registration_code IS NOT NULL AND vp.registration_code = ?)
           OR (vp.vendor_code IS NOT NULL AND vp.vendor_code = ?)
        LIMIT 1
        `,
        [raw, normEmail, raw.toUpperCase(), raw.toUpperCase()]
    );

    return rows[0] || null;
};

const findUserById = async (userId, connection = db) => {
    const [rows] = await connection.execute(
        `
        ${USER_AUTH_SELECT}
        WHERE u.user_id = ?
        LIMIT 1
        `,
        [userId]
    );

    return rows[0] || null;
};

const updatePassword = async (userId, passwordHash, connection = db) => {
    const [result] = await connection.execute(
        `
        UPDATE users
        SET
            password_hash = ?,
            must_change_password = 0,
            password_changed_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ?
        `,
        [passwordHash, userId]
    );

    return result.affectedRows;
};

const updateLastLogin = async (userId) => {
    await db.execute(
        `
        UPDATE users
        SET last_login_at = CURRENT_TIMESTAMP
        WHERE user_id = ?
        `,
        [userId]
    );
};

module.exports = {
    findUserByUsername,
    findUserByLoginIdentifier: findUserByUsername,
    findUserById,
    updatePassword,
    updateLastLogin
};
