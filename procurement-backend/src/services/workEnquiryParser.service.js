// ======================================================
// Work Enquiry (WE) PDF Parser
//
// Sample : WE-101-2026-06-1012
//
// Layout of each work line in the extracted text:
//
//   1 As below... 2.00 NOS 2.000 11000.00      <- row
//   Servicing, overhauling and testing of ...  <- description
//   P/N - 135N9851 S/N - 052404H122 ( ... )    <- description
//   Work Specification                         <- end marker
//
//   * Resp Qty is optional (row 4 has none)
//   * "Work Specification" may carry text on the same
//     line (row 9)
//   * A row can be the last line of a page and its
//     description starts on the next page (row 8)
//
// Resp Qty and Rate printed in the PDF are NOT imported.
// Quantity / rate come from the supplier response.
// ======================================================


const normalizeText = (text) => {

    return String(text || '')
        .replace(/\r/g, '')
        .replace(/\u00A0/g, ' ')
        .replace(/[ \t]+/g, ' ')    // TAB / many spaces -> one space
        .trim();
};


// ======================================================
// Header fields
// ======================================================

const ENQUIRY_NUMBER_REGEX =
    /\bWE-\d+-\d{4}-\d{2}-\d+\b/;


const extractEnquiryNumber = (text) => {

    // Preferred: "Enquiry ID : WE-..."
    const labelled = text.match(
        /Enquiry\s+ID\s*:\s*(WE-[A-Z0-9-]+)/i
    );

    if (labelled) {
        return labelled[1].trim();
    }

    // The label and value can be separated in the
    // extracted text, so fall back to the number itself.
    const bare = text.match(ENQUIRY_NUMBER_REGEX);

    return bare ? bare[0] : null;
};


const extractDivision = (text) => {

    const match = text.match(
        /Division\s*:\s*(.+)/i
    );

    return match
        ? match[1].trim()
        : null;
};


const toSlashDate = (value) => {

    // 10-06-2026 -> 10/06/2026
    return value
        ? value.replace(/-/g, '/')
        : null;
};


const extractEnquiryDate = (text) => {

    // "Enquiry Date : 10-06-2026"
    const labelled = text.match(
        /Enquiry\s+Date\s*:\s*(\d{2}[-/]\d{2}[-/]\d{4})/i
    );

    if (labelled) {
        return toSlashDate(labelled[1]);
    }

    // Standalone line "10-06-2026"
    const bare = text.match(
        /^(\d{2}-\d{2}-\d{4})$/m
    );

    return bare
        ? toSlashDate(bare[1])
        : null;
};


const extractValidUpTo = (text) => {

    const match = text.match(
        /Valid\s+Up\s+To\s*:\s*(\d{2}[-/]\d{2}[-/]\d{4})/i
    );

    return match
        ? toSlashDate(match[1])
        : null;
};


// ======================================================
// Work lines
//
// The SAME PDF gives a different text order depending on
// the extractor, so the parser does not depend on line
// layout. A work row is recognised by its marker
// "As below..." plus the numbers next to it:
//
//   A) content-stream order (pdf-parse / pdf.js)
//        11000.00 2.000 2.00 NOS 1 As below...
//        = Rate, [Resp Qty], Enquiry Qty, Unit, S/N, marker
//
//   B) visual order (pdfplumber / pdftotext -layout)
//        1 As below... 2.00 NOS 2.000 11000.00
//        = S/N, marker, Enquiry Qty, Unit, [Resp Qty], Rate
//
//   * Resp Qty is optional (row 4 has none)
//   * pieces can be separated by space, TAB, new line or
//     nothing at all (decimals are fixed: qty 2, resp 3,
//     rate 2 digits, so the split is unambiguous)
//   * the work description FOLLOWS its row, up to the next
//     row (it may continue after a page break)
//   * Resp Qty / Rate printed in the PDF are NOT imported
// ======================================================

const MARKER = 'As\\s*below\\.{2,3}';

// A) Rate [Resp] EnqQty Unit S/N marker
const ROW_REVERSED_REGEX = new RegExp(
    '(?<![\\d.])(\\d+\\.\\d{2})\\s*' +          // rate
    '(?:(\\d+\\.\\d{3})\\s*)?' +                 // resp qty (optional)
    '(\\d+\\.\\d{2})\\s*' +                      // enquiry qty
    '([A-Za-z]{1,10})\\s*' +                     // unit
    '(\\d{1,3})\\s*' +                           // S/N
    MARKER,
    'g'
);

