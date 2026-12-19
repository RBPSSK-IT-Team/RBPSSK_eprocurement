const chairmanEnquiryRepository =
    require('../repositories/chairmanEnquiry.repository');

const { decrypt } =
    require('./encryption.service');

const Decimal =
    require('decimal.js');


/**
 * Get all enquiries for Chairman.
 */
const getAllChairmanEnquiries = async () => {

    const enquiries =
        await chairmanEnquiryRepository
            .findAllChairmanEnquiries();

    return enquiries;
};


/**
 * Get enquiry details for Chairman.
 *
 * Includes:
 * - enquiry information
 * - enquiry items
 */
const getChairmanEnquiryDetails = async (enquiryId) => {

    const enquiry =
        await chairmanEnquiryRepository
            .findChairmanEnquiryById(enquiryId);

    if (!enquiry) {
        throw new Error('Enquiry not found');
    }

    const items =
        await chairmanEnquiryRepository
            .findEnquiryItems(enquiryId);

    return {
        ...enquiry,
        items
    };
};


/**
 * Get suppliers assigned to an enquiry.
 */
const getEnquirySuppliers = async (enquiryId) => {

    const enquiry =
        await chairmanEnquiryRepository
            .findChairmanEnquiryById(enquiryId);

    if (!enquiry) {
        throw new Error('Enquiry not found');
    }

    const suppliers =
        await chairmanEnquiryRepository
            .findEnquirySuppliers(enquiryId);

    return suppliers;
};


/**
 * Build common enquiry + supplier information.
 */
const buildEnquirySupplierData = (
    enquiry,
    supplierAssignment
) => {

    return {

        enquiry: {

            enquiry_id:
                enquiry.enquiry_id,

            enquiry_number:
                enquiry.enquiry_number,

            division:
                enquiry.division,

            enquiry_date:
                enquiry.enquiry_date,

            valid_up_to:
                enquiry.valid_up_to,

            pdf_file_name:
                enquiry.pdf_file_name,

            status:
                enquiry.status

        },


        supplier: {

            enquiry_supplier_id:
                supplierAssignment
                    .enquiry_supplier_id,

            supplier_id:
                supplierAssignment
                    .supplier_id,

            supplier_code:
                supplierAssignment
                    .supplier_code,

            supplier_name:
                supplierAssignment
                    .supplier_name,

            contact_person:
                supplierAssignment
                    .contact_person,

            phone:
                supplierAssignment
                    .phone,

            email:
                supplierAssignment
                    .email,

            gst_number:
                supplierAssignment
                    .gst_number

        }

    };

};


/**
 * Get one supplier's response for Chairman.
 *
 * IMPORTANT:
 *
 * This method DOES NOT decrypt
 * supplier quantity or supplier rate.
 *
 * The encrypted values remain protected
 * on the server.
 *
 * The frontend receives only encrypted/locked
 * state.
 *
 * Chairman must explicitly click "Decrypt"
 * to call the decrypt endpoint.
 */
