const db = require('../config/db');

/**
 * Chairman Enquiry Repository
 *
 * Chairman module साठी enquiry related
 * सर्व database queries येथे ठेवण्यात येतील.
 */

/**
 * Get all enquiries which are shared
 * and can be viewed by Chairman.
 */
const findAllChairmanEnquiries = async () => {
    const [rows] = await db.query(`
        SELECT
            pe.enquiry_id,
            pe.enquiry_number,
            pe.division,
            pe.enquiry_date,
            pe.valid_up_to,
            pe.pdf_file_name,
            pe.pdf_storage_path,
            pe.pdf_uploaded_at,
            pe.status,
            pe.created_at,
            pe.updated_at,

            COUNT(DISTINCT es.enquiry_supplier_id) AS supplier_count

        FROM purchase_enquiries pe

        LEFT JOIN enquiry_suppliers es
            ON es.enquiry_id = pe.enquiry_id

        WHERE pe.status IN (
            'SHARED',
            'RESPONSE_IN_PROGRESS',
            'RESPONSE_CLOSED',
            'UNDER_REVIEW',
            'COMPLETED'
        )

        GROUP BY
            pe.enquiry_id,
            pe.enquiry_number,
            pe.division,
            pe.enquiry_date,
            pe.valid_up_to,
            pe.pdf_file_name,
            pe.pdf_storage_path,
            pe.pdf_uploaded_at,
            pe.status,
            pe.created_at,
            pe.updated_at

        ORDER BY pe.created_at DESC
    `);

    return rows;
};


/**
 * Get single enquiry details.
 */
const findChairmanEnquiryById = async (enquiryId) => {
    const [rows] = await db.query(
        `
        SELECT
            pe.enquiry_id,
            pe.enquiry_number,
            pe.division,
            pe.enquiry_date,
            pe.valid_up_to,
            pe.pdf_file_name,
            pe.pdf_storage_path,
            pe.pdf_uploaded_at,
            pe.status,
            pe.created_by,
            pe.created_at,
            pe.updated_at

        FROM purchase_enquiries pe

        WHERE pe.enquiry_id = ?
        LIMIT 1
        `,
        [enquiryId]
    );

    return rows[0] || null;
};


/**
 * Get items of an enquiry.
 */
const findEnquiryItems = async (enquiryId) => {
    const [rows] = await db.query(
        `
        SELECT
            ei.enquiry_item_id,
            ei.enquiry_id,
            ei.serial_number,
            ei.item_code,
            ei.item_name,
            ei.unit,
            ei.enquiry_quantity,
            ei.created_at

        FROM enquiry_items ei

        WHERE ei.enquiry_id = ?

        ORDER BY ei.serial_number ASC
        `,
        [enquiryId]
    );

    return rows;
};


/**
 * Get all suppliers assigned to an enquiry.
 */
const findEnquirySuppliers = async (enquiryId) => {
    const [rows] = await db.query(
        `
        SELECT
            es.enquiry_supplier_id,
            es.enquiry_id,
            es.supplier_id,

            es.shared_at,
            es.response_status,
            es.submitted_at,
            es.created_at,

            s.supplier_code,
            s.supplier_name,
            s.address,
            s.city,
            s.state,
            s.pincode,
            s.contact_person,
            s.phone,
            s.email,
            s.gst_number

        FROM enquiry_suppliers es

        INNER JOIN suppliers s
            ON s.supplier_id = es.supplier_id

        WHERE es.enquiry_id = ?

        ORDER BY s.supplier_name ASC
        `,
        [enquiryId]
    );

    return rows;
};


/**
 * Get a particular supplier assignment
 * for a particular enquiry.
 */
const findEnquirySupplier = async (
    enquiryId,
    enquirySupplierId
) => {
    const [rows] = await db.query(
        `
        SELECT
            es.enquiry_supplier_id,
            es.enquiry_id,
            es.supplier_id,

            es.shared_at,
            es.response_status,
            es.submitted_at,
            es.created_at,

            s.supplier_code,
            s.supplier_name,
            s.address,
            s.city,
            s.state,
            s.pincode,
            s.contact_person,
            s.phone,
            s.email,
            s.gst_number

        FROM enquiry_suppliers es

        INNER JOIN suppliers s
            ON s.supplier_id = es.supplier_id

        WHERE
            es.enquiry_id = ?
            AND es.enquiry_supplier_id = ?

        LIMIT 1
        `,
        [
            enquiryId,
            enquirySupplierId
        ]
    );

    return rows[0] || null;
};


/**
 * Get supplier response for an assignment.
 */
const findSupplierResponse = async (
    enquirySupplierId
) => {
    const [rows] = await db.query(
        `
        SELECT
            sr.response_id,
            sr.enquiry_supplier_id,
            sr.status,
            sr.submitted_at,
            sr.locked_at,
            sr.created_at,
            sr.updated_at

        FROM supplier_responses sr

        WHERE sr.enquiry_supplier_id = ?

        LIMIT 1
        `,
        [enquirySupplierId]
    );

    return rows[0] || null;
};


/**
 * Get encrypted supplier response items.
 *
 * Decryption will NOT happen in repository.
 * Repository only fetches database data.
 */
const findSupplierResponseItems = async (
    responseId
) => {
    const [rows] = await db.query(
        `
        SELECT
            sri.response_item_id,
            sri.response_id,
            sri.enquiry_item_id,

            sri.encrypted_response_quantity,
            sri.encrypted_rate,

            sri.created_at,
            sri.updated_at

        FROM supplier_response_items sri

        WHERE sri.response_id = ?

        ORDER BY sri.enquiry_item_id ASC
        `,
        [responseId]
    );

    return rows;
};


/**
 * Get complete supplier response information.
 *
 * This is useful for Chairman service.
 */
const findSupplierResponseDetails = async (
    enquiryId,
    enquirySupplierId
) => {
    const [rows] = await db.query(
        `
        SELECT
            es.enquiry_supplier_id,
            es.enquiry_id,
            es.supplier_id,
            es.response_status,

            s.supplier_code,
            s.supplier_name,

            sr.response_id,
            sr.status AS supplier_response_status,
            sr.submitted_at,
            sr.locked_at,
            sr.created_at AS response_created_at,
            sr.updated_at AS response_updated_at

        FROM enquiry_suppliers es

        INNER JOIN suppliers s
            ON s.supplier_id = es.supplier_id

        LEFT JOIN supplier_responses sr
            ON sr.enquiry_supplier_id =
               es.enquiry_supplier_id

        WHERE
            es.enquiry_id = ?
            AND es.enquiry_supplier_id = ?

        LIMIT 1
        `,
        [
            enquiryId,
            enquirySupplierId
        ]
    );

    return rows[0] || null;
};


module.exports = {
    findAllChairmanEnquiries,
    findChairmanEnquiryById,
    findEnquiryItems,
    findEnquirySuppliers,
    findEnquirySupplier,
    findSupplierResponse,
    findSupplierResponseItems,
    findSupplierResponseDetails
};