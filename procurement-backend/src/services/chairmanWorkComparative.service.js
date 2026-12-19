const db = require('../config/db');

const repository =
    require('../repositories/chairmanWorkEnquiry.repository');

const supplierWorkRepository =
    require('../repositories/supplierWorkResponse.repository');

const chairmanWorkMeetingRepository =
    require('../repositories/chairmanWorkMeeting.repository');

const {
    decrypt
} = require('./encryption.service');

const {
    parseStoredAmountToPaise,
    paiseToString,
    getValidityStatus,
    calculateWorkDiscount
} = require('./workQuotation.util');


// =========================================================
// CHAIRMAN - WORK ENQUIRY COMPARATIVE + DISCOUNT
//
// * Gross  = the supplier's ONE total quoted amount
//            (decrypted ON THE SERVER, never taken from the browser)
// * Discount applies to that total only (FIXED or PERCENTAGE)
// * No item-wise rate / quantity maths for Work Enquiries
//
// The SAME builder feeds the Comparative screen and the
// Meeting PDF, so both always show identical figures.
// =========================================================

const SUBMITTED_STATES = ['SUBMITTED', 'LOCKED'];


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


const hasSubmitted = (row) =>
    SUBMITTED_STATES.includes(row.response_row_status) ||
    SUBMITTED_STATES.includes(row.response_status);


const decryptGrossPaise = (row) => {

    if (!row.encrypted_total_amount) {
        throw httpError(
            `Quotation of ${row.supplier_name} is missing its amount`,
            500
        );
    }

    try {
        return parseStoredAmountToPaise(
            decrypt(row.encrypted_total_amount)
        );
    } catch (error) {
        console.error('Work quotation decryption failed:', error.message);
        throw httpError('Unable to read a supplier quotation', 500);
    }
};


// DB decimal(18,3) -> FIXED: "50000.00"   PERCENTAGE: "2.5" / "5"
const formatDiscountValue = (value, type) => {

    const [whole, frac = ''] = String(value).split('.');

    const shown = type === 'FIXED'
        ? frac.slice(0, 2).padEnd(2, '0')
        : frac.replace(/0+$/, '');

    return shown ? `${whole}.${shown}` : whole;
};


// Resolve + verify the meeting <-> work enquiry link.
const resolveMeetingId = async (meetingId, workEnquiryId) => {

    if (meetingId !== undefined && meetingId !== null && meetingId !== '') {

        const validMeetingId = toPositiveId(meetingId, 'meeting ID');

        const link =
            await repository.findMeetingWorkEnquiryLink(
                validMeetingId,
                workEnquiryId
            );

        if (!link) {
            throw httpError(
                'This work enquiry is not part of the selected meeting',
                404
            );
        }

        return validMeetingId;
    }

    const meeting =
        await chairmanWorkMeetingRepository
            .findMeetingByWorkEnquiryId(workEnquiryId);

    if (!meeting) {
        throw httpError(
            'This work enquiry has not been added to any meeting',
            404
        );
    }

    return meeting.meeting_id;
};


// =========================================================
// COMPARATIVE DATA
// =========================================================

const getWorkComparative = async ({
    meetingId,
    workEnquiryId,
    audit = null          // { userId, ipAddress, userAgent } -> logs decrypts
}) => {

    const validWorkEnquiryId =
        toPositiveId(workEnquiryId, 'work enquiry ID');

    const workEnquiry =
        await repository.findWorkEnquiry(validWorkEnquiryId);

    if (!workEnquiry) {
        throw httpError('Work enquiry not found', 404);
    }

    const resolvedMeetingId =
        await resolveMeetingId(meetingId, validWorkEnquiryId);

    const [
        items,
        rows,
        discounts,
        today
    ] = await Promise.all([
        supplierWorkRepository.findWorkItems(validWorkEnquiryId),
        repository.findInvitedSuppliersWithQuotes(validWorkEnquiryId),
        repository.findDiscountsForEnquiry(
            resolvedMeetingId,
            validWorkEnquiryId
        ),
        supplierWorkRepository.getToday()
    ]);

    const discountBySupplier = new Map(
        discounts.map(d => [Number(d.supplier_id), d])
    );

    const suppliers = [];

    for (const row of rows) {

        const base = {
            supplierId:
                row.supplier_id,
            workEnquirySupplierId:
                row.work_enquiry_supplier_id,
            supplierCode:
                row.supplier_code,
            supplierName:
                row.supplier_name,
            contactPerson:
                row.contact_person,
            phone:
                row.phone,
            email:
                row.email,
            responseStatus:
                row.response_status,
            submittedAt:
                row.submitted_at,
            hasSubmitted:
                false,
            remarks:
                row.remarks || '',
            grossAmount:
                null,
            rateValidUntil:
                null,
            validityStatus:
                null,
            discountSaved:
                false,
            discountLevel:
                null,
            discountType:
                null,
            discountValue:
                null,
            discountAmount:
                null,
            netAmount:
                null,
            isLowest:
                false
        };

        if (!hasSubmitted(row)) {
            suppliers.push(base);
            continue;
        }

        const grossPaise = decryptGrossPaise(row);

        if (audit && row.work_response_id) {
            try {
                await repository.insertDecryptionAudit({
                    userId: audit.userId,
                    workResponseId: row.work_response_id,
                    ipAddress: audit.ipAddress,
                    userAgent: audit.userAgent
                });
            } catch (error) {
                console.error(
                    'Work decryption audit log failed:',
                    error.message
                );
            }
        }

        base.hasSubmitted = true;
        base.rateValidUntil = row.rate_valid_until;
        base.validityStatus =
            getValidityStatus(row.rate_valid_until, today);

        const saved =
            discountBySupplier.get(Number(row.supplier_id));

        if (saved) {

            // Saved triple is used as-is: gross/discount/net always
            // add up exactly as they were stored by the backend.
            const savedGross =
                parseStoredAmountToPaise(saved.gross_total);

            if (savedGross !== grossPaise) {
                console.error(
                    'Work discount gross differs from the quoted amount',
                    { supplierId: row.supplier_id, workEnquiryId: validWorkEnquiryId }
                );
            }

            base.grossAmount = paiseToString(savedGross);
            base.discountSaved = true;
            base.discountLevel = saved.discount_level;
            base.discountType = saved.discount_type;
            base.discountValue =
                formatDiscountValue(
                    saved.discount_value,
                    saved.discount_type
                );
            base.discountAmount =
                paiseToString(parseStoredAmountToPaise(saved.discount_amount));
            base.netAmount =
                paiseToString(parseStoredAmountToPaise(saved.net_total));

        } else {

            base.grossAmount = paiseToString(grossPaise);
            base.discountAmount = '0.00';
            base.netAmount = base.grossAmount;
        }

        suppliers.push(base);
    }

    // Lowest net payable among suppliers who submitted (ties all flagged)
    const submitted = suppliers.filter(s => s.hasSubmitted);

    if (submitted.length > 0) {

        const nets = submitted.map(
            s => parseStoredAmountToPaise(s.netAmount)
        );

        const min = nets.reduce((a, b) => (b < a ? b : a));

        submitted.forEach((s, i) => {
            s.isLowest = nets[i] === min;
        });
    }

    return {
        meetingId: resolvedMeetingId,
        today,
        workEnquiry: {
            workEnquiryId:
                workEnquiry.work_enquiry_id,
            enquiryNumber:
                workEnquiry.enquiry_number,
            division:
                workEnquiry.division,
            enquiryDate:
                workEnquiry.enquiry_date,
            // RESPONSE DEADLINE (not the rate validity date)
            responseDeadline:
                workEnquiry.valid_up_to,
            status:
                workEnquiry.status
        },
        items: items.map(i => ({
            serialNumber: i.serial_number,
            workDescription: i.work_description,
            unit: i.unit,
            quantity: i.quantity
        })),
        suppliers,
        summary: {
            totalSuppliers: suppliers.length,
            submittedSuppliers: submitted.length,
            expiredQuotations:
                submitted.filter(s => s.validityStatus === 'EXPIRED').length
        }
    };
};


