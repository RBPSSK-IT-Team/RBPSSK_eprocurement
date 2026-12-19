const db = require('../config/db');

const bcrypt = require('bcryptjs');

const supplierResponseRepository =
    require('../repositories/supplierResponse.repository');

const {
    encrypt,
    decrypt
} = require('./encryption.service');

const {
    assertVendorApproved
} = require('./vendorOnboarding.service');


// =========================================================
// HELPER - VALIDATE SUPPLIER ID
// =========================================================

const validateSupplierId = (supplierId) => {

    const id = Number(supplierId);

    if (
        !Number.isInteger(id) ||
        id <= 0
    ) {
        throw new Error(
            'Invalid supplier ID'
        );
    }

    return id;
};


// =========================================================
// HELPER - VERIFY SUPPLIER PASSWORD
// =========================================================

const verifySupplierPassword = async ({
    supplierId,
    password
}) => {

    if (!password || !String(password).trim()) {

        const error =
            new Error('Password is required');

        error.statusCode = 401;

        throw error;
    }

    const [rows] = await db.execute(
        `
        SELECT
            user_id,
            password_hash
        FROM users
        WHERE supplier_id = ?
          AND role = 'SUPPLIER'
          AND is_active = TRUE
        LIMIT 1
        `,
        [supplierId]
    );

    if (!rows.length) {

        const error =
            new Error('Supplier login account not found');

        error.statusCode = 403;

        throw error;
    }

    const passwordValid =
        await bcrypt.compare(
            String(password),
            rows[0].password_hash
        );

    if (!passwordValid) {

        const error =
            new Error('Invalid password');

        /*
         * 403 is intentional here.
         * The global Angular interceptor treats 401 as an expired/invalid
         * login session. A wrong supplier password must stay on this modal.
         */
        error.statusCode = 403;

        throw error;
    }

    return true;
};


// =========================================================
// HELPER - CHECK RESPONSE DEADLINE
// =========================================================

const checkResponseDeadline = async (assignment) => {

    if (!assignment) {

        const error = new Error(
            'Purchase enquiry information not found'
        );

        error.statusCode = 400;

        throw error;
    }


    if (!assignment.valid_up_to) {

        const error = new Error(
            'Purchase enquiry response deadline is not configured'
        );

        error.statusCode = 400;

        throw error;
    }


    /*
     * valid_up_to is the LAST calendar day on which
     * supplier is allowed to respond.
     *
     * Example:
     *
     * Upload Date : 18-Sep-2026
     *
     * Day 1  -> 18-Sep-2026
     * Day 2  -> 19-Sep-2026
     * ...
     * Day 20 -> 07-Oct-2026
     * Day 21 -> 08-Oct-2026  ALLOWED
     * Day 22 -> 09-Oct-2026  BLOCKED
     *
     * CURDATE() is used so database/server date
     * is authoritative.
     */

    const [rows] = await db.execute(
        `
        SELECT
            DATEDIFF(
                CURDATE(),
                ?
            ) AS days_passed
        `,
        [
            assignment.valid_up_to
        ]
    );


    const daysPassed =
        Number(
            rows[0]?.days_passed || 0
        );


    /*
     * If today is after valid_up_to,
     * response period has expired.
     */

    if (daysPassed > 0) {

        const deadline =
            String(
                assignment.valid_up_to
            ).substring(0, 10);


        const error = new Error(
            `Quotation response period has expired. ` +
            `Supplier response was allowed only until ${deadline}.`
        );

        error.statusCode = 400;

        throw error;
    }


    return true;
};


// =========================================================
// GET MY ASSIGNED ENQUIRIES
// =========================================================

const getMyEnquiries = async (
    supplierId
) => {

    const validSupplierId =
        validateSupplierId(
            supplierId
        );

    await assertVendorApproved(validSupplierId);


    const enquiries =
        await supplierResponseRepository
            .findAssignedEnquiriesBySupplierId(
                validSupplierId
            );


    return enquiries;
};


// =========================================================
// GET ENQUIRY FOR SUPPLIER
// =========================================================