// B) S/N marker EnqQty Unit [Resp] Rate
const ROW_FORWARD_REGEX = new RegExp(
    '(?<![\\d.])(\\d{1,3})\\s*' +                // S/N
    MARKER + '\\s*' +
    '(\\d+\\.\\d{2})\\s*' +                      // enquiry qty
    '([A-Za-z]{1,10})\\s*' +                     // unit
    '(?:(\\d+\\.\\d{3})\\s*)?' +                 // resp qty (optional)
    '(\\d+\\.\\d{2})',                           // rate
    'g'
);


const findRows = (text) => {

    const rows = [];

    // A) pdf.js / pdf-parse order
    for (const m of text.matchAll(ROW_REVERSED_REGEX)) {
        rows.push({
            serialNumber: parseInt(m[5], 10),
            enquiryQuantity: parseFloat(m[3]),
            unit: m[4].toUpperCase(),
            start: m.index,
            end: m.index + m[0].length
        });
    }

    if (rows.length > 0) {
        return rows;
    }

    // B) visual order
    for (const m of text.matchAll(ROW_FORWARD_REGEX)) {
        rows.push({
            serialNumber: parseInt(m[1], 10),
            enquiryQuantity: parseFloat(m[2]),
            unit: m[3].toUpperCase(),
            start: m.index,
            end: m.index + m[0].length
        });
    }

    return rows;
};


// Page header / footer / table-header lines that can fall
// between a row and its description (page breaks)
const isNoiseLine = (line) => {

    return (
        /^RAJARAMBAPU\b/i.test(line) ||
        /^RAJARAMNAGAR\.?$/i.test(line) ||
        /^Post\.?:/i.test(line) ||
        /^Gram\s*:/i.test(line) ||
        /^WORK ENQUIRY$/i.test(line) ||
        /Resp\s*Qty/i.test(line) ||
        /^Enquiry\s*Qty\b/i.test(line) ||
        /^Work\s*Name\b/i.test(line) ||
        /^(S\/N|Unit|Rate|Work Specification)$/i.test(line) ||
        /^\d{2}-\d{2}-\d{4}$/.test(line)
    );
};


const cleanDescription = (region) => {

    const lines = region
        .split('\n')
        .map(line =>
            line
                // footer glued to the next page header
                .replace(/^WE-\d+-\d{4}-\d{2}-\d+/, '')
                // label glued to text ("...AAAABAWork Specification")
                .replace(/Work\s*Specification/gi, ' ')
                .trim()
        )
        .filter(line => line && !isNoiseLine(line));

    return lines
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
};


const extractItems = (text) => {

    // Everything after "Remarks :" is terms / signatures
    const remarksAt = text.search(/Remarks\s*:/i);

    const body =
        remarksAt >= 0
            ? text.slice(0, remarksAt)
            : text;

    const rows = findRows(body);

    return rows.map((row, index) => {

        const regionEnd =
            index + 1 < rows.length
                ? rows[index + 1].start
                : body.length;

        const region =
            body.slice(row.end, regionEnd);

        return {
            serialNumber: row.serialNumber,
            itemCode: '',
            itemName: cleanDescription(region),
            unit: row.unit,
            enquiryQuantity: row.enquiryQuantity
        };
    });
};


// ======================================================
// Parse Complete Work Enquiry
// ======================================================

const parseWorkEnquiry = (rawText) => {

    const text = normalizeText(rawText);

    return {

        enquiryType: 'WE',

        enquiryNumber:
            extractEnquiryNumber(text),

        division:
            extractDivision(text),

        enquiryDate:
            extractEnquiryDate(text),

        validUpTo:
            extractValidUpTo(text),

        items:
            extractItems(text)
    };
};


// ======================================================
// Detect document type from raw text
// ======================================================

const isWorkEnquiryText = (rawText) => {

    const text = String(rawText || '');

    return (
        /\bWORK\s+ENQUIRY\b/i.test(text) &&
        ENQUIRY_NUMBER_REGEX.test(text)
    );
};


module.exports = {
    parseWorkEnquiry,
    isWorkEnquiryText
};