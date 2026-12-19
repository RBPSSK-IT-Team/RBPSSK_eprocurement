const repository = require('../repositories/chairmanSupplierDiscount.repository');
const Decimal = require('decimal.js');
const db = require('../config/db');
const LEVELS = ['RATE_WISE', 'ITEM_AMOUNT_WISE', 'TOTAL_AMOUNT_WISE'];
const TYPES = ['FIXED', 'PERCENTAGE'];
function validateIds(d) {
  for (const [k, v] of Object.entries({ meetingId: d.meetingId, enquiryId: d.enquiryId, supplierId: d.supplierId })) {
    if (!Number.isSafeInteger(Number(v)) || Number(v) <= 0) throw new Error(`Invalid ${k}`);
  }
}
async function getDiscount(d) {
  validateIds(d);
  return repository.getDiscount(Number(d.meetingId), Number(d.enquiryId), Number(d.supplierId));
}
async function saveDiscount(d) {
  validateIds(d);
  const meetingId = Number(d.meetingId), enquiryId = Number(d.enquiryId), supplierId = Number(d.supplierId);
  const level = String(d.discountLevel || '').toUpperCase();
  const type = String(d.discountType || '').toUpperCase();
  const value = Number(d.discountValue), createdBy = Number(d.createdBy);
  if (!LEVELS.includes(level)) throw new Error('Invalid discount level');
  if (level !== 'TOTAL_AMOUNT_WISE') throw new Error('Only TOTAL_AMOUNT_WISE discounts are saved as a supplier-level discount. Save RATE_WISE and ITEM_AMOUNT_WISE discounts with each item final rate.');
  if (!TYPES.includes(type)) throw new Error('Invalid discount type');
  if (!Number.isFinite(value) || value < 0) throw new Error('Discount value must be zero or greater');
  if (type === 'PERCENTAGE' && value > 100) throw new Error('Percentage discount cannot exceed 100');
  if (!Number.isSafeInteger(createdBy) || createdBy <= 0) throw new Error('Invalid createdBy user');

  const existing = await repository.getDiscount(meetingId, enquiryId, supplierId);
  if (existing) {
    const error = new Error('Discount has already been saved and cannot be changed.');
    error.statusCode = 409;
    throw error;
  }

  // Totals are based on saved chairman final-rate rows. The UI must save the
  // supplier-rate-derived final rates first for TOTAL_AMOUNT_WISE.
  const [rows] = await db.query(
    `SELECT COUNT(*) AS item_count,
            COALESCE(SUM(final_amount),0) AS gross_total,
            COUNT(CASE WHEN discount_level='TOTAL_AMOUNT_WISE' THEN 1 END) AS total_level_count
       FROM chairman_final_rates
      WHERE meeting_id=? AND enquiry_id=? AND supplier_id=?`,
    [meetingId, enquiryId, supplierId]
  );
  const [expectedRows] = await db.query(
    `SELECT COUNT(*) AS expected_count FROM enquiry_items WHERE enquiry_id=?`,
    [enquiryId]
  );
  const savedCount = Number(rows[0]?.item_count || 0);
  const expectedCount = Number(expectedRows[0]?.expected_count || 0);
  if (expectedCount <= 0 || savedCount !== expectedCount) {
    throw new Error('Save the supplier final rate for every enquiry item before saving the total discount.');
  }
  const totalLevelCount = Number(rows[0]?.total_level_count || 0);
  if (totalLevelCount !== savedCount) {
    throw new Error('All saved item final rates must use TOTAL_AMOUNT_WISE before saving a supplier-level discount.');
  }
  const gross = new Decimal(rows[0]?.gross_total || 0);
  if (!gross.isFinite() || gross.lte(0)) throw new Error('Supplier gross total must be greater than zero.');
  const discountValueDecimal = new Decimal(value);
  const rawDiscount = type === 'PERCENTAGE'
    ? gross.mul(discountValueDecimal).div(100)
    : discountValueDecimal;
  const discount = Decimal.min(gross, rawDiscount).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const net = gross.minus(discount).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const grossTotal = gross.toFixed(3);
  const discountAmount = discount.toFixed(3);
  const netTotal = net.toFixed(3);

  return repository.saveDiscount({ meetingId, enquiryId, supplierId, discountLevel: level, discountType: type, discountValue: value, grossTotal, discountAmount, netTotal, createdBy });
}
module.exports = { getDiscount, saveDiscount };
