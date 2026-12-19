const Decimal = require('decimal.js');
const db = require('../config/db');

const chairmanFinalRateRepository =
    require('../repositories/chairmanFinalRate.repository');

const chairmanEnquiryRepository =
    require('../repositories/chairmanEnquiry.repository');

const {
    decrypt
} = require('./encryption.service');


/**
 * Calculate supplier quoted amount
 *
 * QQ = Quoted Quantity
 * QR = Quoted Rate
 * QA = QQ × QR
 */
const getSupplierQuotedAmount = async (
    enquiryId,
    supplierId,
    enquiryItemId
) => {

    // -----------------------------------------
    // Find supplier assignment
    // -----------------------------------------

    const suppliers =
        await chairmanEnquiryRepository
            .findEnquirySuppliers(enquiryId);

    const supplier =
        suppliers.find(
            item =>
                Number(item.supplier_id) ===
                Number(supplierId)
        );

    if (!supplier) {

        throw new Error(
            'Supplier is not assigned to this enquiry'
        );

    }


    // -----------------------------------------
    // Find supplier response
    // -----------------------------------------

    const response =
        await chairmanEnquiryRepository
            .findSupplierResponse(
                supplier.enquiry_supplier_id
            );


    if (!response) {

        throw new Error(
            'Supplier response not found'
        );

    }


    // -----------------------------------------
    // Find response items
    // -----------------------------------------

    const responseItems =
        await chairmanEnquiryRepository
            .findSupplierResponseItems(
                response.response_id
            );


    const responseItem =
        responseItems.find(
            item =>
                Number(item.enquiry_item_id) ===
                Number(enquiryItemId)
        );


    if (!responseItem) {

        throw new Error(
            'Supplier response for this item not found'
        );

    }


    // -----------------------------------------
    // Decrypt QQ
    // -----------------------------------------

    let quotedQuantity;
    let quotedRate;


    try {

        quotedQuantity =
            new Decimal(
                decrypt(
                    responseItem.encrypted_response_quantity
                )
            );

    } catch (error) {

        throw new Error(
            'Unable to decrypt supplier quoted quantity'
        );

    }


    // -----------------------------------------
    // Decrypt QR
    // -----------------------------------------

    try {

        quotedRate =
            new Decimal(
                decrypt(
                    responseItem.encrypted_rate
                )
            );

    } catch (error) {

        throw new Error(
            'Unable to decrypt supplier quoted rate'
        );

    }


    // -----------------------------------------
    // Validate supplier values
    // -----------------------------------------

    if (
        !quotedQuantity.isFinite() ||
        quotedQuantity.isNegative()
    ) {

        throw new Error(
            'Supplier quoted quantity is invalid'
        );

    }


    if (
        !quotedRate.isFinite() ||
        quotedRate.isNegative()
    ) {

        throw new Error(
            'Supplier quoted rate is invalid'
        );

    }


    // -----------------------------------------
    // QA = QQ × QR
    // -----------------------------------------

    const quotedAmount =
        quotedQuantity.mul(
            quotedRate
        );


    return {

        quotedQuantity,

        quotedRate,

        quotedAmount

    };
};


/**
 * Create final rate
 *
 * FR = Final Rate
 * FQ = Final Quantity
 * FA = FR × FQ
 * DA = QA - FA
 */
