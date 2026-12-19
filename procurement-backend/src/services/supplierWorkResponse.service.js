const db = require('../config/db');

const repository =
    require('../repositories/supplierWorkResponse.repository');

const {
    encrypt,
    decrypt
} = require('./encryption.service');

const {
    verifySupplierPassword
} = require('./supplierResponse.service');

const {
    parseQuotedAmountToPaise,
    parseStoredAmountToPaise,
    paiseToString,
    validateRateValidUntil,
    getValidityStatus
} = require('./workQuotation.util');

const {
    assertVendorApproved
} = require('./vendorOnboarding.service');


// =========================================================
// WORK ENQUIRY - SUPPLIER RESPONSE
//
// One TOTAL amount (encrypted) + one "rate valid until" date.
// Password rules, locking and deadline rules are the same as
// the Purchase supplier flow.
// =========================================================

const MAX_REMARKS_LENGTH = 1000;


const httpError = (message, statusCode = 400) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};


const toPositiveId = (value, label) => {

    const id = Number(value);

    if (!Number.isInteger(id) || id <= 0) {
        throw httpError(`Invalid ${label}`);
    }

    return id;
};


// '' / null / undefined  =>  "not supplied"
const isBlank = (value) =>
    value === undefined ||
    value === null ||
    (typeof value === 'string' && value.trim() === '');


const normalizeRemarks = (remarks) => {

    if (remarks === undefined) {
        return undefined;               // leave stored value untouched
    }

    if (remarks === null) {
        return null;
    }

    if (typeof remarks !== 'string') {
        throw httpError('Invalid remarks');
    }

    const text = remarks.trim();

    if (text.length > MAX_REMARKS_LENGTH) {
        throw httpError(
            `Remarks cannot exceed ${MAX_REMARKS_LENGTH} characters`
        );
    }

    return text === '' ? null : text;
};


// Response DEADLINE (work_enquiries.valid_up_to) - NOT the rate validity.
const checkResponseDeadline = (assignment) => {

    if (!assignment.valid_up_to) {
        throw httpError(
            'Work enquiry response deadline is not configured'
        );
    }

    if (
        Number(assignment.response_deadline_expired) === 1
    ) {
        throw httpError(
            'Quotation response period has expired. ' +
            'Supplier response was allowed only until ' +
            `${assignment.valid_up_to_text}.`
        );
    }
};


const assertEditable = (assignment, message) => {

    if (!assignment) {
        throw httpError('Work enquiry assignment not found', 404);
    }

    if (
        assignment.response_status === 'SUBMITTED' ||
        assignment.response_status === 'LOCKED'
    ) {
        throw httpError(message, 409);
    }
};


const getVerifiedAssignment = async (
    workEnquiryId,
    supplierId
) => {

    const assignment =
        await repository.findAssignedWorkEnquiry(
            workEnquiryId,
            supplierId
        );

    if (!assignment) {
        throw httpError(
            'This work enquiry is not assigned to you',
            403
        );
    }

    return assignment;
};


const decryptAmountSafe = (encryptedValue) => {

    if (!encryptedValue) {
        return null;
    }

    try {
        return paiseToString(
            parseStoredAmountToPaise(decrypt(encryptedValue))
        );
    } catch (error) {
        console.error('Work amount decryption failed:', error.message);
        throw httpError('Unable to read the saved quotation', 500);
    }
};


const formatResponse = (response) => {

    if (!response) {
        return null;
    }

    return {
        workResponseId:
            response.work_response_id,
        status:
            response.status,
        totalAmount:
            decryptAmountSafe(response.encrypted_total_amount),
        rateValidUntil:
            response.rate_valid_until,
        rateValidityStatus:
            response.rate_validity_status,
        remarks:
            response.remarks || '',
        submittedAt:
            response.submitted_at,
        lockedAt:
            response.locked_at
    };
};


// =========================================================
// LIST
// =========================================================

const getMyWorkEnquiries = async (supplierId) => {

    const validSupplierId =
        toPositiveId(supplierId, 'supplier ID');

    await assertVendorApproved(validSupplierId);

    const today = await repository.getToday();

    const rows =
        await repository.findAssignedWorkEnquiriesBySupplierId(
            validSupplierId
        );

    return rows.map(row => ({
        ...row,
        rate_validity_status:
            getValidityStatus(row.rate_valid_until, today)
    }));
};


// =========================================================
// DETAILS
// =========================================================

const getWorkEnquiryForSupplier = async ({
    workEnquiryId,
    supplierId
}) => {

    const validSupplierId =
        toPositiveId(supplierId, 'supplier ID');

    await assertVendorApproved(validSupplierId);

    const validWorkEnquiryId =
        toPositiveId(workEnquiryId, 'work enquiry ID');

    const assignment =
        await getVerifiedAssignment(
            validWorkEnquiryId,
            validSupplierId
        );

    const items =
        await repository.findWorkItems(validWorkEnquiryId);

    const response =
        await repository.findResponseByAssignmentId(
            assignment.work_enquiry_supplier_id
        );

    return {
        enquiry: assignment,
        items,
        today: await repository.getToday(),
        response: formatResponse(response)
    };
};


// =========================================================
// SAVE DRAFT   (amount / date optional, validated if present)
// =========================================================

