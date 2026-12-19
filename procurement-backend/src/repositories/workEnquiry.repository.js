const db = require('../config/db');


// ======================================================
// WORK ENQUIRY REPOSITORY
// Tables: work_enquiries, work_enquiry_items,
//         work_enquiry_suppliers
// ======================================================


const findByEnquiryNumber = async (
    enquiryNumber,
    connection = db
) => {

    const [rows] = await connection.execute(
        `
        SELECT work_enquiry_id
        FROM work_enquiries
        WHERE enquiry_number = ?
        LIMIT 1
        `,
        [enquiryNumber]
    );

    return rows[0] || null;
};


// valid_up_to = CURDATE() + 20 days (same rule as PE:
// upload day = Day 1, Day 21 is the last day)
const insertEnquiry = async (
    connection,
    data
) => {

    const [result] = await connection.execute(
        `
        INSERT INTO work_enquiries
        (
            enquiry_number,
            division,
            enquiry_date,
            valid_up_to,
            pdf_file_name,
            pdf_storage_path,
            status,
            created_by
        )
        VALUES
        (
            ?, ?, ?,
            DATE_ADD(CURDATE(), INTERVAL 20 DAY),
            ?, ?, ?, ?
        )
        `,
        [
            data.enquiryNumber,
            data.division,
            data.enquiryDate,
            data.pdfFileName,
            data.pdfStoragePath,
            data.status,
            data.createdBy
        ]
    );

    return result.insertId;
};


const insertItem = async (
    connection,
    workEnquiryId,
    item
) => {

    await connection.execute(
        `
        INSERT INTO work_enquiry_items
        (
            work_enquiry_id,
            serial_number,
            work_description,
            unit,
            quantity
        )
        VALUES (?, ?, ?, ?, ?)
        `,
        [
            workEnquiryId,
            item.serialNumber,
            item.itemName,
            item.unit || null,
            item.enquiryQuantity ?? 1
        ]
    );
};


const findHeaderById = async (
    workEnquiryId,
    connection = db
) => {

    const [rows] = await connection.execute(
        `
        SELECT
            work_enquiry_id,
            enquiry_number,
            division,
            enquiry_date,
            valid_up_to,
            pdf_file_name,
            pdf_storage_path,
            status,
            created_by,
            created_at,
            updated_at
        FROM work_enquiries
        WHERE work_enquiry_id = ?
        LIMIT 1
        `,
        [workEnquiryId]
    );

    return rows[0] || null;
};


const findItems = async (workEnquiryId) => {

    const [rows] = await db.execute(
        `
        SELECT
            work_item_id,
            work_enquiry_id,
            serial_number,
            work_description,
            unit,
            quantity,
            created_at
        FROM work_enquiry_items
        WHERE work_enquiry_id = ?
        ORDER BY serial_number ASC
        `,
        [workEnquiryId]
    );

    return rows;
};


const findAll = async () => {

    const [rows] = await db.execute(
        `
        SELECT
            we.work_enquiry_id,
            we.enquiry_number,
            we.division,
            we.enquiry_date,
            we.valid_up_to,
            we.pdf_file_name,
            we.status,
            we.created_by,
            we.created_at,
            we.updated_at,
            (
                SELECT COUNT(*)
                FROM work_enquiry_items wi
                WHERE wi.work_enquiry_id = we.work_enquiry_id
            ) AS item_count,
            (
                SELECT COUNT(*)
                FROM work_enquiry_suppliers ws
                WHERE ws.work_enquiry_id = we.work_enquiry_id
            ) AS supplier_count
        FROM work_enquiries we
        ORDER BY we.created_at DESC
        `
    );

    return rows;
};


// ======================================================
// SUPPLIER ASSIGNMENT
// ======================================================

const findAssignedSuppliers = async (workEnquiryId) => {

    const [rows] = await db.execute(
        `
        SELECT
            wes.work_enquiry_supplier_id,
            wes.work_enquiry_id,
            wes.supplier_id,
            s.supplier_code,
            s.supplier_name,
            s.address,
            s.city,
            s.state,
            s.pincode,
            s.contact_person,
            s.phone,
            s.email,
            s.gst_number,
            wes.shared_at,
            wes.response_status,
            wes.submitted_at,
            wes.created_at
        FROM work_enquiry_suppliers wes
        INNER JOIN suppliers s
            ON s.supplier_id = wes.supplier_id
        WHERE wes.work_enquiry_id = ?
        ORDER BY s.supplier_name ASC
        `,
        [workEnquiryId]
    );

    return rows;
};


const findActiveSuppliersByIds = async (
    connection,
    supplierIds
) => {

    const placeholders =
        supplierIds.map(() => '?').join(',');

    const [rows] = await connection.execute(
        `
        SELECT supplier_id
        FROM suppliers
        WHERE supplier_id IN (${placeholders})
          AND is_active = TRUE
        `,
        supplierIds
    );

    return rows;
};


const findAssignment = async (
    connection,
    workEnquiryId,
    supplierId
) => {

    const [rows] = await connection.execute(
        `
        SELECT work_enquiry_supplier_id
        FROM work_enquiry_suppliers
        WHERE work_enquiry_id = ?
          AND supplier_id = ?
        LIMIT 1
        `,
        [workEnquiryId, supplierId]
    );

    return rows[0] || null;
};


const createAssignment = async (
    connection,
    workEnquiryId,
    supplierId
) => {

    const [result] = await connection.execute(
        `
        INSERT INTO work_enquiry_suppliers
        (
            work_enquiry_id,
            supplier_id,
            shared_at,
            response_status
        )
        VALUES (?, ?, CURRENT_TIMESTAMP, 'PENDING')
        `,
        [workEnquiryId, supplierId]
    );

    return result.insertId;
};


const updateStatus = async (
    connection,
    workEnquiryId,
    status
) => {

    await connection.execute(
        `
        UPDATE work_enquiries
        SET status = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE work_enquiry_id = ?
        `,
        [status, workEnquiryId]
    );
};


const deleteAssignment = async (assignmentId) => {

    const [result] = await db.execute(
        `
        DELETE FROM work_enquiry_suppliers
        WHERE work_enquiry_supplier_id = ?
          AND response_status = 'PENDING'
        `,
        [assignmentId]
    );

    return result.affectedRows;
};


module.exports = {
    findByEnquiryNumber,
    insertEnquiry,
    insertItem,
    findHeaderById,
    findItems,
    findAll,
    findAssignedSuppliers,
    findActiveSuppliersByIds,
    findAssignment,
    createAssignment,
    updateStatus,
    deleteAssignment
};