const createFinalRate = async (data) => {

    const {
        meetingId,
        enquiryId,
        supplierId,
        enquiryItemId,
        finalRate,
        finalQuantity,
        discountLevel = null,
        itemDiscountType = null,
        itemDiscountValue = null,
        createdBy
    } = data;


    // -----------------------------------------
    // Basic validation
    // -----------------------------------------

    if (!meetingId) {

        throw new Error(
            'Meeting ID is required'
        );

    }


    if (!enquiryId) {

        throw new Error(
            'Enquiry ID is required'
        );

    }


    if (!supplierId) {

        throw new Error(
            'Supplier ID is required'
        );

    }


    if (!enquiryItemId) {

        throw new Error(
            'Enquiry Item ID is required'
        );

    }


    if (
        finalRate === undefined ||
        finalRate === null ||
        finalRate === ''
    ) {

        throw new Error(
            'Final rate is required'
        );

    }


    if (
        finalQuantity === undefined ||
        finalQuantity === null ||
        finalQuantity === ''
    ) {

        throw new Error(
            'Final quantity is required'
        );

    }


    if (!createdBy) {

        throw new Error(
            'Created by is required'
        );

    }


    // -----------------------------------------
    // Decimal validation
    // -----------------------------------------

    let rate;
    let quantity;


    try {

        rate =
            new Decimal(finalRate);

    } catch (error) {

        throw new Error(
            'Final rate must be a valid number'
        );

    }


    try {

        quantity =
            new Decimal(finalQuantity);

    } catch (error) {

        throw new Error(
            'Final quantity must be a valid number'
        );

    }


    if (
        !rate.isFinite() ||
        rate.isNegative()
    ) {

        throw new Error(
            'Final rate must be a valid positive number'
        );

    }


    if (
        !quantity.isFinite() ||
        quantity.isNegative()
    ) {

        throw new Error(
            'Final quantity must be a valid positive number'
        );

    }


    // -----------------------------------------
    // Check duplicate record
    // -----------------------------------------

    const existing =
        await chairmanFinalRateRepository
            .findFinalRate(
                meetingId,
                enquiryId,
                supplierId,
                enquiryItemId
            );


    if (existing) {

        throw new Error(
            'Final rate already exists for this item'
        );

    }

    // Enforce one discount level for this supplier + enquiry + meeting on the server.
    // This prevents API requests from mixing RATE_WISE, ITEM_AMOUNT_WISE and TOTAL_AMOUNT_WISE.
    const requestedLevel = String(discountLevel || '').toUpperCase();
    const validLevels = ['RATE_WISE', 'ITEM_AMOUNT_WISE', 'TOTAL_AMOUNT_WISE'];
    if (requestedLevel && !validLevels.includes(requestedLevel)) {
        throw new Error('Invalid discount level');
    }
    if (requestedLevel) {
        const [levelRows] = await db.query(
            `SELECT DISTINCT discount_level
               FROM chairman_final_rates
              WHERE meeting_id=? AND enquiry_id=? AND supplier_id=?
                AND discount_level IS NOT NULL AND discount_level <> ''`,
            [meetingId, enquiryId, supplierId]
        );
        const savedLevels = [...new Set((levelRows || [])
            .map(row => String(row.discount_level || '').toUpperCase())
            .filter(Boolean))];
        if (savedLevels.some(level => level !== requestedLevel)) {
            const error = new Error('A discount level is already saved for this supplier and enquiry. You cannot mix or change discount levels.');
            error.statusCode = 409;
            throw error;
        }
    }

    // -----------------------------------------
    // Get supplier QA
    // -----------------------------------------

    const supplierAmount =
        await getSupplierQuotedAmount(
            enquiryId,
            supplierId,
            enquiryItemId
        );


    const quotedAmount =
        supplierAmount.quotedAmount;

    // TOTAL_AMOUNT_WISE must never accept a client-calculated/edited rate.
    // The authoritative rate and quantity come from the decrypted supplier response.
    const normalizedLevel = String(discountLevel || '').toUpperCase();
    if (normalizedLevel === 'TOTAL_AMOUNT_WISE') {
        rate = supplierAmount.quotedRate;
        quantity = supplierAmount.quotedQuantity;
    } else if (
        ['RATE_WISE', 'ITEM_AMOUNT_WISE'].includes(normalizedLevel) &&
        itemDiscountValue !== null && itemDiscountValue !== undefined && itemDiscountValue !== ''
    ) {
        const discountValueDecimal = new Decimal(itemDiscountValue);
        const discountTypeNormalized = String(itemDiscountType || '').toUpperCase();
        if (!discountValueDecimal.isFinite() || discountValueDecimal.isNegative()) {
            throw new Error('Item discount value must be zero or greater');
        }
        if (!['FIXED', 'PERCENTAGE'].includes(discountTypeNormalized)) {
            throw new Error('Valid item discount type is required');
        }
        if (discountTypeNormalized === 'PERCENTAGE' && discountValueDecimal.gt(100)) {
            throw new Error('Percentage discount cannot exceed 100');
        }
        const base = normalizedLevel === 'RATE_WISE'
            ? supplierAmount.quotedRate
            : supplierAmount.quotedAmount;
        const discount = discountTypeNormalized === 'PERCENTAGE'
            ? base.mul(discountValueDecimal).div(100)
            : discountValueDecimal;
        if (discount.gt(base)) {
            throw new Error(normalizedLevel === 'RATE_WISE'
                ? 'Discount cannot be more than the supplier rate'
                : 'Discount cannot be more than the item amount');
        }
        const discountedBase = base.minus(discount);
        rate = normalizedLevel === 'RATE_WISE'
            ? discountedBase
            : (supplierAmount.quotedQuantity.gt(0)
                ? discountedBase.div(supplierAmount.quotedQuantity)
                : new Decimal(0));
        rate = rate.toDecimalPlaces(6, Decimal.ROUND_HALF_UP);
        quantity = supplierAmount.quotedQuantity;
    }

    // -----------------------------------------
    // FA = FR × FQ
    // -----------------------------------------

    const finalAmount =
        rate.mul(quantity);


    // -----------------------------------------
    // DA = QA - FA
    // -----------------------------------------

    const differenceAmount =
        quotedAmount.sub(
            finalAmount
        );


    // -----------------------------------------
    // Save final rate
    // -----------------------------------------

    const result =
        await chairmanFinalRateRepository
            .createFinalRate({

                meetingId,

                enquiryId,

                supplierId,

                enquiryItemId,

                finalRate:
                    rate.toFixed(6),

                finalQuantity:
                    quantity.toFixed(3),

                differenceAmount:
                    differenceAmount.toFixed(3),

                discountLevel,
                itemDiscountType,
                itemDiscountValue: itemDiscountValue === null || itemDiscountValue === undefined ? null : Number(itemDiscountValue).toFixed(3),
                createdBy

            });


    // -----------------------------------------
    // Return created record
    // -----------------------------------------

    return await chairmanFinalRateRepository
        .findFinalRateById(
            result.finalRateId
        );
};