const getEnquiryForSupplier = async ({
    enquiryId,
    supplierId
}) => {

    const validSupplierId =
        validateSupplierId(
            supplierId
        );

    await assertVendorApproved(validSupplierId);


    const validEnquiryId =
        Number(enquiryId);


    if (
        !Number.isInteger(validEnquiryId) ||
        validEnquiryId <= 0
    ) {

        throw new Error(
            'Invalid enquiry ID'
        );
    }


    // -----------------------------------------------------
    // VERIFY SUPPLIER ASSIGNMENT
    // -----------------------------------------------------

    const assignment =
        await supplierResponseRepository
            .findAssignedEnquiry(
                validEnquiryId,
                validSupplierId
            );


    if (!assignment) {

        const error =
            new Error(
                'This purchase enquiry is not assigned to you'
            );

        error.statusCode = 403;

        throw error;
    }


    // -----------------------------------------------------
    // GET ENQUIRY ITEMS
    // -----------------------------------------------------

    const items =
        await supplierResponseRepository
            .findEnquiryItems(
                validEnquiryId
            );


    // -----------------------------------------------------
    // GET EXISTING RESPONSE
    // -----------------------------------------------------

    const response =
        await supplierResponseRepository
            .findResponseByAssignmentId(
                assignment.enquiry_supplier_id
            );


    let responseItems = [];


    if (response) {

        const encryptedResponseItems =
            await supplierResponseRepository
                .findResponseItems(
                    response.response_id
                );


        // -------------------------------------------------
        // DECRYPT SUPPLIER'S OWN RESPONSE
        // -------------------------------------------------

        responseItems =
            encryptedResponseItems.map(
                item => {

                    let responseQuantity = null;
                    let rate = null;


                    // -----------------------------------------
                    // DECRYPT RESPONSE QUANTITY
                    // -----------------------------------------

                    if (
                        item.encrypted_response_quantity !== null &&
                        item.encrypted_response_quantity !== undefined
                    ) {

                        responseQuantity =
                            Number(
                                decrypt(
                                    item.encrypted_response_quantity
                                )
                            );
                    }


                    // -----------------------------------------
                    // DECRYPT RATE
                    // -----------------------------------------

                    if (
                        item.encrypted_rate !== null &&
                        item.encrypted_rate !== undefined
                    ) {

                        rate =
                            Number(
                                decrypt(
                                    item.encrypted_rate
                                )
                            );
                    }


                    return {

                        responseItemId:
                            item.response_item_id,

                        enquiryItemId:
                            item.enquiry_item_id,

                        response_quantity:
                            responseQuantity,

                        rate:
                            rate,

                        remarks:
                            item.remarks || ''

                    };

                }
            );
    }


    // -----------------------------------------------------
    // RETURN ENQUIRY + RESPONSE
    // -----------------------------------------------------

    return {

        enquiry:
            assignment,

        items,

        response:
            response
                ? {

                    responseId:
                        response.response_id,

                    status:
                        response.status,

                    submittedAt:
                        response.submitted_at,

                    lockedAt:
                        response.locked_at,

                    items:
                        responseItems

                }
                : null

    };
};


// =========================================================
// VALIDATE RESPONSE ITEMS
// =========================================================

