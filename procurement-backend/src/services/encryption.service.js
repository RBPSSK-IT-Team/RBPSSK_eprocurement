const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';

const parseHexKey = (hexKey, envVarName) => {
    if (!hexKey) {
        throw new Error(`${envVarName} is not configured in environment variables`);
    }

    const keyBuffer = Buffer.from(hexKey, 'hex');

    if (keyBuffer.length !== 32) {
        throw new Error(`${envVarName} must be a 64-character hexadecimal string`);
    }

    return keyBuffer;
};

const encryptWithKey = (value, hexKey, envVarName) => {
    if (value === null || value === undefined) {
        throw new Error('Value to encrypt is required');
    }

    const key = parseHexKey(hexKey, envVarName);
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

    let encrypted = cipher.update(String(value), 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag();

    return [
        iv.toString('hex'),
        authTag.toString('hex'),
        encrypted
    ].join(':');
};

const decryptWithKey = (encryptedValue, hexKey, envVarName) => {
    if (!encryptedValue || typeof encryptedValue !== 'string') {
        throw new Error('Encrypted value is required');
    }

    const key = parseHexKey(hexKey, envVarName);
    const parts = encryptedValue.split(':');

    if (parts.length !== 3) {
        throw new Error('Invalid encrypted value format');
    }

    const [ivHex, authTagHex, encryptedHex] = parts;
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const encrypted = Buffer.from(encryptedHex, 'hex');

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encrypted, undefined, 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
};

// Existing quotation encryption/decryption (ENCRYPTION_KEY)
const encrypt = (value) =>
    encryptWithKey(value, process.env.ENCRYPTION_KEY, 'ENCRYPTION_KEY');

const decrypt = (encryptedValue) =>
    decryptWithKey(encryptedValue, process.env.ENCRYPTION_KEY, 'ENCRYPTION_KEY');

// Separate Vendor PII encryption/decryption (VENDOR_DATA_ENCRYPTION_KEY)
const encryptVendorData = (value) =>
    encryptWithKey(value, process.env.VENDOR_DATA_ENCRYPTION_KEY, 'VENDOR_DATA_ENCRYPTION_KEY');

const decryptVendorData = (encryptedValue) =>
    decryptWithKey(encryptedValue, process.env.VENDOR_DATA_ENCRYPTION_KEY, 'VENDOR_DATA_ENCRYPTION_KEY');

const computePanHash = (pan) => {
    const normalized = String(pan || '').trim().toUpperCase();
    if (!normalized) {
        return null;
    }
    const hashKey = process.env.VENDOR_DATA_HASH_KEY || process.env.VENDOR_DATA_ENCRYPTION_KEY;
    if (!hashKey) {
        throw new Error('VENDOR_DATA_HASH_KEY or VENDOR_DATA_ENCRYPTION_KEY is required');
    }
    return crypto.createHmac('sha256', hashKey).update(normalized).digest('hex');
};

const computeOtpHash = (otp) => {
    const secret = process.env.OTP_HMAC_SECRET || process.env.JWT_SECRET;
    if (!secret) {
        throw new Error('OTP_HMAC_SECRET or JWT_SECRET is required');
    }
    return crypto.createHmac('sha256', secret).update(String(otp)).digest('hex');
};

module.exports = {
    encrypt,
    decrypt,
    encryptVendorData,
    decryptVendorData,
    computePanHash,
    computeOtpHash
};