const getSupplierResponseForChairman = async (
    enquiryId,
    enquirySupplierId
) => {

    // -----------------------------------------
    // 1. Check enquiry
    // -----------------------------------------

    const enquiry =
        await chairmanEnquiryRepository
            .findChairmanEnquiryById(enquiryId);

    if (!enquiry) {

        throw new Error(
            'Enquiry not found'
        );

    }


    // -----------------------------------------
    // 2. Check supplier assignment
    // -----------------------------------------

    const supplierAssignment =
        await chairmanEnquiryRepository
            .findEnquirySupplier(
                enquiryId,
                enquirySupplierId
            );

    if (!supplierAssignment) {

        throw new Error(
            'Supplier is not assigned to this enquiry'
        );

    }


    // -----------------------------------------
    // 3. Get supplier response
    // -----------------------------------------

    const response =
        await chairmanEnquiryRepository
            .findSupplierResponse(
                enquirySupplierId
            );


    /**
     * Supplier has not submitted response.
     */
    if (!response) {

        return {

            enquiry: {

                enquiry_id:
                    enquiry.enquiry_id,

                enquiry_number:
                    enquiry.enquiry_number,

                division:
                    enquiry.division

            },

            supplier: {

                enquiry_supplier_id:
                    supplierAssignment
                        .enquiry_supplier_id,

                supplier_id:
                    supplierAssignment
                        .supplier_id,

                supplier_code:
                    supplierAssignment
                        .supplier_code,

                supplier_name:
                    supplierAssignment
                        .supplier_name

            },

            response: null,

            items: [],

            summary: {

                total_items: 0,

                total_quoted_amount: null

            }

        };

    }


    // -----------------------------------------
    // 4. Get encrypted response items
    // -----------------------------------------

    const responseItems =
        await chairmanEnquiryRepository
            .findSupplierResponseItems(
                response.response_id
            );


    // -----------------------------------------
    // 5. Get enquiry items
    // -----------------------------------------

    const enquiryItems =
        await chairmanEnquiryRepository
            .findEnquiryItems(enquiryId);


    // -----------------------------------------
    // 6. Create item lookup
    // -----------------------------------------

    const enquiryItemMap =
        new Map();

    enquiryItems.forEach(item => {

        enquiryItemMap.set(
            Number(item.enquiry_item_id),
            item
        );

    });


    // -----------------------------------------
    // 7. Build LOCKED items
    // -----------------------------------------
    //
    // DO NOT decrypt here.
    //
    // The encrypted database values are not
    // returned to the frontend.
    //
    // Instead frontend receives an encrypted
    // state and shows a lock.
    //
    // Actual quantity/rate will be returned
    // only from decryptSupplierResponseForChairman().
    // -----------------------------------------

    const items =
        responseItems.map(item => {

            const enquiryItem =
                enquiryItemMap.get(
                    Number(item.enquiry_item_id)
                );


            return {

                response_item_id:
                    item.response_item_id,

                enquiry_item_id:
                    item.enquiry_item_id,

                serial_number:
                    enquiryItem
                        ? enquiryItem.serial_number
                        : null,

                item_code:
                    enquiryItem
                        ? enquiryItem.item_code
                        : null,

                item_name:
                    enquiryItem
                        ? enquiryItem.item_name
                        : null,

                unit:
                    enquiryItem
                        ? enquiryItem.unit
                        : null,

                enquiry_quantity:
                    enquiryItem
                        ? String(
                            enquiryItem.enquiry_quantity
                        )
                        : null,


                // ---------------------------------
                // Supplier Quoted Quantity
                // ---------------------------------
                //
                // Locked until Chairman clicks
                // Decrypt.
                // ---------------------------------

                quoted_quantity: null,

                quoted_quantity_encrypted: true,


                // ---------------------------------
                // Supplier Quoted Rate
                // ---------------------------------
                //
                // Locked until Chairman clicks
                // Decrypt.
                // ---------------------------------

                quoted_rate: null,

                quoted_rate_encrypted: true,


                // ---------------------------------
                // Quoted Amount
                // ---------------------------------
                //
                // Cannot be calculated until
                // quantity + rate are decrypted.
                // ---------------------------------

                quoted_amount: null,

                response_encrypted: true,

                created_at:
                    item.created_at,

                updated_at:
                    item.updated_at

            };

        });


    // -----------------------------------------
    // 8. Return locked response
    // -----------------------------------------

    const commonData =
        buildEnquirySupplierData(
            enquiry,
            supplierAssignment
        );


    return {

        ...commonData,


        response: {

            response_id:
                response.response_id,

            status:
                response.status,

            submitted_at:
                response.submitted_at,

            locked_at:
                response.locked_at

        },


        items,


        summary: {

            total_items:
                items.length,

            total_quoted_amount:
                null,

            encrypted:
                true

        }

    };

};


/**
 * Decrypt supplier response for Chairman.
 *
 * IMPORTANT:
 *
 * This method is called ONLY when Chairman
 * clicks the "Decrypt" button.
 *
 * Existing encryption.service.js is reused.
 *
 * The encryption key never goes to frontend.
 *
 * Flow:
 *
 * encrypted DB value
 *        ↓
 * decrypt()
 *        ↓
 * Decimal validation
 *        ↓
 * QQ + QR
 *        ↓
 * QA = QQ × QR
 */