const saveDraft = async ({
    workEnquiryId,
    supplierId,
    totalAmount,
    rateValidUntil,
    remarks
}) => {

    const validSupplierId =
        toPositiveId(supplierId, 'supplier ID');

    await assertVendorApproved(validSupplierId);

    const validWorkEnquiryId =
        toPositiveId(workEnquiryId, 'work enquiry ID');

    const normalizedRemarks = normalizeRemarks(remarks);

    if (
        isBlank(totalAmount) &&
        isBlank(rateValidUntil) &&
        normalizedRemarks === undefined
    ) {
        throw httpError(
            'Enter the total amount or the rate validity date to save a draft'
        );
    }

    const fields = {};

    if (!isBlank(totalAmount)) {
        fields.encryptedTotalAmount = encrypt(
            paiseToString(parseQuotedAmountToPaise(totalAmount))
        );
    }

    if (!isBlank(rateValidUntil)) {
        fields.rateValidUntil = validateRateValidUntil(
            rateValidUntil,
            await repository.getToday()
        );
    }

    if (normalizedRemarks !== undefined) {
        fields.remarks = normalizedRemarks;
    }

    const assignment =
        await getVerifiedAssignment(
            validWorkEnquiryId,
            validSupplierId
        );

    assertEditable(
        assignment,
        'Supplier response has already been submitted and cannot be modified'
    );

    checkResponseDeadline(assignment);

    let connection;

    try {

        connection = await db.getConnection();
        await connection.beginTransaction();

        const locked = await repository.lockAssignment(
            connection,
            assignment.work_enquiry_supplier_id
        );

        assertEditable(
            locked,
            'Supplier response has already been submitted and cannot be modified'
        );

        let response =
            await repository.findResponseByAssignmentId(
                assignment.work_enquiry_supplier_id,
                connection
            );

        const workResponseId = response
            ? response.work_response_id
            : await repository.createResponse(
                connection,
                assignment.work_enquiry_supplier_id
            );

        await repository.updateDraftFields(
            connection,
            workResponseId,
            fields
        );

        await repository.updateAssignmentResponseStatus(
            connection,
            assignment.work_enquiry_supplier_id,
            'DRAFT'
        );

        await connection.commit();

        return {
            workResponseId,
            workEnquiryId: validWorkEnquiryId,
            status: 'DRAFT',
            message: 'Work quotation draft saved successfully'
        };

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
};


// =========================================================
// FINAL SUBMIT   (password required, exactly-once)
// =========================================================

const submitResponse = async ({
    workEnquiryId,
    supplierId,
    totalAmount,
    rateValidUntil,
    remarks,
    password
}) => {

    const validSupplierId =
        toPositiveId(supplierId, 'supplier ID');

    await assertVendorApproved(validSupplierId);

    const validWorkEnquiryId =
        toPositiveId(workEnquiryId, 'work enquiry ID');

    // ---- validate everything BEFORE the password is checked or
    //      anything is written (nothing is saved on bad input)
    const amountPaise =
        parseQuotedAmountToPaise(totalAmount);

    const validUntil = validateRateValidUntil(
        rateValidUntil,
        await repository.getToday()
    );

    const normalizedRemarks = normalizeRemarks(remarks);

    const assignment =
        await getVerifiedAssignment(
            validWorkEnquiryId,
            validSupplierId
        );

    assertEditable(
        assignment,
        'Supplier response has already been submitted'
    );

    checkResponseDeadline(assignment);

    // ---- same password verification as the Purchase flow
    await verifySupplierPassword({
        supplierId: validSupplierId,
        password
    });

    let connection;

    try {

        connection = await db.getConnection();
        await connection.beginTransaction();

        // Serialise concurrent submits: the second one waits here,
        // then sees LOCKED and is refused.
        const locked = await repository.lockAssignment(
            connection,
            assignment.work_enquiry_supplier_id
        );

        assertEditable(
            locked,
            'Supplier response has already been submitted'
        );

        const existing =
            await repository.findResponseByAssignmentId(
                assignment.work_enquiry_supplier_id,
                connection
            );

        const workResponseId = existing
            ? existing.work_response_id
            : await repository.createResponse(
                connection,
                assignment.work_enquiry_supplier_id
            );

        const affected = await repository.finalizeResponse(
            connection,
            workResponseId,
            {
                encryptedTotalAmount:
                    encrypt(paiseToString(amountPaise)),
                rateValidUntil:
                    validUntil,
                remarks:
                    normalizedRemarks === undefined
                        ? (existing?.remarks ?? null)
                        : normalizedRemarks
            }
        );

        if (affected !== 1) {
            throw httpError(
                'Supplier response has already been submitted',
                409
            );
        }

        await repository.updateAssignmentResponseStatus(
            connection,
            assignment.work_enquiry_supplier_id,
            'LOCKED'
        );

        await connection.commit();

        return {
            workResponseId,
            workEnquiryId: validWorkEnquiryId,
            status: 'LOCKED',
            rateValidUntil: validUntil,
            message:
                'Work quotation submitted successfully and is now locked'
        };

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
};


module.exports = {
    getMyWorkEnquiries,
    getWorkEnquiryForSupplier,
    saveDraft,
    submitResponse
};
