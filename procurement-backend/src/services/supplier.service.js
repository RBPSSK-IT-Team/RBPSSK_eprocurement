const bcrypt = require('bcryptjs');

const db =
    require('../config/db');

const supplierRepository =
    require('../repositories/supplier.repository');


// =========================================================
// CREATE SUPPLIER
// =========================================================

const createSupplier = async (supplierData) => {

   

    const {
        supplier_code,
        supplier_name,
        address,
        city,
        state,
        pincode,
        contact_person,
        phone,
        email,
        gst_number
    } = supplierData;


    // -----------------------------------------------------
    // Supplier Code Validation
    // -----------------------------------------------------

    if (
        !supplier_code ||
        !String(supplier_code).trim()
    ) {
        throw new Error(
            'Supplier code is required'
        );
    }


    // -----------------------------------------------------
    // Supplier Name Validation
    // -----------------------------------------------------

    if (
        !supplier_name ||
        !String(supplier_name).trim()
    ) {
        throw new Error(
            'Supplier name is required'
        );
    }


    const supplierCode =
        String(
            supplier_code
        ).trim();


    const supplierName =
        String(
            supplier_name
        ).trim();


    // -----------------------------------------------------
    // Check Duplicate Supplier Code
    // -----------------------------------------------------

    const existingSupplier =
        await supplierRepository.findBySupplierCode(
            supplierCode
        );


    if (existingSupplier) {
        throw new Error(
            'Supplier code already exists'
        );
    }


    // -----------------------------------------------------
    // Check Duplicate Username
    //
    // Username = Supplier Code
    // -----------------------------------------------------

    const [existingUsers] =
        await db.execute(
            `
            SELECT
                user_id,
                username
            FROM users
            WHERE username = ?
            LIMIT 1
            `,
            [
                supplierCode
            ]
        );


    if (
        existingUsers.length > 0
    ) {
        throw new Error(
            'Username already exists'
        );
    }


    // -----------------------------------------------------
    // Convert snake_case → camelCase
    // -----------------------------------------------------

    const supplierPayload = {

        supplierCode,

        supplierName,

        address,

        city,

        state,

        pincode,

        contactPerson:
            contact_person,

        phone,

        email,

        gstNumber:
            gst_number

    };


    // -----------------------------------------------------
    // CREATE SUPPLIER
    // -----------------------------------------------------

    const supplierId =
        await supplierRepository.createSupplier(
            supplierPayload
        );


    try {

        // -------------------------------------------------
        // INITIAL PASSWORD
        //
        // Password = Supplier Code
        // Example:
        //
        // Username : SUP-002
        // Password : SUP-002
        // -------------------------------------------------

        const passwordHash =
            await bcrypt.hash(
                supplierCode,
                12
            );


        // -------------------------------------------------
        // CREATE SUPPLIER LOGIN
        // -------------------------------------------------

        await db.execute(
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
                supplierCode,
                passwordHash,
                supplierId,
                supplierName,
                email || null
            ]
        );


    } catch (error) {

        console.error(
            'Supplier login creation error:',
            error.message
        );


        /*
         * Supplier was created but login creation failed.
         *
         * Remove supplier so that we don't leave
         * an incomplete supplier record.
         */

        try {

            await db.execute(
                `
                DELETE FROM suppliers
                WHERE supplier_id = ?
                `,
                [
                    supplierId
                ]
            );

        } catch (deleteError) {

            console.error(
                'Supplier rollback error:',
                deleteError.message
            );

        }


        throw new Error(
            'Unable to create supplier login'
        );

    }


    // -----------------------------------------------------
    // Return Created Supplier
    // -----------------------------------------------------

    return supplierRepository.findSupplierById(
        supplierId
    );

};



// =========================================================
// GET ALL SUPPLIERS
// =========================================================

const getAllSuppliers = async ({ activeOnly = false } = {}) => {

    return supplierRepository.findAllSuppliers({ activeOnly });

};



// =========================================================
// GET SUPPLIER BY ID
// =========================================================

const getSupplierById = async (
    supplierId
) => {

    if (!supplierId) {

        throw new Error(
            'Supplier ID is required'
        );

    }


    const supplier =
        await supplierRepository.findSupplierById(
            supplierId
        );


    if (!supplier) {

        throw new Error(
            'Supplier not found'
        );

    }


    return supplier;

};



// =========================================================
// UPDATE SUPPLIER
// =========================================================

const updateSupplier = async (
    supplierId,
    supplierData
) => {

    if (!supplierId) {

        throw new Error(
            'Supplier ID is required'
        );

    }


    // -----------------------------------------------------
    // Check Supplier Exists
    // -----------------------------------------------------

    const existingSupplier =
        await supplierRepository.findSupplierById(
            supplierId
        );


    if (!existingSupplier) {

        throw new Error(
            'Supplier not found'
        );

    }


    // -----------------------------------------------------
    // Frontend sends snake_case
    // -----------------------------------------------------

    const {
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
    } = supplierData;


    // -----------------------------------------------------
    // Supplier Name Validation
    // -----------------------------------------------------

    if (
        !supplier_name ||
        !String(supplier_name).trim()
    ) {

        throw new Error(
            'Supplier name is required'
        );

    }


    // -----------------------------------------------------
    // SUPPLIER CODE
    //
    // Supplier Code is also the initial username.
    //
    // Therefore don't allow changing it after creation.
    // -----------------------------------------------------

    if (
        supplier_code !== undefined &&
        supplier_code !== null
    ) {

        const newSupplierCode =
            String(
                supplier_code
            ).trim();


        if (!newSupplierCode) {

            throw new Error(
                'Supplier code is required'
            );

        }


        if (
            newSupplierCode !==
            existingSupplier.supplier_code
        ) {

            throw new Error(
                'Supplier code cannot be changed after supplier creation'
            );

        }

    }


    // -----------------------------------------------------
    // Convert snake_case → camelCase
    // -----------------------------------------------------

    const updateData = {

        supplierCode:
            existingSupplier.supplier_code,

        supplierName:
            String(
                supplier_name
            ).trim(),

        address,

        city,

        state,

        pincode,

        contactPerson:
            contact_person,

        phone,

        email,

        gstNumber:
            gst_number,

        isActive:
            is_active

    };


    // -----------------------------------------------------
    // Update Supplier + Sync User Active State
    // -----------------------------------------------------

    let connection;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        await connection.execute(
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
                updateData.supplierName,
                updateData.address || null,
                updateData.city || null,
                updateData.state || null,
                updateData.pincode || null,
                updateData.contactPerson || null,
                updateData.phone || null,
                updateData.email || null,
                updateData.gstNumber || null,
                updateData.isActive ? 1 : 0,
                supplierId
            ]
        );

        await connection.execute(
            `
            UPDATE users
            SET
                is_active = ?,
                updated_at = CURRENT_TIMESTAMP
            WHERE supplier_id = ?
              AND role = 'SUPPLIER'
            `,
            [
                updateData.isActive ? 1 : 0,
                supplierId
            ]
        );

        await connection.commit();
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }


    // -----------------------------------------------------
    // Return Updated Supplier
    // -----------------------------------------------------

    return supplierRepository.findSupplierById(
        supplierId
    );

};



module.exports = {

    createSupplier,

    getAllSuppliers,

    getSupplierById,

    updateSupplier

};