const validateResponseItems = ({
    enquiryItems,
    responseItems
}) => {

    if (
        !Array.isArray(responseItems) ||
        responseItems.length === 0
    ) {

        throw new Error(
            'At least one response item is required'
        );
    }


    // -----------------------------------------------------
    // CREATE ENQUIRY ITEM LOOKUP
    // -----------------------------------------------------

    const enquiryItemMap =
        new Map(
            enquiryItems.map(
                item => [
                    Number(
                        item.enquiry_item_id
                    ),
                    item
                ]
            )
        );


    // -----------------------------------------------------
    // DUPLICATE ITEM PROTECTION
    // -----------------------------------------------------

    const itemIds =
        responseItems.map(
            item =>
                Number(
                    item.enquiryItemId
                )
        );


    if (
        new Set(itemIds).size !==
        itemIds.length
    ) {

        throw new Error(
            'Duplicate enquiry item found in response'
        );
    }


    // -----------------------------------------------------
    // VALIDATE EVERY RESPONSE ITEM
    // -----------------------------------------------------

    for (
        const responseItem
        of responseItems
    ) {

        const enquiryItemId =
            Number(
                responseItem.enquiryItemId
            );


        if (
            !Number.isInteger(
                enquiryItemId
            ) ||
            enquiryItemId <= 0
        ) {

            throw new Error(
                'Invalid enquiry item ID'
            );
        }


        const enquiryItem =
            enquiryItemMap.get(
                enquiryItemId
            );


        if (!enquiryItem) {

            throw new Error(
                'Response contains an item that does not belong to this enquiry'
            );
        }


        // -------------------------------------------------
        // RESPONSE QUANTITY
        // -------------------------------------------------

        const responseQuantity =
            Number(
                responseItem.responseQuantity
            );


        if (
            !Number.isFinite(
                responseQuantity
            ) ||
            responseQuantity <= 0
        ) {

            throw new Error(
                `Invalid response quantity for item ${enquiryItem.serial_number}`
            );
        }


        // -------------------------------------------------
        // RATE
        // -------------------------------------------------

        const rate =
            Number(
                responseItem.rate
            );


        if (
            !Number.isFinite(rate) ||
            rate < 0
        ) {

            throw new Error(
                `Invalid rate for item ${enquiryItem.serial_number}`
            );
        }


        // -------------------------------------------------
        // REMARKS
        // -------------------------------------------------

        if (
            responseItem.remarks !== undefined &&
            responseItem.remarks !== null &&
            typeof responseItem.remarks !== 'string'
        ) {

            throw new Error(
                `Invalid remarks for item ${enquiryItem.serial_number}`
            );
        }

    }


    return true;
};


// =========================================================
// SAVE SUPPLIER RESPONSE DRAFT
// =========================================================