/**
 * Update final rate
 *
 * Recalculates:
 *
 * FA = FR × FQ
 * DA = QA - FA
 */
const updateFinalRate = async (
    finalRateId,
    data
) => {

    if (!finalRateId) {

        throw new Error(
            'Final rate ID is required'
        );

    }


    // -----------------------------------------
    // Find existing record
    // -----------------------------------------

    const existing =
        await chairmanFinalRateRepository
            .findFinalRateById(
                finalRateId
            );


    if (!existing) {

        throw new Error(
            'Final rate record not found'
        );

    }


    const {
        finalRate,
        finalQuantity
    } = data;


    // -----------------------------------------
    // Validate input
    // -----------------------------------------

    if (
        finalRate === undefined ||
        finalRate === null ||
        finalRate === ''
    ) {

        throw new Error(
            'Final rate is required'
        );

    }


    if (
        finalQuantity === undefined ||
        finalQuantity === null ||
        finalQuantity === ''
    ) {

        throw new Error(
            'Final quantity is required'
        );

    }


    let rate;
    let quantity;


    try {

        rate =
            new Decimal(finalRate);

    } catch (error) {

        throw new Error(
            'Final rate must be a valid number'
        );

    }


    try {

        quantity =
            new Decimal(finalQuantity);

    } catch (error) {

        throw new Error(
            'Final quantity must be a valid number'
        );

    }


    if (
        !rate.isFinite() ||
        rate.isNegative()
    ) {

        throw new Error(
            'Final rate must be a valid positive number'
        );

    }


    if (
        !quantity.isFinite() ||
        quantity.isNegative()
    ) {

        throw new Error(
            'Final quantity must be a valid positive number'
        );

    }


    // -----------------------------------------
    // Get original supplier QA
    // -----------------------------------------

    const supplierAmount =
        await getSupplierQuotedAmount(
            existing.enquiry_id,
            existing.supplier_id,
            existing.enquiry_item_id
        );


    const quotedAmount =
        supplierAmount.quotedAmount;

    // TOTAL_AMOUNT_WISE rows always retain the supplier's original rate and quantity.
    // A direct API update must not be able to bypass the UI's locked fields.
    if (String(existing.discount_level || '').toUpperCase() === 'TOTAL_AMOUNT_WISE') {
        rate = supplierAmount.quotedRate;
        quantity = supplierAmount.quotedQuantity;
    }

    // -----------------------------------------
    // FA = FR × FQ
    // -----------------------------------------

    const finalAmount =
        rate.mul(quantity);


    // -----------------------------------------
    // DA = QA - FA
    // -----------------------------------------

    const differenceAmount =
        quotedAmount.sub(
            finalAmount
        );


    // -----------------------------------------
    // Update database
    // -----------------------------------------

    await chairmanFinalRateRepository
        .updateFinalRate(
            finalRateId,
            {

                finalRate:
                    rate.toFixed(6),

                finalQuantity:
                    quantity.toFixed(3),

                differenceAmount:
                    differenceAmount.toFixed(3),

                discountLevel: existing.discount_level ?? null,
                itemDiscountType: existing.item_discount_type ?? null,
                itemDiscountValue: existing.item_discount_value ?? null

            }
        );


    // -----------------------------------------
    // Return updated record
    // -----------------------------------------

    return await chairmanFinalRateRepository
        .findFinalRateById(
            finalRateId
        );
};