// =========================================================
// APPLY DISCOUNT  (total quoted amount only, saved once)
// =========================================================

const applyWorkDiscount = async ({
    meetingId,
    workEnquiryId,
    supplierId,
    discountType,
    discountValue,
    createdBy
}) => {

    const validWorkEnquiryId =
        toPositiveId(workEnquiryId, 'work enquiry ID');

    const validSupplierId =
        toPositiveId(supplierId, 'supplier ID');

    if (!createdBy) {
        throw httpError('Authenticated user is required', 401);
    }

    // meetingId is mandatory for a discount (it is part of the key)
    const validMeetingId =
        await resolveMeetingId(
            toPositiveId(meetingId, 'meeting ID'),
            validWorkEnquiryId
        );

    const rows =
        await repository.findInvitedSuppliersWithQuotes(
            validWorkEnquiryId
        );

    const row = rows.find(
        r => Number(r.supplier_id) === validSupplierId
    );

    if (!row) {
        throw httpError(
            'This supplier is not invited to the work enquiry',
            404
        );
    }

    if (!hasSubmitted(row)) {
        throw httpError(
            'This supplier has not submitted a quotation yet'
        );
    }

    // Gross comes from the encrypted quotation, never from the client
    const calc = calculateWorkDiscount({
        grossPaise: decryptGrossPaise(row),
        discountType,
        discountValue
    });

    const alreadySaved = () => httpError(
        'Discount has already been saved for this supplier and cannot be changed',
        409
    );

    let connection;

    try {

        connection = await db.getConnection();
        await connection.beginTransaction();

        const existing = await repository.findDiscount(
            validMeetingId,
            validWorkEnquiryId,
            validSupplierId,
            connection
        );

        if (existing) {
            throw alreadySaved();
        }

        await repository.insertDiscount(connection, {
            meetingId: validMeetingId,
            workEnquiryId: validWorkEnquiryId,
            supplierId: validSupplierId,
            discountType: calc.discountType,
            discountValue: calc.discountValue,
            grossTotal: paiseToString(calc.grossPaise),
            discountAmount: paiseToString(calc.discountPaise),
            netTotal: paiseToString(calc.netPaise),
            createdBy
        });

        await connection.commit();

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        // two chairmen clicking at once: unique key decides
        if (error.code === 'ER_DUP_ENTRY') {
            throw alreadySaved();
        }

        throw error;

    } finally {

        if (connection) {
            connection.release();
        }
    }

    return {
        meetingId: validMeetingId,
        workEnquiryId: validWorkEnquiryId,
        supplierId: validSupplierId,
        discountLevel: 'TOTAL_AMOUNT_WISE',
        discountType: calc.discountType,
        discountValue: calc.discountValue,
        grossAmount: paiseToString(calc.grossPaise),
        discountAmount: paiseToString(calc.discountPaise),
        netAmount: paiseToString(calc.netPaise)
    };
};


const listMeetingWorkEnquiries = async () =>
    repository.findMeetingWorkEnquiriesForChairman();


module.exports = {
    getWorkComparative,
    applyWorkDiscount,
    listMeetingWorkEnquiries
};
