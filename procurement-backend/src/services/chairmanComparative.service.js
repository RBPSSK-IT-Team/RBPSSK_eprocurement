const Decimal = require('decimal.js');

const chairmanComparativeRepository =
    require('../repositories/chairmanComparative.repository');

const {
    decrypt
} = require('./encryption.service');


/*
 * =========================================================
 * FORMAT DECIMAL
 * =========================================================
 */

const formatDecimal = (value) => {

    if (
        value === null ||
        value === undefined
    ) {

        return null;

    }

    return new Decimal(value)
        .toFixed(3);

};


/*
 * =========================================================
 * DECRYPT DECIMAL
 * =========================================================
 */

const decryptDecimal = (
    encryptedValue,
    fieldName
) => {

    if (
        encryptedValue === null ||
        encryptedValue === undefined ||
        encryptedValue === ''
    ) {

        return null;

    }

    try {

        const value =
            new Decimal(
                decrypt(encryptedValue)
            );

        if (
            !value.isFinite() ||
            value.isNegative()
        ) {

            throw new Error();

        }

        return value;

    } catch (error) {

        throw new Error(
            `Unable to decrypt supplier ${fieldName}`
        );

    }

};


/*
 * =========================================================
 * GET COMPARATIVE
 *
 * Dashboard-friendly + PDF-ready structure
 * =========================================================
 */

