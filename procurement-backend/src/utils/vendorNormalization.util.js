const normalizeEmail = (val) => {
    if (val === undefined || val === null) {
        return null;
    }
    const cleaned = String(val).trim().toLowerCase();
    return cleaned === '' ? null : cleaned;
};

const isValidEmail = (val) => {
    const normalized = normalizeEmail(val);
    return Boolean(normalized && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized));
};

const normalizeMobile = (val) => {
    if (val === undefined || val === null) {
        return null;
    }
    const digits = String(val).replace(/\D/g, '');
    if (!digits) {
        return null;
    }
    if (digits.length === 12 && digits.startsWith('91')) {
        return digits.slice(2);
    }
    if (digits.length === 11 && digits.startsWith('0')) {
        return digits.slice(1);
    }
    return digits;
};

const isValidMobile = (val) => {
    const normalized = normalizeMobile(val);
    return Boolean(normalized && /^[6-9]\d{9}$/.test(normalized));
};

const normalizeGst = (val) => {
    if (val === undefined || val === null) {
        return null;
    }
    const cleaned = String(val).trim().toUpperCase();
    return cleaned === '' ? null : cleaned;
};

const normalizePan = (val) => {
    if (val === undefined || val === null) {
        return null;
    }
    const cleaned = String(val).trim().toUpperCase();
    return cleaned === '' ? null : cleaned;
};

const cleanStr = (val) => {
    if (val === undefined || val === null) {
        return null;
    }
    const trimmed = String(val).trim();
    return trimmed === '' ? null : trimmed;
};

module.exports = {
    normalizeEmail,
    isValidEmail,
    normalizeMobile,
    isValidMobile,
    normalizeGst,
    normalizePan,
    cleanStr
};
