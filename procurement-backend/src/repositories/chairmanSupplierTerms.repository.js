const db = require('../config/db');

const createTerms = async (data) => {
    const {
        meetingId,
        enquiryId,
        supplierId,
        termsConditions,
        createdBy
    } = data;

    const [result] = await db.query(
        `
        INSERT INTO chairman_supplier_terms
        (
            meeting_id,
            enquiry_id,
            supplier_id,
            terms_conditions,
            created_by
        )
        VALUES (?, ?, ?, ?, ?)
        `,
        [
            meetingId,
            enquiryId,
            supplierId,
            JSON.stringify(termsConditions),
            createdBy
        ]
    );

    return await findById(result.insertId);
};

const updateTerms = async (id, data) => {
    const {
        termsConditions
    } = data;

    await db.query(
        `
        UPDATE chairman_supplier_terms
        SET
            terms_conditions = ?,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
        `,
        [
            JSON.stringify(termsConditions),
            id
        ]
    );

    return await findById(id);
};

const findById = async (id) => {
    const [rows] = await db.query(
        `
        SELECT
            id,
            meeting_id,
            enquiry_id,
            supplier_id,
            terms_conditions,
            created_by,
            created_at,
            updated_at
        FROM chairman_supplier_terms
        WHERE id = ?
        LIMIT 1
        `,
        [id]
    );

    if (!rows.length) {
        return null;
    }

    return parseTerms(rows[0]);
};

const findByMeetingAndEnquiry = async (
    meetingId,
    enquiryId
) => {
    const [rows] = await db.query(
        `
        SELECT
            id,
            meeting_id,
            enquiry_id,
            supplier_id,
            terms_conditions,
            created_by,
            created_at,
            updated_at
        FROM chairman_supplier_terms
        WHERE meeting_id = ?
          AND enquiry_id = ?
        ORDER BY supplier_id ASC
        `,
        [
            meetingId,
            enquiryId
        ]
    );

    return rows.map(parseTerms);
};

const findByMeetingEnquirySupplier = async (
    meetingId,
    enquiryId,
    supplierId
) => {
    const [rows] = await db.query(
        `
        SELECT
            id,
            meeting_id,
            enquiry_id,
            supplier_id,
            terms_conditions,
            created_by,
            created_at,
            updated_at
        FROM chairman_supplier_terms
        WHERE meeting_id = ?
          AND enquiry_id = ?
          AND supplier_id = ?
        LIMIT 1
        `,
        [
            meetingId,
            enquiryId,
            supplierId
        ]
    );

    if (!rows.length) {
        return null;
    }

    return parseTerms(rows[0]);
};

const deleteTerms = async (id) => {
    const [result] = await db.query(
        `
        DELETE FROM chairman_supplier_terms
        WHERE id = ?
        `,
        [id]
    );

    return result.affectedRows > 0;
};

const parseTerms = (row) => {
    let terms = row.terms_conditions;

    if (typeof terms === 'string') {
        try {
            terms = JSON.parse(terms);
        } catch (error) {
            terms = [];
        }
    }

    return {
        ...row,
        terms_conditions: terms || []
    };
};

module.exports = {
    createTerms,
    updateTerms,
    findById,
    findByMeetingAndEnquiry,
    findByMeetingEnquirySupplier,
    deleteTerms
};