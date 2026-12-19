// =========================================================
// WORK ENQUIRY - QUOTATION / DISCOUNT RULES (pure functions)
//
// No database, no framework, no third-party package here, so
// the financial rules can be unit-tested in isolation.
//
// All money is handled as integer PAISE (BigInt). No floating
// point is ever used for an amount, so there is no rounding
// drift between Backend, Comparative screen and Meeting PDF.
//
// Rounding rule (same as the Purchase discount service):
//   ROUND_HALF_UP to 2 decimal places.
// =========================================================

const MAX_INTEGER_DIGITS = 14;          // 99,999,999,999,999.99
const DECIMAL_RE = /^\d+(\.\d+)?$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;


const fail = (message) => {
    const error = new Error(message);
    error.statusCode = 400;
    throw error;
};


// ---------------------------------------------------------
// "1250.5" -> 125050n   (scale = 2)    "12.125" -> 12125n (scale 3)
// Rejects: empty, negative, exponent, > scale decimals.
// ---------------------------------------------------------
const parseScaled = (value, scale, label) => {

    if (value === null || value === undefined) {
        fail(`${label} is required`);
    }

    if (typeof value !== 'number' && typeof value !== 'string') {
        fail(`${label} must be a number`);
    }

    const text = String(value).trim();

    if (!text) {
        fail(`${label} is required`);
    }

    if (!DECIMAL_RE.test(text)) {
        fail(`${label} must be a valid non-negative number`);
    }

    const [intPart, fracPart = ''] = text.split('.');

    if (intPart.replace(/^0+(?=\d)/, '').length > MAX_INTEGER_DIGITS) {
        fail(`${label} is too large`);
    }

    if (fracPart.length > scale) {
        fail(
            `${label} can have at most ${scale} decimal place${scale === 1 ? '' : 's'}`
        );
    }

    return BigInt(intPart + fracPart.padEnd(scale, '0'));
};


// Supplier total amount: > 0, max 2 decimals. Returns BigInt paise.
const parseQuotedAmountToPaise = (value) => {

    const paise = parseScaled(value, 2, 'Total amount');

    if (paise <= 0n) {
        fail('Total amount must be greater than zero');
    }

    return paise;
};


// Stored/decrypted amount -> paise (never throws for 3dp legacy:
// anything beyond 2dp is rounded HALF_UP).
const parseStoredAmountToPaise = (value) => {

    const milli = parseScaled(value, 3, 'Stored amount');

    return roundDiv(milli, 10n);
};


const paiseToString = (paise) => {

    const negative = paise < 0n;
    const abs = negative ? -paise : paise;
    const whole = abs / 100n;
    const frac = String(abs % 100n).padStart(2, '0');

    return `${negative ? '-' : ''}${whole}.${frac}`;
};


// Integer division rounding HALF_UP (non-negative operands).
const roundDiv = (numerator, denominator) => {

    const q = numerator / denominator;
    const r = numerator % denominator;

    return (r * 2n >= denominator) ? q + 1n : q;
};


// ---------------------------------------------------------
// RATE VALIDITY DATE  ("This Quoted Rate Is Valid Until")
// Must be a real calendar date and NOT earlier than today
// (the submission date). Returns the normalized YYYY-MM-DD.
// ---------------------------------------------------------
const validateRateValidUntil = (value, today) => {

    if (value === null || value === undefined || String(value).trim() === '') {
        fail('Rate validity date is required');
    }

    const text = String(value).trim().slice(0, 10);
    const match = DATE_RE.exec(text);

    if (!match) {
        fail('Rate validity date must be in YYYY-MM-DD format');
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    const probe = new Date(Date.UTC(year, month - 1, day));

    if (
        probe.getUTCFullYear() !== year ||
        probe.getUTCMonth() !== month - 1 ||
        probe.getUTCDate() !== day
    ) {
        fail('Rate validity date is not a valid calendar date');
    }

    if (text < today) {
        fail(
            'Rate validity date cannot be earlier than the submission date'
        );
    }

    return text;
};


// VALID through the validity date itself, EXPIRED the day after.
const getValidityStatus = (rateValidUntil, today) => {

    if (!rateValidUntil) {
        return null;
    }

    const text = String(rateValidUntil).slice(0, 10);

    return text < today ? 'EXPIRED' : 'VALID';
};


// ---------------------------------------------------------
// WORK DISCOUNT  (applies ONLY to the total quoted amount)
//   FIXED       : value in rupees, max 2 decimals
//   PERCENTAGE  : value 0..100,    max 3 decimals
// Returns exact paise: gross, discount, net.
// ---------------------------------------------------------
const calculateWorkDiscount = ({
    grossPaise,
    discountType,
    discountValue
}) => {

    if (typeof grossPaise !== 'bigint' || grossPaise <= 0n) {
        fail('Gross amount must be greater than zero');
    }

    const type = String(discountType || '').toUpperCase();

    let discountPaise;
    let storedValue;

    if (type === 'FIXED') {

        const valuePaise = parseScaled(discountValue, 2, 'Discount value');

        discountPaise = valuePaise;
        storedValue = paiseToString(valuePaise);

    } else if (type === 'PERCENTAGE') {

        const milli = parseScaled(discountValue, 3, 'Discount value');

        if (milli > 100000n) {
            fail('Percentage discount cannot exceed 100');
        }

        // gross * pct / 100  ==  grossPaise * milli / 100000
        discountPaise = roundDiv(grossPaise * milli, 100000n);

        const whole = milli / 1000n;
        const frac = String(milli % 1000n).padStart(3, '0');
        storedValue = `${whole}.${frac}`;

    } else {
        fail('Discount type must be FIXED or PERCENTAGE');
    }

    if (discountPaise > grossPaise) {
        fail('Discount cannot exceed the gross amount');
    }

    return {
        discountType: type,
        discountValue: storedValue,
        grossPaise,
        discountPaise,
        netPaise: grossPaise - discountPaise
    };
};


module.exports = {
    parseQuotedAmountToPaise,
    parseStoredAmountToPaise,
    paiseToString,
    validateRateValidUntil,
    getValidityStatus,
    calculateWorkDiscount
};
