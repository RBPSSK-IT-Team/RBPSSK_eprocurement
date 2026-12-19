const db = require('../config/db');

// ==============================
// Create Supplier
// ==============================

const createSupplier = async (supplierData) => {
    const {
        supplierCode,
        supplierName,
        address,
        city,
        state,
        pincode,
        contactPerson,
        phone,
        email,
        gstNumber
    } = supplierData;

    const [result] = await db.execute(
        `
        INSERT INTO suppliers
        (
            supplier_code,
            supplier_name,
            address,
            city,
            state,
            pincode,
            contact_person,
            phone,
            email,
            gst_number,
            is_active
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE)
        `,
        [
            supplierCode,
            supplierName,
            address || null,
            city || null,
            state || null,
            pincode || null,
            contactPerson || null,
            phone || null,
            email || null,
            gstNumber || null
        ]
    );

    return result.insertId;
};

// ==============================
// Get All Suppliers
// ==============================

const findAllSuppliers = async ({ activeOnly = false } = {}) => {
    const whereClause = activeOnly ? 'WHERE is_active = TRUE' : '';
    const [rows] = await db.execute(
        `
        SELECT
            supplier_id,
            supplier_code,
            supplier_name,
            address,
            city,
            state,
            pincode,
            contact_person,
            phone,
            email,
            gst_number,
            is_active,
            created_at,
            updated_at
        FROM suppliers
        ${whereClause}
        ORDER BY supplier_name ASC
        `
    );

    return rows;
};

// ==============================
// Get Supplier By ID
// ==============================

const findSupplierById = async (supplierId) => {
    const [rows] = await db.execute(
        `
        SELECT
            supplier_id,
            supplier_code,
            supplier_name,
            address,
            city,
            state,
            pincode,
            contact_person,
            phone,
            email,
            gst_number,
            is_active,
            created_at,
            updated_at
        FROM suppliers
        WHERE supplier_id = ?
        LIMIT 1
        `,
        [supplierId]
    );

    return rows[0] || null;
};

// ==============================
// Check Supplier Code
// ==============================

const findBySupplierCode = async (supplierCode) => {
    const [rows] = await db.execute(
        `
        SELECT
            supplier_id,
            supplier_code
        FROM suppliers
        WHERE supplier_code = ?
        LIMIT 1
        `,
        [supplierCode]
    );

    return rows[0] || null;
};

// ==============================
// Update Supplier
// ==============================

const updateSupplier = async (supplierId, supplierData) => {
    const {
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
    } = supplierData;

    const [result] = await db.execute(
        `
        UPDATE suppliers
        SET
            supplier_name = ?,
            address = ?,
            city = ?,
            state = ?,
            pincode = ?,
            contact_person = ?,
            phone = ?,
            email = ?,
            gst_number = ?,
            is_active = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE supplier_id = ?
        `,
        [
            supplierName,
            address || null,
            city || null,
            state || null,
            pincode || null,
            contactPerson || null,
            phone || null,
            email || null,
            gstNumber || null,
            isActive,
            supplierId
        ]
    );

    return result.affectedRows;
};

module.exports = {
    createSupplier,
    findAllSuppliers,
    findSupplierById,
    findBySupplierCode,
    updateSupplier
};