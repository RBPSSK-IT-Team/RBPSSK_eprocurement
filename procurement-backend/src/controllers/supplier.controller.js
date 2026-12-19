const supplierService = require('../services/supplier.service');

// ==============================
// Create Supplier
// ==============================

const createSupplier = async (req, res) => {
    try {
        const supplier =
            await supplierService.createSupplier(req.body);

        res.status(201).json({
            success: true,
            message: 'Supplier created successfully',
            data: supplier
        });

    } catch (error) {
        console.error(
            'Create supplier error:',
            error.message
        );

        res.status(400).json({
            success: false,
            message: error.message
        });
    }
};

// ==============================
// Get All Suppliers
// ==============================

const getAllSuppliers = async (req, res) => {
    try {
        const activeOnly = String(req.query?.activeOnly || '').toLowerCase() === 'true';
        const suppliers =
            await supplierService.getAllSuppliers({ activeOnly });

        res.status(200).json({
            success: true,
            data: suppliers
        });

    } catch (error) {
        console.error(
            'Get suppliers error:',
            error.message
        );

        res.status(500).json({
            success: false,
            message: 'Failed to fetch suppliers'
        });
    }
};

// ==============================
// Get Supplier By ID
// ==============================

const getSupplierById = async (req, res) => {
    try {
        const supplier =
            await supplierService.getSupplierById(
                req.params.id
            );

        res.status(200).json({
            success: true,
            data: supplier
        });

    } catch (error) {
        console.error(
            'Get supplier error:',
            error.message
        );

        const statusCode =
            error.message === 'Supplier not found'
                ? 404
                : 400;

        res.status(statusCode).json({
            success: false,
            message: error.message
        });
    }
};

// ==============================
// Update Supplier
// ==============================

const updateSupplier = async (req, res) => {
    try {
        const supplier =
            await supplierService.updateSupplier(
                req.params.id,
                req.body
            );

        res.status(200).json({
            success: true,
            message: 'Supplier updated successfully',
            data: supplier
        });

    } catch (error) {
        console.error(
            'Update supplier error:',
            error.message
        );

        const statusCode =
            error.message === 'Supplier not found'
                ? 404
                : 400;

        res.status(statusCode).json({
            success: false,
            message: error.message
        });
    }
};

module.exports = {
    createSupplier,
    getAllSuppliers,
    getSupplierById,
    updateSupplier
};