const decryptSupplierResponseForChairman = async (
    enquiryId,
    enquirySupplierId
) => {

    // -----------------------------------------
    // 1. Check enquiry
    // -----------------------------------------

    const enquiry =
        await chairmanEnquiryRepository
            .findChairmanEnquiryById(enquiryId);

    if (!enquiry) {

        throw new Error(
            'Enquiry not found'
        );

    }


    // -----------------------------------------
    // 2. Check supplier assignment
    // -----------------------------------------

    const supplierAssignment =
        await chairmanEnquiryRepository
            .findEnquirySupplier(
                enquiryId,
                enquirySupplierId
            );

    if (!supplierAssignment) {

        throw new Error(
            'Supplier is not assigned to this enquiry'
        );

    }


    // -----------------------------------------
    // 3. Get supplier response
    // -----------------------------------------

    const response =
        await chairmanEnquiryRepository
            .findSupplierResponse(
                enquirySupplierId
            );


    if (!response) {

        throw new Error(
            'Supplier response not found'
        );

    }


    // -----------------------------------------
    // 4. Get encrypted response items
    // -----------------------------------------

    const responseItems =
        await chairmanEnquiryRepository
            .findSupplierResponseItems(
                response.response_id
            );


    // -----------------------------------------
    // 5. Get enquiry items
    // -----------------------------------------

    const enquiryItems =
        await chairmanEnquiryRepository
            .findEnquiryItems(enquiryId);


    // -----------------------------------------
    // 6. Create item lookup
    // -----------------------------------------

    const enquiryItemMap =
        new Map();

    enquiryItems.forEach(item => {

        enquiryItemMap.set(
            Number(item.enquiry_item_id),
            item
        );

    });


    // -----------------------------------------
    // 7. Decrypt + calculate QA
    // -----------------------------------------

    const items =
        responseItems.map(item => {

            const enquiryItem =
                enquiryItemMap.get(
                    Number(item.enquiry_item_id)
                );


            let responseQuantity;

            let rate;


            // -------------------------------------
            // Decrypt Quantity
            // -------------------------------------

            try {

                responseQuantity =
                    decrypt(
                        item.encrypted_response_quantity
                    );

            } catch (error) {

                console.error(
                    'Quantity decryption failed:',
                    error.message
                );

                throw new Error(
                    `Unable to decrypt quantity for enquiry item ${item.enquiry_item_id}`
                );

            }


            // -------------------------------------
            // Decrypt Rate
            // -------------------------------------

            try {

                rate =
                    decrypt(
                        item.encrypted_rate
                    );

            } catch (error) {

                console.error(
                    'Rate decryption failed:',
                    error.message
                );

                throw new Error(
                    `Unable to decrypt rate for enquiry item ${item.enquiry_item_id}`
                );

            }


            // -------------------------------------
            // Validate Quantity using Decimal.js
            // -------------------------------------

            let quotedQuantity;

            try {

                quotedQuantity =
                    new Decimal(
                        responseQuantity
                    );

            } catch (error) {

                throw new Error(
                    `Invalid quoted quantity for enquiry item ${item.enquiry_item_id}`
                );

            }


            // -------------------------------------
            // Validate Rate using Decimal.js
            // -------------------------------------

            let quotedRate;

            try {

                quotedRate =
                    new Decimal(
                        rate
                    );

            } catch (error) {

                throw new Error(
                    `Invalid quoted rate for enquiry item ${item.enquiry_item_id}`
                );

            }


            // -------------------------------------
            // QA = QQ × QR
            // -------------------------------------

            const quotedAmount =
                quotedQuantity.mul(
                    quotedRate
                );


            // -------------------------------------
            // Return decrypted item
            // -------------------------------------

            return {

                response_item_id:
                    item.response_item_id,

                enquiry_item_id:
                    item.enquiry_item_id,

                serial_number:
                    enquiryItem
                        ? enquiryItem.serial_number
                        : null,

                item_code:
                    enquiryItem
                        ? enquiryItem.item_code
                        : null,

                item_name:
                    enquiryItem
                        ? enquiryItem.item_name
                        : null,

                unit:
                    enquiryItem
                        ? enquiryItem.unit
                        : null,

                enquiry_quantity:
                    enquiryItem
                        ? String(
                            enquiryItem.enquiry_quantity
                        )
                        : null,


                // ---------------------------------
                // Supplier Quoted Quantity (QQ)
                // ---------------------------------

                quoted_quantity:
                    quotedQuantity.toFixed(),


                // ---------------------------------
                // Supplier Quoted Rate (QR)
                // ---------------------------------

                quoted_rate:
                    quotedRate.toFixed(2),


                // ---------------------------------
                // Quoted Amount (QA)
                //
                // QA = QQ × QR
                // ---------------------------------

                quoted_amount:
                    quotedAmount.toFixed(2),


                // ---------------------------------
                // Decryption state
                // ---------------------------------

                quoted_quantity_encrypted:
                    false,

                quoted_rate_encrypted:
                    false,

                response_encrypted:
                    false,


                created_at:
                    item.created_at,

                updated_at:
                    item.updated_at

            };

        });


    // -----------------------------------------
    // 8. Calculate Total QA
    // -----------------------------------------

    const totalQuotedAmount =
        items.reduce(

            (total, item) => {

                return total.plus(
                    new Decimal(
                        item.quoted_amount || '0'
                    )
                );

            },

            new Decimal(0)

        );


    // -----------------------------------------
    // 9. Build common enquiry + supplier data
    // -----------------------------------------

    const commonData =
        buildEnquirySupplierData(
            enquiry,
            supplierAssignment
        );


    // -----------------------------------------
    // 10. Final decrypted response
    // -----------------------------------------

    return {

        ...commonData,


        response: {

            response_id:
                response.response_id,

            status:
                response.status,

            submitted_at:
                response.submitted_at,

            locked_at:
                response.locked_at

        },


        items,


        summary: {

            total_items:
                items.length,

            total_quoted_amount:
                totalQuotedAmount.toFixed(2),

            encrypted:
                false

        }

    };

};


module.exports = {

    getAllChairmanEnquiries,

    getChairmanEnquiryDetails,

    getEnquirySuppliers,

    getSupplierResponseForChairman,

    decryptSupplierResponseForChairman

};