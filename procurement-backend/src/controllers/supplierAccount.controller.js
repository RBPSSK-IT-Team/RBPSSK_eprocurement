const supplierAccountService =
    require('../services/supplierAccount.service');

// ==============================
// Create Supplier Login Account
// ==============================

const createSupplierAccount = async (req, res) => {
    try {
        const supplierId = req.params.id;

        const account =
            await supplierAccountService.createSupplierAccount(
                supplierId,
                req.body
            );

        res.status(201).json({
            success: true,
            message: 'Supplier login account created successfully',
            data: account
        });

    } catch (error) {
        console.error(
            'Create supplier account error:',
            error.message
        );

        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    createSupplierAccount
};