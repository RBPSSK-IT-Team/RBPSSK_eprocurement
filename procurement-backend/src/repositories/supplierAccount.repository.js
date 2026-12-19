const db = require('../config/db');

// ==============================
// Check Username
// ==============================

const findUserByUsername = async (username) => {
    const [rows] = await db.execute(
        `
        SELECT
            user_id,
            username,
            supplier_id,
            role
        FROM users
        WHERE username = ?
        LIMIT 1
        `,
        [username]
    );

    return rows[0] || null;
};

// ==============================
// Check Supplier Account
// ==============================

const findUserBySupplierId = async (supplierId) => {
    const [rows] = await db.execute(
        `
        SELECT
            user_id,
            username,
            supplier_id,
            role,
            is_active
        FROM users
        WHERE supplier_id = ?
          AND role = 'SUPPLIER'
        LIMIT 1
        `,
        [supplierId]
    );

    return rows[0] || null;
};

// ==============================
// Create Supplier User
// ==============================

const createSupplierUser = async (userData) => {
    const {
        username,
        passwordHash,
        supplierId,
        fullName,
        email
    } = userData;

    const [result] = await db.execute(
        `
        INSERT INTO users
        (
            username,
            password_hash,
            role,
            supplier_id,
            full_name,
            email,
            is_active
        )
        VALUES (?, ?, 'SUPPLIER', ?, ?, ?, TRUE)
        `,
        [
            username,
            passwordHash,
            supplierId,
            fullName || null,
            email || null
        ]
    );

    return result.insertId;
};

module.exports = {
    findUserByUsername,
    findUserBySupplierId,
    createSupplierUser
};