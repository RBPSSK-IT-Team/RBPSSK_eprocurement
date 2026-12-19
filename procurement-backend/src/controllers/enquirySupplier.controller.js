const enquirySupplierService =
    require('../services/enquirySupplier.service');


// =========================================================
// GET ASSIGNED SUPPLIERS
// =========================================================

const getAssignedSuppliers = async (
    req,
    res
) => {

    try {

        const {
            enquiryId
        } = req.params;


        const suppliers =
            await enquirySupplierService
                .getAssignedSuppliers(
                    enquiryId
                );


        return res.status(200).json({

            success: true,

            message:
                'Assigned suppliers fetched successfully',

            data: suppliers

        });

    } catch (error) {

        console.error(
            'Get assigned suppliers error:',
            error.message
        );


        return res.status(400).json({

            success: false,

            message:
                error.message

        });

    }
};


// =========================================================
// ASSIGN SUPPLIERS
// =========================================================

const assignSuppliers = async (
    req,
    res
) => {

    try {

        const {
            enquiryId
        } = req.params;


        const {
            supplierIds
        } = req.body;


        const result =
            await enquirySupplierService
                .assignSuppliers({

                    enquiryId,

                    supplierIds

                });


        return res.status(201).json({

            success: true,

            message:
                'Suppliers assigned to purchase enquiry successfully',

            data: result

        });

    } catch (error) {

        console.error(
            'Assign suppliers error:',
            error.message
        );


        return res.status(400).json({

            success: false,

            message:
                error.message

        });

    }
};


// =========================================================
// REMOVE ASSIGNMENT
// =========================================================

const removeAssignment = async (
    req,
    res
) => {

    try {

        const {
            assignmentId
        } = req.params;


        const result =
            await enquirySupplierService
                .removeAssignment(
                    assignmentId
                );


        return res.status(200).json({

            success: true,

            message:
                'Supplier assignment removed successfully',

            data: result

        });

    } catch (error) {

        console.error(
            'Remove supplier assignment error:',
            error.message
        );


        return res.status(400).json({

            success: false,

            message:
                error.message

        });

    }
};


// =========================================================
// EXPORT
// =========================================================

module.exports = {

    getAssignedSuppliers,

    assignSuppliers,

    removeAssignment

};