const getComparative = async (
    enquiryId,
    meetingId = null
) => {

    if (!enquiryId) {

        throw new Error(
            'Enquiry ID is required'
        );

    }


    /*
     * -----------------------------------------------------
     * GET ENQUIRY
     * -----------------------------------------------------
     */

    const enquiry =
        await chairmanComparativeRepository
            .getEnquiry(enquiryId);


    if (!enquiry) {

        throw new Error(
            'Purchase enquiry not found'
        );

    }


    /*
     * -----------------------------------------------------
     * GET ITEMS
     * -----------------------------------------------------
     */

    const enquiryItems =
        await chairmanComparativeRepository
            .getItems(enquiryId);


    /*
     * -----------------------------------------------------
     * GET SUPPLIERS
     * -----------------------------------------------------
     */

    const assignedSuppliers =
        await chairmanComparativeRepository
            .getSuppliers(enquiryId);


    /*
     * -----------------------------------------------------
     * RESOLVE MEETING
     * -----------------------------------------------------
     *
     * Comparative can be opened directly with only
     * enquiryId. Automatically resolve the latest
     * committee meeting linked to this enquiry.
     *
     * If meetingId is explicitly supplied, keep using it.
     * -----------------------------------------------------
     */

    let resolvedMeetingId =
        meetingId
            ? Number(meetingId)
            : null;


    if (
        !Number.isInteger(resolvedMeetingId) ||
        resolvedMeetingId <= 0
    ) {

        resolvedMeetingId = null;

    }


    if (!resolvedMeetingId) {

        const meeting =
            await chairmanComparativeRepository
                .getMeetingByEnquiryId(
                    enquiryId
                );


        if (meeting) {

            resolvedMeetingId =
                Number(
                    meeting.meeting_id
                );

        }

    }


    /*
     * -----------------------------------------------------
     * FINAL RATES
     * -----------------------------------------------------
     */

    const finalRates =
        await chairmanComparativeRepository
            .getFinalRates(
                resolvedMeetingId,
                enquiryId
            );


    /*
     * -----------------------------------------------------
     * FINAL RATE LOOKUP
     * -----------------------------------------------------
     */

    const finalRateMap =
        new Map();


    for (
        const finalRate
        of finalRates
    ) {

        const key =
            `${finalRate.supplier_id}_${finalRate.enquiry_item_id}`;

        finalRateMap.set(
            key,
            finalRate
        );

    }


    /*
     * -----------------------------------------------------
     * SUPPLIER COMPARATIVE DATA
     * -----------------------------------------------------
     */

    const suppliers = [];


    for (
        const supplier
        of assignedSuppliers
    ) {

        /*
         * Get supplier response
         */

        const response =
            await chairmanComparativeRepository
                .getSupplierResponse(
                    supplier.enquiry_supplier_id
                );


        /*
         * Only submitted / locked responses
         */

        if (
            !response ||
            (
                response.status !== 'SUBMITTED' &&
                response.status !== 'LOCKED'
            )
        ) {

            continue;

        }


        /*
         * Get response items
         */

        const responseItems =
            await chairmanComparativeRepository
                .getSupplierResponseItems(
                    response.response_id
                );


        const responseItemMap =
            new Map();


        for (
            const responseItem
            of responseItems
        ) {

            responseItemMap.set(
                Number(
                    responseItem.enquiry_item_id
                ),
                responseItem
            );

        }


        /*
         * -------------------------------------------------
         * ITEM DATA
         * -------------------------------------------------
         */

        const items = [];


        for (
            const enquiryItem
            of enquiryItems
        ) {

            const responseItem =
                responseItemMap.get(
                    Number(
                        enquiryItem.enquiry_item_id
                    )
                );


            /*
             * No quote for this item
             */

            if (!responseItem) {

                items.push({

                    enquiryItemId:
                        enquiryItem.enquiry_item_id,

                    serialNumber:
                        enquiryItem.serial_number,

                    itemCode:
                        enquiryItem.item_code,

                    itemName:
                        enquiryItem.item_name,

                    unit:
                        enquiryItem.unit,

                    enquiryQuantity:
                        formatDecimal(
                            enquiryItem.enquiry_quantity
                        ),

                    quotedQuantity: null,

                    quotedRate: null,

                    quotedAmount: null,

                    finalRate: null,

                    finalQuantity: null,

                    finalAmount: null,

                    differenceAmount: null,

                    remarks: null

                });

                continue;

            }


            /*
             * Decrypt quantity
             */

            const quotedQuantity =
                decryptDecimal(
                    responseItem
                        .encrypted_response_quantity,
                    'quoted quantity'
                );


            /*
             * Decrypt rate
             */

            const quotedRate =
                decryptDecimal(
                    responseItem
                        .encrypted_rate,
                    'quoted rate'
                );


            /*
             * QA = QQ × QR
             */

            const quotedAmount =
                quotedQuantity
                    .mul(quotedRate);


            /*
             * Final rate lookup
             */

            const finalRateRecord =
                finalRateMap.get(
                    `${supplier.supplier_id}_${enquiryItem.enquiry_item_id}`
                );


            let finalRate = null;
            let finalQuantity = null;
            let finalAmount = null;
            let differenceAmount = null;


            if (finalRateRecord) {

                finalRate =
                    new Decimal(
                        finalRateRecord.final_rate
                    );

                finalQuantity =
                    new Decimal(
                        finalRateRecord.final_quantity
                    );

                finalAmount =
                    finalRate
                        .mul(finalQuantity);

                /*
                 * DA = QA - FA
                 */

                differenceAmount =
                    quotedAmount
                        .sub(finalAmount);

            }


            items.push({

                enquiryItemId:
                    enquiryItem.enquiry_item_id,

                serialNumber:
                    enquiryItem.serial_number,

                itemCode:
                    enquiryItem.item_code,

                itemName:
                    enquiryItem.item_name,

                unit:
                    enquiryItem.unit,

                enquiryQuantity:
                    formatDecimal(
                        enquiryItem.enquiry_quantity
                    ),

                quotedQuantity:
                    formatDecimal(
                        quotedQuantity
                    ),

                quotedRate:
                    formatDecimal(
                        quotedRate
                    ),

                quotedAmount:
                    formatDecimal(
                        quotedAmount
                    ),

                finalRate:
                    formatDecimal(
                        finalRate
                    ),

                finalQuantity:
                    formatDecimal(
                        finalQuantity
                    ),

                finalAmount:
                    formatDecimal(
                        finalAmount
                    ),

                differenceAmount:
                    formatDecimal(
                        differenceAmount
                    ),

                remarks:
                    responseItem.remarks || null

            });

        }


        /*
         * -------------------------------------------------
         * SUPPLIER TOTAL
         * -------------------------------------------------
         */

        let quotedTotal =
            new Decimal(0);

        let finalTotal =
            new Decimal(0);

        let differenceTotal =
            new Decimal(0);

        let quotedItemsCount = 0;

        let finalizedItemsCount = 0;


        for (
            const item
            of items
        ) {

            if (
                item.quotedAmount !== null
            ) {

                quotedTotal =
                    quotedTotal.add(
                        item.quotedAmount
                    );

                quotedItemsCount++;

            }


            if (
                item.finalAmount !== null
            ) {

                finalTotal =
                    finalTotal.add(
                        item.finalAmount
                    );

                finalizedItemsCount++;

            }


            if (
                item.differenceAmount !== null
            ) {

                differenceTotal =
                    differenceTotal.add(
                        item.differenceAmount
                    );

            }

        }


        // Persisted supplier discount is authoritative for the net total.
        let savedDiscount = null;
        if (resolvedMeetingId) {
            const db = require('../config/db');
            const [discountRows] = await db.query(
                `SELECT discount_level, discount_type, discount_value, gross_total, discount_amount, net_total
                   FROM chairman_supplier_discounts
                  WHERE meeting_id=? AND enquiry_id=? AND supplier_id=? LIMIT 1`,
                [resolvedMeetingId, enquiryId, supplier.supplier_id]
            );
            savedDiscount = discountRows[0] || null;
        }
        const grossFinalTotal = finalizedItemsCount === 0 ? null : formatDecimal(finalTotal);
        const netFinalTotal = savedDiscount && savedDiscount.net_total !== null
            ? formatDecimal(savedDiscount.net_total)
            : grossFinalTotal;

        // The summary difference must use the same net total that the UI/PDF displays.
        // Item-level differences remain based on each item's quoted amount minus final amount.
        const summaryDifferenceTotal = finalizedItemsCount === 0 || netFinalTotal === null
            ? null
            : quotedTotal.minus(new Decimal(netFinalTotal));

        suppliers.push({

            supplierId:
                supplier.supplier_id,

            enquirySupplierId:
                supplier.enquiry_supplier_id,

            supplierCode:
                supplier.supplier_code,

            supplierName:
                supplier.supplier_name,

            contactPerson:
                supplier.contact_person,

            phone:
                supplier.phone,

            email:
                supplier.email,

            responseStatus:
                response.status,

            submittedAt:
                response.submitted_at,

            quotedTotal:
                formatDecimal(
                    quotedTotal
                ),

            finalTotal: netFinalTotal,
            grossFinalTotal,
            discountAmount: savedDiscount?.discount_amount == null ? null : formatDecimal(savedDiscount.discount_amount),
            netTotal: netFinalTotal,
            discountLevel: savedDiscount?.discount_level || null,
            discountType: savedDiscount?.discount_type || null,
            discountValue: savedDiscount?.discount_value == null ? null : formatDecimal(savedDiscount.discount_value),

            differenceTotal:
                summaryDifferenceTotal === null
                    ? null
                    : formatDecimal(summaryDifferenceTotal),

            quotedItemsCount,

            finalizedItemsCount,

            totalItems:
                enquiryItems.length,

            items

        });

    }


    /*
     * -----------------------------------------------------
     * ITEM-WISE COMPARISON
     *
     * Dashboard:
     *
     * Item | Supplier A | Supplier B | Supplier C
     *
     * Each cell = quoted rate
     * -----------------------------------------------------
     */

    const itemComparison =
        enquiryItems.map(
            enquiryItem => {

                const supplierRates = {};


                for (
                    const supplier
                    of suppliers
                ) {

                    const item =
                        supplier.items.find(
                            value =>
                                Number(
                                    value.enquiryItemId
                                ) ===
                                Number(
                                    enquiryItem.enquiry_item_id
                                )
                        );


                    supplierRates[
                        supplier.supplierId
                    ] = {

                        rate:
                            item?.quotedRate
                            ?? null,

                        quantity:
                            item?.quotedQuantity
                            ?? null,

                        amount:
                            item?.quotedAmount
                            ?? null,

                        finalRate:
                            item?.finalRate
                            ?? null,

                        finalQuantity:
                            item?.finalQuantity
                            ?? null,

                        finalAmount:
                            item?.finalAmount
                            ?? null,

                        differenceAmount:
                            item?.differenceAmount
                            ?? null

                    };

                }


                return {

                    enquiryItemId:
                        enquiryItem.enquiry_item_id,

                    serialNumber:
                        enquiryItem.serial_number,

                    itemCode:
                        enquiryItem.item_code,

                    itemName:
                        enquiryItem.item_name,

                    unit:
                        enquiryItem.unit,

                    enquiryQuantity:
                        formatDecimal(
                            enquiryItem.enquiry_quantity
                        ),

                    suppliers:
                        supplierRates

                };

            }
        );


    /*
     * -----------------------------------------------------
     * SUMMARY
     * -----------------------------------------------------
     */

    return {

        enquiry: {

            enquiryId:
                enquiry.enquiry_id,

            enquiryNumber:
                enquiry.enquiry_number,

            division:
                enquiry.division,

            enquiryDate:
                enquiry.enquiry_date,

            validUpTo:
                enquiry.valid_up_to,

            pdfFileName:
                enquiry.pdf_file_name,

            status:
                enquiry.status

        },

        meetingId:
            resolvedMeetingId,

        summary: {

            totalItems:
                enquiryItems.length,

            submittedSuppliers:
                suppliers.length,

            totalAssignedSuppliers:
                assignedSuppliers.length

        },

        suppliers,

        itemComparison,

        finalRates

    };

};


/*
 * =========================================================
 * EXPORT
 * =========================================================
 */

module.exports = {

    getComparative

};