/**
 * Get final rate by ID
 */
const getFinalRateById = async (
    finalRateId
) => {

    const finalRate =
        await chairmanFinalRateRepository
            .findFinalRateById(
                finalRateId
            );


    if (!finalRate) {

        throw new Error(
            'Final rate record not found'
        );

    }


    return finalRate;
};


/**
 * Get all final rates for meeting
 */
const getFinalRatesByMeeting = async (
    meetingId
) => {

    if (!meetingId) {

        throw new Error(
            'Meeting ID is required'
        );

    }


    return await chairmanFinalRateRepository
        .findFinalRatesByMeetingId(
            meetingId
        );
};


/**
 * Get final rates for meeting + enquiry
 */
const getFinalRatesByMeetingAndEnquiry = async (
    meetingId,
    enquiryId
) => {

    if (!meetingId) {

        throw new Error(
            'Meeting ID is required'
        );

    }


    if (!enquiryId) {

        throw new Error(
            'Enquiry ID is required'
        );

    }


    return await chairmanFinalRateRepository
        .findFinalRatesByMeetingAndEnquiry(
            meetingId,
            enquiryId
        );
};


/**
 * Get final rates for supplier
 */
const getFinalRatesBySupplier = async (
    meetingId,
    enquiryId,
    supplierId
) => {

    if (!meetingId) {

        throw new Error(
            'Meeting ID is required'
        );

    }


    if (!enquiryId) {

        throw new Error(
            'Enquiry ID is required'
        );

    }


    if (!supplierId) {

        throw new Error(
            'Supplier ID is required'
        );

    }


    return await chairmanFinalRateRepository
        .findFinalRatesBySupplier(
            meetingId,
            enquiryId,
            supplierId
        );
};


/**
 * Delete final rate
 */
const deleteFinalRate = async (
    finalRateId
) => {

    if (!finalRateId) {

        throw new Error(
            'Final rate ID is required'
        );

    }


    const existing =
        await chairmanFinalRateRepository
            .findFinalRateById(
                finalRateId
            );


    if (!existing) {

        throw new Error(
            'Final rate record not found'
        );

    }


    await chairmanFinalRateRepository
        .deleteFinalRate(
            finalRateId
        );


    return {

        message:
            'Final rate deleted successfully'

    };
};


module.exports = {

    createFinalRate,

    updateFinalRate,

    getFinalRateById,

    getFinalRatesByMeeting,

    getFinalRatesByMeetingAndEnquiry,

    getFinalRatesBySupplier,

    deleteFinalRate

};