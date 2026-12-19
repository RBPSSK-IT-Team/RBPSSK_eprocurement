const db = require('../config/db');
const getDiscount = async (meetingId, enquiryId, supplierId) => {
    const [rows] = await db.query(`SELECT discount_id, meeting_id, enquiry_id, supplier_id, discount_level, discount_type, discount_value, gross_total, discount_amount, net_total, created_by, created_at, updated_at FROM chairman_supplier_discounts WHERE meeting_id=? AND enquiry_id=? AND supplier_id=? LIMIT 1`, [meetingId, enquiryId, supplierId]);
    return rows[0] || null;
};
const saveDiscount = async (data) => {
    const { meetingId, enquiryId, supplierId, discountLevel, discountType, discountValue, grossTotal, discountAmount, netTotal, createdBy } = data;
    // Discount is immutable: do not overwrite a previously saved record.
    const existing = await getDiscount(meetingId, enquiryId, supplierId);
    if (existing) {
        const error = new Error('Discount has already been saved and cannot be changed.');
        error.statusCode = 409;
        throw error;
    }
    await db.query(
        `INSERT INTO chairman_supplier_discounts
        (meeting_id,enquiry_id,supplier_id,discount_level,discount_type,discount_value,gross_total,discount_amount,net_total,created_by)
        VALUES (?,?,?,?,?,?,?,?,?,?)`,
        [meetingId, enquiryId, supplierId, discountLevel, discountType, discountValue, grossTotal, discountAmount, netTotal, createdBy]
    );
    return getDiscount(meetingId, enquiryId, supplierId);
};
module.exports = { getDiscount, saveDiscount };
