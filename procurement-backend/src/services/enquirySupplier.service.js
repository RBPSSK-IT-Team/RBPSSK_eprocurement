const db = require('../config/db');

const enquirySupplierRepository =
    require('../repositories/enquirySupplier.repository');


// =========================================================
// GET ASSIGNED SUPPLIERS
// =========================================================

const getAssignedSuppliers = async (
    enquiryId
) => {

    if (!enquiryId) {
        throw new Error(
            'Enquiry ID is required'
        );
    }


    const suppliers =
        await enquirySupplierRepository
            .findByEnquiryId(enquiryId);


    return suppliers;
};


// =========================================================
// ASSIGN SUPPLIERS TO ENQUIRY
// =========================================================

const assignSuppliers = async ({
    enquiryId,
    supplierIds
}) => {

    let connection;

    try {

        // -------------------------------------------------
        // VALIDATE ENQUIRY ID
        // -------------------------------------------------

        if (!enquiryId) {
            throw new Error(
                'Enquiry ID is required'
            );
        }


        // -------------------------------------------------
        // VALIDATE SUPPLIER IDS
        // -------------------------------------------------

        if (
            !Array.isArray(supplierIds) ||
            supplierIds.length === 0
        ) {
            throw new Error(
                'At least one supplier must be selected'
            );
        }


        // -------------------------------------------------
        // REMOVE DUPLICATES
        // -------------------------------------------------

        const uniqueSupplierIds =
            [
                ...new Set(
                    supplierIds.map(Number)
                )
            ];


        // -------------------------------------------------
        // VALIDATE SUPPLIER IDS
        // -------------------------------------------------

        if (
            uniqueSupplierIds.some(
                id =>
                    !Number.isInteger(id) ||
                    id <= 0
            )
        ) {
            throw new Error(
                'Invalid supplier ID'
            );
        }


        // -------------------------------------------------
        // GET DATABASE CONNECTION
        // -------------------------------------------------

        connection =
            await db.getConnection();


        await connection.beginTransaction();


        // -------------------------------------------------
        // CHECK ENQUIRY
        // -------------------------------------------------

        const [
            enquiryRows
        ] = await connection.execute(
            `
            SELECT
                enquiry_id,
                enquiry_number,
                status

            FROM purchase_enquiries

            WHERE enquiry_id = ?

            LIMIT 1
            `,
            [enquiryId]
        );


        if (
            enquiryRows.length === 0
        ) {
            throw new Error(
                'Purchase enquiry not found'
            );
        }


        const enquiry =
            enquiryRows[0];


        // -------------------------------------------------
        // CHECK ENQUIRY STATUS
        // -------------------------------------------------

        const allowedStatuses = [
            'READY_TO_SHARE',
            'SHARED',
            'RESPONSE_IN_PROGRESS'
        ];


        if (
            !allowedStatuses.includes(
                enquiry.status
            )
        ) {

            throw new Error(
                `Enquiry cannot be shared in ${enquiry.status} status`
            );

        }


        // -------------------------------------------------
        // CHECK SUPPLIERS EXIST AND ACTIVE
        // -------------------------------------------------

        const placeholders =
            uniqueSupplierIds
                .map(() => '?')
                .join(',');


        const [
            supplierRows
        ] = await connection.execute(
            `
            SELECT
                supplier_id,
                supplier_code,
                supplier_name,
                is_active

            FROM suppliers

            WHERE supplier_id IN (${placeholders})

            AND is_active = TRUE
            `,
            uniqueSupplierIds
        );


        if (
            supplierRows.length !==
            uniqueSupplierIds.length
        ) {

            throw new Error(
                'One or more selected suppliers are invalid or inactive'
            );

        }


        // -------------------------------------------------
        // ASSIGN SUPPLIERS
        // -------------------------------------------------

        const newlyAssigned = [];

        const alreadyAssigned = [];


        for (
            const supplierId
            of uniqueSupplierIds
        ) {

            const existing =
                await enquirySupplierRepository
                    .findAssignment(
                        enquiryId,
                        supplierId
                    );


            if (existing) {

                alreadyAssigned.push(
                    supplierId
                );

                continue;
            }


            const assignmentId =
                await enquirySupplierRepository
                    .createAssignment(
                        connection,
                        enquiryId,
                        supplierId
                    );


            newlyAssigned.push({
                assignmentId,
                supplierId
            });

        }


        // -------------------------------------------------
        // AT LEAST ONE SUPPLIER MUST BE ASSIGNED
        // -------------------------------------------------

        if (
            newlyAssigned.length === 0
        ) {

            throw new Error(
                'All selected suppliers are already assigned to this enquiry'
            );

        }


        // -------------------------------------------------
        // UPDATE ENQUIRY STATUS
        // -------------------------------------------------

        await enquirySupplierRepository
            .updateEnquiryStatus(
                connection,
                enquiryId,
                'SHARED'
            );


        // -------------------------------------------------
        // COMMIT
        // -------------------------------------------------

        await connection.commit();


        // -------------------------------------------------
        // RETURN RESULT
        // -------------------------------------------------

        return {

            enquiryId,

            enquiryNumber:
                enquiry.enquiry_number,

            status:
                'SHARED',

            assignedCount:
                newlyAssigned.length,

            newlyAssigned,

            alreadyAssigned

        };

    } catch (error) {

        // -------------------------------------------------
        // ROLLBACK
        // -------------------------------------------------

        if (connection) {
            await connection.rollback();
        }

        throw error;

    } finally {

        // -------------------------------------------------
        // RELEASE CONNECTION
        // -------------------------------------------------

        if (connection) {
            connection.release();
        }

    }
};


// =========================================================
// REMOVE ASSIGNMENT
// =========================================================

const removeAssignment = async (
    assignmentId
) => {

    if (!assignmentId) {
        throw new Error(
            'Assignment ID is required'
        );
    }


    const affectedRows =
        await enquirySupplierRepository
            .deleteAssignment(
                assignmentId
            );


    if (affectedRows === 0) {
        throw new Error(
            'Supplier assignment not found'
        );
    }


    return {
        assignmentId,
        removed: true
    };
};


// =========================================================
// EXPORT
// =========================================================

module.exports = {

    getAssignedSuppliers,

    assignSuppliers,

    removeAssignment

};