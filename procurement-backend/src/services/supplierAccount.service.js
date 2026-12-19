const bcrypt = require('bcryptjs');

const supplierRepository = require('../repositories/supplier.repository');
const supplierAccountRepository =
    require('../repositories/supplierAccount.repository');

// ==============================
// Create Supplier Account
// ==============================

const createSupplierAccount = async (
    supplierId,
    accountData
) => {

    const {
        username,
        password,
        fullName,
        email
    } = accountData;

    // ==============================
    // Basic Validation
    // ==============================

    if (!username || !username.trim()) {
        throw new Error('Username is required');
    }

    if (!password || password.length < 8) {
        throw new Error(
            'Password must be at least 8 characters'
        );
    }

    // ==============================
    // Check Supplier Exists
    // ==============================

    const supplier =
        await supplierRepository.findSupplierById(
            supplierId
        );

    if (!supplier) {
        throw new Error('Supplier not found');
    }

    // ==============================
    // Check Existing Username
    // ==============================

    const existingUsername =
        await supplierAccountRepository.findUserByUsername(
            username.trim()
        );

    if (existingUsername) {
        throw new Error('Username already exists');
    }

    // ==============================
    // Check Existing Supplier Account
    // ==============================

    const existingAccount =
        await supplierAccountRepository.findUserBySupplierId(
            supplierId
        );

    if (existingAccount) {
        throw new Error(
            'Supplier login account already exists'
        );
    }

    // ==============================
    // Hash Password
    // ==============================

    const passwordHash =
        await bcrypt.hash(password, 12);

    // ==============================
    // Create User
    // ==============================

    const userId =
        await supplierAccountRepository.createSupplierUser({
            username: username.trim(),
            passwordHash,
            supplierId,
            fullName:
                fullName?.trim() || supplier.supplier_name,
            email:
                email?.trim() || supplier.email
        });

    return {
        userId,
        username: username.trim(),
        supplierId,
        role: 'SUPPLIER',
        fullName:
            fullName?.trim() || supplier.supplier_name,
        email:
            email?.trim() || supplier.email
    };
};

module.exports = {
    createSupplierAccount
};