const saveDraft = async ({
    enquiryId,
    supplierId,
    responseItems = []
}) => {

    const validSupplierId =
        validateSupplierId(
            supplierId
        );

    await assertVendorApproved(validSupplierId);


    const validEnquiryId =
        Number(enquiryId);


    if (
        !Number.isInteger(
            validEnquiryId
        ) ||
        validEnquiryId <= 0
    ) {

        throw new Error(
            'Invalid enquiry ID'
        );
    }


    let connection;


    try {

        // -------------------------------------------------
        // VERIFY ASSIGNMENT
        // -------------------------------------------------

        const assignment =
            await supplierResponseRepository
                .findAssignedEnquiry(
                    validEnquiryId,
                    validSupplierId
                );


        if (!assignment) {

            const error =
                new Error(
                    'This purchase enquiry is not assigned to you'
                );

            error.statusCode = 403;

            throw error;
        }


        // -------------------------------------------------
        // CHECK LOCKED/SUBMITTED STATUS
        // -------------------------------------------------

        if (
            assignment.response_status ===
                'SUBMITTED' ||
            assignment.response_status ===
                'LOCKED'
        ) {

            throw new Error(
                'Supplier response has already been submitted and cannot be modified'
            );
        }


        // -------------------------------------------------
        // CHECK RESPONSE DEADLINE
        // -------------------------------------------------

        await checkResponseDeadline(
            assignment
        );


        // -------------------------------------------------
        // GET ENQUIRY ITEMS
        // -------------------------------------------------

        const enquiryItems =
            await supplierResponseRepository
                .findEnquiryItems(
                    validEnquiryId
                );


        // -------------------------------------------------
        // VALIDATE RESPONSE ITEMS
        // -------------------------------------------------

        if (responseItems.length > 0) {

            validateResponseItems({
                enquiryItems,
                responseItems
            });
        }


        // -------------------------------------------------
        // DATABASE CONNECTION
        // -------------------------------------------------

        connection =
            await db.getConnection();


        await connection.beginTransaction();


        // -------------------------------------------------
        // FIND EXISTING RESPONSE
        // -------------------------------------------------

        let response =
            await supplierResponseRepository
                .findResponseByAssignmentId(
                    assignment.enquiry_supplier_id
                );


        let responseId;


        // -------------------------------------------------
        // CREATE RESPONSE IF NOT EXISTS
        // -------------------------------------------------

        if (!response) {

            responseId =
                await supplierResponseRepository
                    .createResponse(
                        connection,
                        assignment.enquiry_supplier_id
                    );

        } else {

            responseId =
                response.response_id;

            // Existing response must remain a draft while supplier edits it.
            await supplierResponseRepository
                .updateResponseStatus(
                    connection,
                    responseId,
                    'DRAFT'
                );
        }


        // -------------------------------------------------
        // SAVE EACH RESPONSE ITEM
        // -------------------------------------------------

        for (
            const item
            of responseItems
        ) {

            const encryptedQuantity =
                encrypt(
                    item.responseQuantity
                );


            const encryptedRate =
                encrypt(
                    item.rate
                );


            const existingItem =
                await supplierResponseRepository
                    .findResponseItem(
                        responseId,
                        Number(
                            item.enquiryItemId
                        )
                    );


            if (existingItem) {

                await supplierResponseRepository
                    .updateResponseItem(
                        connection,
                        existingItem.response_item_id,
                        encryptedQuantity,
                        encryptedRate,
                        item.remarks?.trim() || null
                    );

            } else {

                await supplierResponseRepository
                    .createResponseItem(
                        connection,
                        responseId,
                        Number(
                            item.enquiryItemId
                        ),
                        encryptedQuantity,
                        encryptedRate,
                        item.remarks?.trim() || null
                    );

            }

        }


        // -------------------------------------------------
        // UPDATE ASSIGNMENT STATUS TO DRAFT
        // -------------------------------------------------

        await supplierResponseRepository
            .updateAssignmentResponseStatus(
                connection,
                assignment.enquiry_supplier_id,
                'DRAFT'
            );


        // -------------------------------------------------
        // COMMIT
        // -------------------------------------------------

        await connection.commit();


        return {

            responseId,

            enquiryId:
                validEnquiryId,

            status:
                'DRAFT',

            message:
                'Supplier response draft saved successfully'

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
// SUBMIT SUPPLIER RESPONSE
// =========================================================

const submitResponse = async ({
    enquiryId,
    supplierId,
    responseItems,
    password
}) => {

    const validSupplierId =
        validateSupplierId(
            supplierId
        );

    await assertVendorApproved(validSupplierId);


    const validEnquiryId =
        Number(enquiryId);


    if (
        !Number.isInteger(
            validEnquiryId
        ) ||
        validEnquiryId <= 0
    ) {

        throw new Error(
            'Invalid enquiry ID'
        );
    }


    let connection;


    try {

        // -------------------------------------------------
        // VERIFY ASSIGNMENT
        // -------------------------------------------------

        const assignment =
            await supplierResponseRepository
                .findAssignedEnquiry(
                    validEnquiryId,
                    validSupplierId
                );


        if (!assignment) {

            const error =
                new Error(
                    'This purchase enquiry is not assigned to you'
                );

            error.statusCode = 403;

            throw error;
        }


        // -------------------------------------------------
        // CHECK ALREADY SUBMITTED
        // -------------------------------------------------

        if (
            assignment.response_status ===
                'SUBMITTED' ||
            assignment.response_status ===
                'LOCKED'
        ) {

            throw new Error(
                'Supplier response has already been submitted'
            );
        }


        // -------------------------------------------------
        // CHECK RESPONSE DEADLINE
        // -------------------------------------------------

        await checkResponseDeadline(
            assignment
        );


        // -------------------------------------------------
        // VERIFY SUPPLIER PASSWORD
        // -------------------------------------------------

        await verifySupplierPassword({
            supplierId: validSupplierId,
            password
        });


        // -------------------------------------------------
        // GET ENQUIRY ITEMS
        // -------------------------------------------------

        const enquiryItems =
            await supplierResponseRepository
                .findEnquiryItems(
                    validEnquiryId
                );


        // -------------------------------------------------
        // ALL ITEMS MUST HAVE RESPONSE
        // -------------------------------------------------

        if (
            !Array.isArray(responseItems) ||
            responseItems.length !==
                enquiryItems.length
        ) {

            throw new Error(
                'Response is required for every enquiry item before submission'
            );
        }


        // -------------------------------------------------
        // VALIDATE RESPONSE ITEMS
        // -------------------------------------------------

        validateResponseItems({
            enquiryItems,
            responseItems
        });


        // -------------------------------------------------
        // DATABASE CONNECTION
        // -------------------------------------------------

        connection =
            await db.getConnection();


        await connection.beginTransaction();


        // -------------------------------------------------
        // FIND OR CREATE RESPONSE
        // -------------------------------------------------

        let response =
            await supplierResponseRepository
                .findResponseByAssignmentId(
                    assignment.enquiry_supplier_id
                );


        let responseId;


        if (!response) {

            responseId =
                await supplierResponseRepository
                    .createResponse(
                        connection,
                        assignment.enquiry_supplier_id
                    );

        } else {

            responseId =
                response.response_id;

        }


        // -------------------------------------------------
        // SAVE RESPONSE ITEMS
        // -------------------------------------------------

        for (
            const item
            of responseItems
        ) {

            const encryptedQuantity =
                encrypt(
                    item.responseQuantity
                );


            const encryptedRate =
                encrypt(
                    item.rate
                );


            const existingItem =
                await supplierResponseRepository
                    .findResponseItem(
                        responseId,
                        Number(
                            item.enquiryItemId
                        )
                    );


            if (existingItem) {

                await supplierResponseRepository
                    .updateResponseItem(
                        connection,
                        existingItem.response_item_id,
                        encryptedQuantity,
                        encryptedRate,
                        item.remarks?.trim() || null
                    );

            } else {

                await supplierResponseRepository
                    .createResponseItem(
                        connection,
                        responseId,
                        Number(
                            item.enquiryItemId
                        ),
                        encryptedQuantity,
                        encryptedRate,
                        item.remarks?.trim() || null
                    );

            }

        }


        // -------------------------------------------------
        // UPDATE RESPONSE STATUS
        // -------------------------------------------------

        await supplierResponseRepository
            .updateResponseStatus(
                connection,
                responseId,
                'SUBMITTED'
            );


        // -------------------------------------------------
        // UPDATE ASSIGNMENT STATUS
        // -------------------------------------------------

        await supplierResponseRepository
            .updateAssignmentResponseStatus(
                connection,
                assignment.enquiry_supplier_id,
                'SUBMITTED'
            );


        // -------------------------------------------------
        // LOCK RESPONSE
        // -------------------------------------------------

        await supplierResponseRepository
            .updateResponseStatus(
                connection,
                responseId,
                'LOCKED'
            );


        // -------------------------------------------------
        // UPDATE ASSIGNMENT STATUS TO LOCKED
        // -------------------------------------------------

        await supplierResponseRepository
            .updateAssignmentResponseStatus(
                connection,
                assignment.enquiry_supplier_id,
                'LOCKED'
            );


        // -------------------------------------------------
        // COMMIT
        // -------------------------------------------------

        await connection.commit();


        return {

            responseId,

            enquiryId:
                validEnquiryId,

            status:
                'LOCKED',

            message:
                'Supplier response submitted successfully and is now locked'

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
// GET ALL SUPPLIER RESPONSES FOR ADMIN
// =========================================================

const getAllSupplierResponsesForAdmin = async () => {

    const responses =
        await supplierResponseRepository
            .findAllSupplierResponsesForAdmin();


    return responses;
};


// =========================================================
// EXPORT
// =========================================================

module.exports = {

    getMyEnquiries,

    getEnquiryForSupplier,

    saveDraft,

    submitResponse,

    getAllSupplierResponsesForAdmin,

    // reused by the Work Enquiry supplier flow (same password rules)
    verifySupplierPassword

};