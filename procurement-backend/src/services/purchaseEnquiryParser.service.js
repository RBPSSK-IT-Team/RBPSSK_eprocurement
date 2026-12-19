// ======================================================
// Purchase Enquiry PDF Parser
// ======================================================


// ======================================================
// Normalize Text
// ======================================================

const normalizeText = (text) => {

    return text
        .replace(/\r/g, '')
        .replace(/\u00A0/g, ' ')
        .replace(/[ \t]+/g, ' ')
        .trim();
};


// ======================================================
// Extract Enquiry Number
// ======================================================

const extractEnquiryNumber = (text) => {

    const match = text.match(
        /Enquiry\s+ID\s*:\s*([A-Z0-9-]+)/i
    );

    return match
        ? match[1].trim()
        : null;
};


// ======================================================
// Extract Division
// ======================================================

const extractDivision = (text) => {

    const match = text.match(
        /Division\s*:\s*(.+)/i
    );

    return match
        ? match[1].trim()
        : null;
};


// ======================================================
// Extract Valid Up To
// ======================================================

const extractValidUpTo = (text) => {

    const match = text.match(
        /Valid\s+Up\s+To\s*:\s*(\d{2}\/\d{2}\/\d{4})/i
    );

    return match
        ? match[1]
        : null;
};


// ======================================================
// Extract Enquiry Date
// ======================================================

const extractEnquiryDate = (text) => {

    const match = text.match(
        /^(\d{2}\/\d{2}\/\d{4})$/m
    );

    return match
        ? match[1]
        : null;
};


// ======================================================
// Extract Items
// ======================================================

const extractItems = (text) => {

    const lines = text
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean);

    const items = [];

    let insideItemTable = false;
    let currentItemName = [];

    for (let i = 0; i < lines.length; i++) {

        const line = lines[i];

        // ----------------------------------------------
        // Detect table header
        // ----------------------------------------------

        if (
            line.includes('Enquiry Qty') &&
            line.includes('Item Name')
        ) {
            insideItemTable = true;
            continue;
        }

        if (!insideItemTable) {
            continue;
        }

        // ----------------------------------------------
        // Stop at Remarks
        // ----------------------------------------------

        if (
            line.toLowerCase() === 'remarks:'
        ) {
            break;
        }

        // ----------------------------------------------
        // Detect item row
        //
        // Example:
        // 6.000 NOS 0337216 1
        // ----------------------------------------------

        const rowMatch = line.match(
            /^(\d+(?:\.\d+)?)\s+([A-Za-z]+)\s+([A-Za-z0-9-]+)\s+(\d+)$/
        );

        if (rowMatch) {

            const enquiryQuantity =
                parseFloat(rowMatch[1]);

            const unit =
                rowMatch[2].trim();

            const itemCode =
                rowMatch[3].trim();

            const serialNumber =
                parseInt(rowMatch[4], 10);

            const itemName =
                currentItemName
                    .join(' ')
                    .replace(/\s+/g, ' ')
                    .trim();

            items.push({
                serialNumber,
                itemCode,
                itemName,
                unit,
                enquiryQuantity
            });

            currentItemName = [];

            continue;
        }

        // ----------------------------------------------
        // Ignore table heading fragments
        // ----------------------------------------------

        if (
            line === 'Enquiry Qty' ||
            line === 'Item Name' ||
            line === 'Rate' ||
            line === 'Unit' ||
            line === 'Item Code' ||
            line === 'Response Qty' ||
            line === 'S/N'
        ) {
            continue;
        }

        // ----------------------------------------------
        // Ignore supplier / introductory information
        // ----------------------------------------------

        if (
            line === 'To:' ||
            line === 'Dear Sir/Madam'
        ) {
            continue;
        }

        // ----------------------------------------------
        // Collect item name lines
        // ----------------------------------------------

        currentItemName.push(line);
    }

    return items;
};


// ======================================================
// Parse Complete Purchase Enquiry
// ======================================================

const parsePurchaseEnquiry = (rawText) => {

    const text =
        normalizeText(rawText);

    const enquiryNumber =
        extractEnquiryNumber(text);

    const division =
        extractDivision(text);

    const enquiryDate =
        extractEnquiryDate(text);

    const validUpTo =
        extractValidUpTo(text);

    const items =
        extractItems(text);

    return {

        enquiryNumber,

        division,

        enquiryDate,

        validUpTo,

        items
    };
};


// ======================================================
// Export
// ======================================================

module.exports = {
    parsePurchaseEnquiry
};