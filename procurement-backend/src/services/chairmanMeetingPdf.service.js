const PDFDocument = require('pdfkit');

const chairmanMeetingRepository =
    require('../repositories/chairmanMeeting.repository');

const chairmanComparativeService =
    require('./chairmanComparative.service');

const chairmanComparativeRepository =
    require('../repositories/chairmanComparative.repository');

const chairmanWorkMeetingRepository =
    require('../repositories/chairmanWorkMeeting.repository');

const chairmanWorkComparativeService =
    require('./chairmanWorkComparative.service');

const fs = require('fs');
const db = require('../config/db');


/* =========================================================
   FONTS
========================================================= */

const findFont = (candidates) => {

    for (const candidate of candidates) {

        if (fs.existsSync(candidate)) {

            return candidate;

        }

    }

    return null;

};


/*
 * Arial / DejaVu are used instead of PDFKit's Helvetica because
 * the built-in Helvetica font does not contain the Indian Rupee
 * symbol (₹).
 */

const FONT_REGULAR = findFont([

    'C:\\Windows\\Fonts\\arial.ttf',

    'C:\\Windows\\Fonts\\ARIAL.TTF',

    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'

]) || 'Helvetica';


const FONT_BOLD = findFont([

    'C:\\Windows\\Fonts\\arialbd.ttf',

    'C:\\Windows\\Fonts\\ARIALBD.TTF',

    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

]) || 'Helvetica-Bold';



/* =========================================================
   COLORS
========================================================= */

const ORANGE = '#C97816';

const ORANGE_DARK = '#A85F0D';

const ORANGE_SOFT = '#FFF3DF';

const ORANGE_PALE = '#FFF9F0';

const TEXT = '#20242A';

const MUTED = '#6E7680';

const BORDER = '#D9DEE3';

const HEADER_FILL = '#EEF1F4';

const WHITE = '#FFFFFF';

const FINAL_FILL = '#FFF4DF';

const TOTAL_FILL = '#FFF0D6';



/* =========================================================
   PAGE CONSTANTS
========================================================= */

const LEFT = 38;

const RIGHT = 38;

const TOP_CONTENT = 148;

const BOTTOM_CONTENT = 548;



/* =========================================================
   FORMATTERS
========================================================= */

const money = (value) => {

    if (
        value === null ||
        value === undefined ||
        value === ''
    ) {

        return '—';

    }


    const n = Number(value);


    if (!Number.isFinite(n)) {

        return '—';

    }


    return `₹${n.toLocaleString('en-IN', {

        minimumFractionDigits: 2,

        maximumFractionDigits: 2

    })}`;

};



const number = (value) => {

    if (
        value === null ||
        value === undefined ||
        value === ''
    ) {

        return '—';

    }


    const n = Number(value);


    if (!Number.isFinite(n)) {

        return '—';

    }


    return n.toLocaleString('en-IN', {

        minimumFractionDigits: 0,

        maximumFractionDigits: 3

    });

};



const date = (value) => {

    if (!value) {

        return '—';

    }


    const d = new Date(value);


    if (Number.isNaN(d.getTime())) {

        return String(value).slice(0, 10);

    }


    return d.toLocaleDateString('en-IN', {

        day: '2-digit',

        month: 'short',

        year: 'numeric'

    });

};



const safe = (value, fallback = '—') => {

    return (

        value === null ||

        value === undefined ||

        value === ''

    )

        ? fallback

        : String(value);

};



/* =========================================================
   DATA HELPERS
========================================================= */

const supplierItems = (supplier) => {

    return Array.isArray(supplier?.items)

        ? supplier.items

        : [];

};



const getItemForSupplier = (

    supplier,

    itemId

) => {

    return supplierItems(supplier).find(

        item =>

            Number(item.enquiryItemId) ===

            Number(itemId)

    ) || null;

};



const getEnquirySummary = (suppliers) => {
    return suppliers.map((supplier) => {
        let calculatedFinalTotal = 0;
        let hasItemFinal = false;

        for (const item of supplierItems(supplier)) {
            if (item.finalAmount !== null && item.finalAmount !== undefined && item.finalAmount !== '') {
                calculatedFinalTotal += Number(item.finalAmount) || 0;
                hasItemFinal = true;
            }
        }

        const quotedTotal = Number(supplier.quotedTotal || 0);
        const grossFinalTotal = supplier.grossFinalTotal !== null &&
            supplier.grossFinalTotal !== undefined && supplier.grossFinalTotal !== ''
                ? Number(supplier.grossFinalTotal)
                : hasItemFinal ? calculatedFinalTotal : null;
        const netFinalTotal = supplier.netTotal !== null && supplier.netTotal !== undefined && supplier.netTotal !== ''
            ? Number(supplier.netTotal)
            : supplier.finalTotal !== null && supplier.finalTotal !== undefined && supplier.finalTotal !== ''
                ? Number(supplier.finalTotal)
                : grossFinalTotal;

        // Difference in the enquiry summary is quoted total minus the net payable total.
        const differenceTotal = netFinalTotal !== null && Number.isFinite(netFinalTotal)
            ? Math.round((quotedTotal - netFinalTotal + Number.EPSILON) * 100) / 100
            : null;

        return { supplierName: safe(supplier.supplierName), quotedTotal, grossFinalTotal, netFinalTotal, differenceTotal };
    });
};


const getMeetingEnquiryIds = async (

    meetingId

) => {

    const rows =

        await chairmanMeetingRepository

            .findMeetingEnquiries(meetingId);


    return (rows || [])

        .map(row =>

            Number(

                row.enquiry_id ??

                row.enquiryId

            )

        )

        .filter(Number.isInteger);

};



/* =========================================================
   SUPPLIER-WISE TERMS & CONDITIONS
========================================================= */

const getSupplierTerms = async (

    meetingId,

    enquiryId

) => {

    if (!meetingId || !enquiryId) {

        return new Map();

    }


    const [rows] = await db.execute(

        `

        SELECT

            supplier_id,

            terms_conditions

        FROM chairman_supplier_terms

        WHERE meeting_id = ?

          AND enquiry_id = ?

        ORDER BY supplier_id ASC

        `,

        [

            meetingId,

            enquiryId

        ]

    );


    const termsMap = new Map();


    for (const row of rows || []) {

        let terms = row.terms_conditions;


        if (typeof terms === 'string') {

            try {

                terms = JSON.parse(terms);

            } catch (error) {

                terms = [];

            }

        }


        if (!Array.isArray(terms)) {

            terms = [];

        }


        termsMap.set(

            Number(row.supplier_id),

            terms

                .map(term => ({

                    term:

                        safe(term?.term, ''),

                    value:

                        safe(term?.value, '')

                }))

                .filter(term =>

                    term.term.trim() !== '' &&

                    term.value.trim() !== ''

                )

        );

    }


    return termsMap;

};



/* =========================================================
   DRAW PAGE HEADER
========================================================= */

const drawPageHeader = (

    doc,

    meeting,

    compact = false

) => {


    const width =

        doc.page.width - LEFT - RIGHT;


    if (compact) {


        doc.font(FONT_BOLD)

            .fontSize(12.5)

            .fillColor(TEXT)

            .text(

                'RAJARAMBAPU PATIL SAHAKARI SAKHAR KARKHANA LTD.',

                LEFT,

                27,

                {

                    width,

                    align: 'center',

                    lineBreak: false

                }

            );


        doc.font(FONT_REGULAR)

            .fontSize(8)

            .fillColor(MUTED)

            .text(

                'RAJARAMNAGAR, TAL. WALWA, DIST. SANGLI (MAHARASHTRA) INDIA',

                LEFT,

                45,

                {

                    width,

                    align: 'center',

                    lineBreak: false

                }

            );


        doc.moveTo(

            LEFT,

            61

        )

            .lineTo(

                doc.page.width - RIGHT,

                61

            )

            .strokeColor(ORANGE)

            .lineWidth(1)

            .stroke();


        doc.font(FONT_BOLD)

            .fontSize(10.5)

            .fillColor(TEXT)

            .text(

                meeting.pdfTitle ||
                'PURCHASE ENQUIRY COMPARATIVE STATEMENT',

                LEFT,

                69,

                {

                    width,

                    align: 'center',

                    lineBreak: false

                }

            );


        return 96;

    }



    doc.font(FONT_BOLD)

        .fontSize(16)

        .fillColor(TEXT)

        .text(

            'RAJARAMBAPU PATIL SAHAKARI SAKHAR KARKHANA LTD.',

            LEFT,

            28,

            {

                width,

                align: 'center',

                lineBreak: false

            }

        );


    doc.font(FONT_REGULAR)

        .fontSize(9)

        .fillColor(MUTED)

        .text(

            'RAJARAMNAGAR, TAL. WALWA, DIST. SANGLI (MAHARASHTRA) INDIA',

            LEFT,

            49,

            {

                width,

                align: 'center',

                lineBreak: false

            }

        );


    doc.moveTo(

        LEFT,

        66

    )

        .lineTo(

            doc.page.width - RIGHT,

            66

        )

        .strokeColor(ORANGE)

        .lineWidth(1.2)

        .stroke();


    doc.roundedRect(

        LEFT,

        76,

        width,

        30,

        6

    )

        .fillColor(ORANGE_SOFT)

        .fill();


    doc.font(FONT_BOLD)

        .fontSize(12.5)

        .fillColor(TEXT)

        .text(

            meeting.pdfTitle ||
                'PURCHASE ENQUIRY COMPARATIVE STATEMENT',

            LEFT,

            85,

            {

                width,

                align: 'center',

                lineBreak: false

            }

        );


    const boxY = 116;

    const boxH = 30;


    doc.roundedRect(

        LEFT,

        boxY,

        width,

        boxH,

        6

    )

        .fillColor('#FAFAFA')

        .strokeColor(BORDER)

        .lineWidth(0.6)

        .fillAndStroke();


    const cols = [

        [

            'Meeting No.',

            safe(

                meeting.meeting_number ??

                meeting.meetingNumber

            )

        ],

        [

            'Meeting Date',

            date(

                meeting.meeting_date ??

                meeting.meetingDate

            )

        ],

        [

            'Total Enquiries',

            String(

                meeting.totalEnquiries ??

                '—'

            )

        ],

        [

            'Total Items',

            String(

                meeting.totalItems ??

                '—'

            )

        ]

    ];


    const colW =

        width / cols.length;


    cols.forEach(

        ([label, value], index) => {


            const x =

                LEFT +

                index * colW;


            if (index > 0) {

                doc.moveTo(

                    x,

                    boxY + 5

                )

                    .lineTo(

                        x,

                        boxY + boxH - 5

                    )

                    .strokeColor(BORDER)

                    .lineWidth(0.5)

                    .stroke();

            }


            doc.font(FONT_REGULAR)

                .fontSize(6.8)

                .fillColor(MUTED)

                .text(

                    label,

                    x + 6,

                    boxY + 5,

                    {

                        width: colW - 12,

                        align: 'center',

                        lineBreak: false

                    }

                );


            doc.font(FONT_BOLD)

                .fontSize(8.5)

                .fillColor(TEXT)

                .text(

                    value,

                    x + 6,

                    boxY + 16,

                    {

                        width: colW - 12,

                        align: 'center',

                        lineBreak: false

                    }

                );

        }

    );


    return TOP_CONTENT;

};



/* =========================================================
   FOOTER
========================================================= */

const drawFooters = (
    doc,
    title = 'Purchase Enquiry Comparative Statement'
) => {


    const range =

        doc.bufferedPageRange();


    const totalPages =

        range.count;


    for (

        let i = 0;

        i < totalPages;

        i++

    ) {


        doc.switchToPage(

            range.start + i

        );


        const y =

            doc.page.height - 31;


        doc.moveTo(

            LEFT,

            y - 7

        )

            .lineTo(

                doc.page.width - RIGHT,

                y - 7

            )

            .strokeColor(BORDER)

            .lineWidth(0.5)

            .stroke();


        doc.font(FONT_REGULAR)

            .fontSize(7.5)

            .fillColor(MUTED)

            .text(

                title,

                LEFT,

                y,

                {

                    width: 300,

                    lineBreak: false

                }

            );


        doc.text(

            `Page ${i + 1} of ${totalPages}`,

            doc.page.width - 145,

            y,

            {

                width: 107,

                align: 'right',

                lineBreak: false

            }

        );

    }

};



/* =========================================================
   NEW PAGE
========================================================= */

const addContentPage = (

    doc,

    meeting

) => {


    doc.addPage();


    return drawPageHeader(

        doc,

        meeting,

        true

    );

};



/* =========================================================
   ENQUIRY HEADER
========================================================= */

const drawEnquiryHeader = (

    doc,

    enquiry,

    index,

    y

) => {


    const width =

        doc.page.width - LEFT - RIGHT;


    doc.roundedRect(

        LEFT,

        y,

        width,

        27,

        5

    )

        .fillColor(ORANGE_SOFT)

        .strokeColor('#F0D5A9')

        .lineWidth(0.6)

        .fillAndStroke();


    doc.rect(

        LEFT,

        y,

        30,

        27

    )

        .fillColor(ORANGE)

        .fill();


    doc.font(FONT_BOLD)

        .fontSize(9)

        .fillColor(WHITE)

        .text(

            String(index),

            LEFT,

            y + 8,

            {

                width: 30,

                align: 'center',

                lineBreak: false

            }

        );


    doc.font(FONT_BOLD)

        .fontSize(10)

        .fillColor(TEXT)

        .text(

            `ENQUIRY ${index} | ${safe(enquiry.enquiryNumber)}`,

            LEFT + 40,

            y + 7,

            {

                width: width - 280,

                lineBreak: false,

                ellipsis: true

            }

        );


    doc.font(FONT_BOLD)

        .fontSize(8.5)

        .fillColor(TEXT)

        .text(

            `Division: ${safe(enquiry.division)}`,

            LEFT + width - 230,

            y + 8,

            {

                width: 220,

                align: 'right',

                lineBreak: false,

                ellipsis: true

            }

        );


    return y + 37;

};



/* =========================================================
   ITEM TABLE
========================================================= */

const getItemTableHeight = (

    suppliers

) => {

    const rows =

        Math.max(

            suppliers.length,

            1

        );


    return 22 + 30 + rows * 29 + 8;

};



const drawItemTable = (

    doc,

    item,

    suppliers,

    y

) => {


    const width =

        doc.page.width - LEFT - RIGHT;


    const itemCode =

        item.itemCode ??

        item.item_code;


    const itemName =

        item.itemName ??

        item.item_name;


    const serialNumber =

        item.serialNumber ??

        item.serial_number;


    const itemId =

        item.enquiryItemId ??

        item.enquiry_item_id;


    const titleH = 22;

    const headerH = 30;

    const rowH = 29;


    const colWidths = [

        30,

        175,

        55,

        80,

        90,

        55,

        80,

        90,

        110

    ];


    const headers = [

        'Sr.',

        'Supplier',

        'Quoted\nQty',

        'Quoted\nRate (₹)',

        'Quoted\nAmount (₹)',

        'Final\nQty',

        'Final\nRate (₹)',

        'Final\nAmount (₹)',

        'Difference\nAmount (₹)'

    ];


    const rows =

        suppliers.map(

            (supplier, i) => ({

                sr: i + 1,

                supplier: safe(

                    supplier.supplierName

                ),

                item: getItemForSupplier(

                    supplier,

                    itemId

                )

            })

        );


    doc.roundedRect(

        LEFT,

        y,

        width,

        titleH,

        4

    )

        .fillColor('#FBFBFB')

        .strokeColor(BORDER)

        .lineWidth(0.6)

        .fillAndStroke();


    doc.font(FONT_BOLD)

        .fontSize(10)

        .fillColor(TEXT)

        .text(

            `Item ${safe(serialNumber)} | ${safe(itemCode)} — ${safe(itemName)}`,

            LEFT + 8,

            y + 5,

            {

                width: width - 16,

                align: 'center',

                lineBreak: false,

                ellipsis: true

            }

        );


    const headerY =

        y + titleH;


    let currentX = LEFT;


    headers.forEach(

        (header, i) => {


            const w =

                colWidths[i];


            doc.rect(

                currentX,

                headerY,

                w,

                headerH

            )

                .fillColor(HEADER_FILL)

                .strokeColor(BORDER)

                .lineWidth(0.5)

                .fillAndStroke();


            doc.font(FONT_BOLD)

                .fontSize(8)

                .fillColor(TEXT)

                .text(

                    header,

                    currentX + 3,

                    headerY + 7,

                    {

                        width: w - 6,

                        align: 'center',

                        lineGap: 1

                    }

                );


            currentX += w;

        }

    );


    rows.forEach(

        (row, rowIndex) => {


            const itemData =

                row.item;


            const values = [

                String(row.sr),

                safe(row.supplier),

                number(

                    itemData?.quotedQuantity

                ),

                money(

                    itemData?.quotedRate

                ),

                money(

                    itemData?.quotedAmount

                ),

                number(

                    itemData?.finalQuantity

                ),

                money(

                    itemData?.finalRate

                ),

                money(

                    itemData?.finalAmount

                ),

                money(

                    itemData?.differenceAmount

                )

            ];


            const rowY =

                headerY +

                headerH +

                rowIndex * rowH;


            currentX = LEFT;


            values.forEach(

                (value, i) => {


                    const w =

                        colWidths[i];


                    /*
                     * ONLY:
                     * Quoted Amount = orange
                     * Final Amount = orange
                     *
                     * Everything else = white
                     */

                    const fill =

                        i === 4 || i === 7

                            ? FINAL_FILL

                            : WHITE;


                    doc.rect(

                        currentX,

                        rowY,

                        w,

                        rowH

                    )

                        .fillColor(fill)

                        .strokeColor(BORDER)

                        .lineWidth(0.45)

                        .fillAndStroke();


                    doc.font(FONT_BOLD)

                        .fontSize(

                            i === 1

                                ? 9.2

                                : 9.5

                        )

                        .fillColor(

                            i === 4 || i === 7

                                ? ORANGE_DARK

                                : TEXT

                        )

                        .text(

                            String(value),

                            currentX + 4,

                            rowY + 8,

                            {

                                width: w - 8,

                                align: 'center',

                                lineBreak: false,

                                ellipsis: true

                            }

                        );


                    currentX += w;

                }

            );

        }

    );


    return (

        y +

        titleH +

        headerH +

        rows.length * rowH +

        9

    );

};



/* =========================================================
   FINALIZATION SUMMARY
========================================================= */

const getSummaryHeight = (

    suppliers

) => {

    return 31 + 27 + (4 * 27) + 10;

};



const drawSummary = (

    doc,

    enquiry,

    suppliers,

    y

) => {


    const width =

        doc.page.width - LEFT - RIGHT;


    const summary =

        getEnquirySummary(suppliers);


    const rowH = 27;

    const headerH = 27;

    const titleH = 31;


    const height =

        titleH +

        headerH +

        summary.length * rowH;


    doc.roundedRect(

        LEFT,

        y,

        width,

        height,

        6

    )

        .fillColor(WHITE)

        .strokeColor(ORANGE)

        .lineWidth(0.8)

        .fillAndStroke();


    doc.font(FONT_BOLD)

        .fontSize(9.5)

        .fillColor(ORANGE_DARK)

        .text(

            `ENQUIRY ${safe(enquiry.__index)} — CHAIRMAN FINALIZATION SUMMARY`,

            LEFT + 10,

            y + 9,

            {

                width: width - 20,

                lineBreak: false

            }

        );


    const tableY =

        y + titleH;


    /*
     * Supplier is now the LEFT-SIDE first column.
     */

    const supplierW =

        width * 0.30;


    const valueW =

        (width - supplierW) / 4;


    const headers = [

        ['Supplier', supplierW],

        ['Quoted Amount', valueW],

        ['Gross Final Amount', valueW],

        ['Difference', valueW],

        ['Net Final Amount', valueW]

    ];


    let cx = LEFT;


    headers.forEach(

        ([label, cellW]) => {


            /*
             * Only Quoted Amount and Final Amount
             * columns are orange.
             */

            const orangeColumn =

                label === 'Quoted Amount' ||

                label === 'Gross Final Amount' ||

                label === 'Net Final Amount';


            doc.rect(

                cx,

                tableY,

                cellW,

                headerH

            )

                .fillColor(

                    orangeColumn

                        ? FINAL_FILL

                        : WHITE

                )

                .strokeColor(BORDER)

                .lineWidth(0.45)

                .fillAndStroke();


            doc.font(FONT_BOLD)

                .fontSize(8.2)

                .fillColor(TEXT)

                .text(

                    label,

                    cx + 4,

                    tableY + 8,

                    {

                        width: cellW - 8,

                        align: 'center',

                        lineBreak: false,

                        ellipsis: true

                    }

                );


            cx += cellW;

        }

    );


    summary.forEach(

        (row, rowIndex) => {


            const rowY =

                tableY +

                headerH +

                rowIndex * rowH;


            const cells = [

                {

                    value: row.supplierName,

                    width: supplierW,

                    fill: WHITE,

                    color: TEXT,

                    align: 'left'

                },

                {

                    value: money(row.quotedTotal),

                    width: valueW,

                    fill: FINAL_FILL,

                    color: ORANGE_DARK,

                    align: 'center'

                },

                {

                    value:

                        row.grossFinalTotal === null

                            ? '—'

                            : money(row.grossFinalTotal),

                    width: valueW,

                    fill: FINAL_FILL,

                    color: ORANGE_DARK,

                    align: 'center'

                },

                {

                    value:

                        row.differenceTotal === null

                            ? '—'

                            : money(row.differenceTotal),

                    width: valueW,

                    fill: WHITE,

                    color: TEXT,

                    align: 'center'

                },

                {

                    value:

                        row.netFinalTotal === null

                            ? '—'

                            : money(row.netFinalTotal),

                    width: valueW,

                    fill: FINAL_FILL,

                    color: ORANGE_DARK,

                    align: 'center'

                }

            ];


            let x = LEFT;


            cells.forEach(

                (cell, cellIndex) => {


                    doc.rect(

                        x,

                        rowY,

                        cell.width,

                        rowH

                    )

                        .fillColor(cell.fill)

                        .strokeColor(BORDER)

                        .lineWidth(0.45)

                        .fillAndStroke();


                    doc.font(FONT_BOLD)

                        .fontSize(

                            cellIndex === 0

                                ? 8.4

                                : 9.2

                        )

                        .fillColor(cell.color)

                        .text(

                            cell.value,

                            x + 5,

                            rowY + 8,

                            {

                                width:

                                    cell.width - 10,

                                align:

                                    cell.align,

                                lineBreak: false,

                                ellipsis: true

                            }

                        );


                    x += cell.width;

                }

            );

        }

    );


    return y + height + 10;

};



/* =========================================================
   TERMS & CONDITIONS
========================================================= */

const getTermsHeight = (

    suppliers,

    termsMap

) => {


    return (

        31 +

        suppliers.reduce(

            (total, supplier) => {


                const terms =

                    termsMap.get(

                        Number(

                            supplier.supplierId

                        )

                    ) || [];


                const count =

                    Math.max(

                        terms.length,

                        1

                    );


                return (

                    total +

                    31 +

                    count * 16 +

                    20

                );

            },

            0

        )

    );

};



const drawTerms = (

    doc,

    y,

    suppliers,

    termsMap

) => {


    const width =

        doc.page.width - LEFT - RIGHT;


    const termsHeight =

        getTermsHeight(

            suppliers,

            termsMap

        );


    doc.roundedRect(

        LEFT,

        y,

        width,

        termsHeight,

        6

    )

        .fillColor(WHITE)

        .strokeColor(ORANGE)

        .lineWidth(0.7)

        .fillAndStroke();


    doc.font(FONT_BOLD)

        .fontSize(10)

        .fillColor(ORANGE_DARK)

        .text(

            'TERMS & CONDITIONS',

            LEFT + 10,

            y + 9,

            {

                width: width - 20,

                lineBreak: false

            }

        );


    let currentY =

        y + 30;


    /*
     * Supplier 1
     *     Terms
     *     Terms
     *
     * Supplier 2
     *     Terms
     *     Terms
     *
     * etc.
     */

    suppliers.forEach(

        (supplier, supplierIndex) => {


            const terms =

                termsMap.get(

                    Number(

                        supplier.supplierId

                    )

                ) || [];


            const displayTerms =

                terms.length

                    ? terms

                    : [

                        {

                            term: 'Terms',

                            value:

                                'No supplier terms recorded.'

                        }

                    ];


            const blockH =

                31 +

                displayTerms.length * 16 +

                12;


            doc.roundedRect(

                LEFT + 10,

                currentY,

                width - 20,

                blockH,

                4

            )

                .fillColor(WHITE)

                .strokeColor(BORDER)

                .lineWidth(0.5)

                .fillAndStroke();


            /*
             * Supplier name header
             */

            doc.rect(

                LEFT + 10,

                currentY,

                width - 20,

                23

            )

                .fillColor(ORANGE_SOFT)

                .fill();


            doc.font(FONT_BOLD)

                .fontSize(9)

                .fillColor(TEXT)

                .text(

                    `${supplierIndex + 1}. ${safe(supplier.supplierName)}`,

                    LEFT + 17,

                    currentY + 7,

                    {

                        width: width - 34,

                        lineBreak: false,

                        ellipsis: true

                    }

                );


            /*
             * Supplier's terms
             */

            displayTerms.forEach(

                (term, termIndex) => {


                    const termY =

                        currentY +

                        29 +

                        termIndex * 16;


                    doc.font(FONT_BOLD)

                        .fontSize(7.7)

                        .fillColor(TEXT)

                        .text(

                            `${termIndex + 1}. ${safe(term.term)}`,

                            LEFT + 18,

                            termY,

                            {

                                width: 145,

                                lineBreak: false,

                                ellipsis: true

                            }

                        );


                    doc.font(FONT_REGULAR)

                        .fontSize(7.7)

                        .fillColor(TEXT)

                        .text(

                            `: ${safe(term.value)}`,

                            LEFT + 165,

                            termY,

                            {

                                width:

                                    width - 190,

                                lineBreak: false,

                                ellipsis: true

                            }

                        );

                }

            );


            currentY +=

                blockH + 8;

        }

    );


    return y + termsHeight + 10;

};



/* =========================================================
   APPROVALS
========================================================= */

const drawApprovals = (

    doc,

    y

) => {


    const width =

        doc.page.width - LEFT - RIGHT;


    const labels = [

        'Prepared By',

        'GM (C&P)',

        'Managing Director',

        'Vice Chairman',

        'Chairman'

    ];


    const gap = 9;

    const cellW =

        (width - gap * 4) / 5;


    labels.forEach(

        (label, index) => {


            const x =

                LEFT +

                index * (cellW + gap);


            doc.moveTo(

                x,

                y + 23

            )

                .lineTo(

                    x + cellW,

                    y + 23

                )

                .strokeColor(TEXT)

                .lineWidth(0.6)

                .stroke();


            doc.font(FONT_BOLD)

                .fontSize(8)

                .fillColor(TEXT)

                .text(

                    label,

                    x,

                    y + 29,

                    {

                        width: cellW,

                        align: 'center',

                        lineBreak: false

                    }

                );

        }

    );

};



/* =========================================================
   GENERATE PDF
========================================================= */

/* =========================================================
   WORK ENQUIRY BLOCK  (Meeting Comparative PDF)

   Work Enquiries have NO item-wise rate / quantity.
   Each supplier has ONE total quoted amount, a rate
   validity date and (optionally) a total-amount discount.
   The figures come from the SAME builder the Chairman
   Work Comparative screen uses, so both always match.
========================================================= */
const WORK_VALID_COLOR = '#067647';
const WORK_EXPIRED_COLOR = '#B42318';

const MONTHS = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

// 'YYYY-MM-DD' -> '05 Dec 2026'  (no timezone conversion)
const workDate = (value) => {

    const match =
        /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''));

    if (!match) {
        return '—';
    }

    return `${match[3]} ${MONTHS[Number(match[2]) - 1]} ${match[1]}`;
};

const workDiscountTypeLabel = (supplier) => {

    if (!supplier.discountSaved) {
        return '—';
    }

    return supplier.discountType === 'PERCENTAGE'
        ? 'Percentage (%)'
        : 'Fixed Amount (₹)';
};

const workDiscountValueLabel = (supplier) => {

    if (!supplier.discountSaved) {
        return '—';
    }

    return supplier.discountType === 'PERCENTAGE'
        ? `${supplier.discountValue}%`
        : money(supplier.discountValue);
};

const drawWorkCell = (
    doc,
    x,
    y,
    w,
    h,
    text,
    {
        align = 'center',
        bold = false,
        color = TEXT,
        fill = WHITE,
        size = 8.2
    } = {}
) => {

    doc.rect(x, y, w, h)
        .fillColor(fill)
        .strokeColor(BORDER)
        .lineWidth(0.45)
        .fillAndStroke();

    doc.font(bold ? FONT_BOLD : FONT_REGULAR).fontSize(size);

    const textHeight = Math.min(
        doc.heightOfString(String(text), { width: w - 8 }),
        h - 4
    );

    doc.fillColor(color)
        .text(
            String(text),
            x + 4,
            y + (h - textHeight) / 2,
            {
                width: w - 8,
                height: h - 4,
                align,
                ellipsis: true
            }
        );
};

const drawWorkBlock = (
    doc,
    pdfMeeting,
    data,
    index,
    startY
) => {

    const width = doc.page.width - LEFT - RIGHT;
    const workEnquiry = data.workEnquiry;

    let y = drawEnquiryHeader(
        doc,
        {
            enquiryNumber:
                `${safe(workEnquiry.enquiryNumber)} (WORK)`,
            division:
                workEnquiry.division
        },
        index,
        startY
    );

    doc.font(FONT_REGULAR)
        .fontSize(8)
        .fillColor(MUTED)
        .text(
            `Response deadline: ${workDate(workEnquiry.responseDeadline)}` +
            `   |   Invited suppliers: ${data.summary.totalSuppliers}` +
            `   |   Quotations received: ${data.summary.submittedSuppliers}` +
            `   |   Rate validity status as on ${workDate(data.today)}`,
            LEFT,
            y,
            {
                width,
                lineBreak: false,
                ellipsis: true
            }
        );

    y += 18;

    /* ---------------- scope of work ---------------- */

    if (data.items.length > 0) {

        const scopeCols = [
            ['Sr.', 36, 'center'],
            ['Work Description', width - 36 - 70 - 80, 'left'],
            ['Unit', 70, 'center'],
            ['Quantity', 80, 'right']
        ];

        const drawScopeHeader = () => {

            let cx = LEFT;

            scopeCols.forEach(([label, w]) => {
                drawWorkCell(doc, cx, y, w, 22, label, {
                    bold: true,
                    fill: HEADER_FILL
                });
                cx += w;
            });

            y += 22;
        };

        drawScopeHeader();

        for (const item of data.items) {

            doc.font(FONT_REGULAR).fontSize(8.2);

            const rowH = Math.max(
                20,
                doc.heightOfString(
                    safe(item.workDescription),
                    { width: scopeCols[1][1] - 8 }
                ) + 10
            );

            if (y + rowH > BOTTOM_CONTENT) {
                y = addContentPage(doc, pdfMeeting);
                drawScopeHeader();
            }

            const values = [
                safe(item.serialNumber),
                safe(item.workDescription),
                safe(item.unit),
                item.quantity === null || item.quantity === undefined
                    ? '—'
                    : number(item.quantity)
            ];

            let cx = LEFT;

            scopeCols.forEach(([, w, align], i) => {
                drawWorkCell(doc, cx, y, w, rowH, values[i], { align });
                cx += w;
            });

            y += rowH;
        }

        y += 14;
    }

    /* ---------------- quotation comparison ---------------- */

    const cols = [
        ['Supplier', 0.25, 'left'],
        ['Total Quoted Amount', 0.12, 'right'],
        ['Rate Valid Until', 0.11, 'center'],
        ['Validity Status', 0.09, 'center'],
        ['Discount Type', 0.10, 'center'],
        ['Discount Value', 0.10, 'right'],
        ['Discount Amount', 0.11, 'right'],
        ['Net Payable Amount', 0.12, 'right']
    ].map(([label, ratio, align]) => [label, width * ratio, align]);

    const HEADER_H = 30;
    const ROW_H = 27;

    const drawQuoteHeader = () => {

        let cx = LEFT;

        cols.forEach(([label, w], i) => {
            drawWorkCell(doc, cx, y, w, HEADER_H, label, {
                bold: true,
                fill: (i === 1 || i === 7) ? FINAL_FILL : HEADER_FILL
            });
            cx += w;
        });

        y += HEADER_H;
    };

    if (y + 22 + HEADER_H + ROW_H > BOTTOM_CONTENT) {
        y = addContentPage(doc, pdfMeeting);
    }

    doc.font(FONT_BOLD)
        .fontSize(9.5)
        .fillColor(ORANGE_DARK)
        .text(
            `ENQUIRY ${safe(index)} — WORK QUOTATION COMPARISON`,
            LEFT,
            y,
            { width, lineBreak: false }
        );

    y += 18;

    drawQuoteHeader();

    const submitted =
        data.suppliers.filter(s => s.hasSubmitted);

    if (submitted.length === 0) {

        drawWorkCell(
            doc,
            LEFT,
            y,
            width,
            ROW_H,
            'No supplier has submitted a quotation for this work enquiry',
            { color: MUTED }
        );

        y += ROW_H;
    }

    for (const supplier of submitted) {

        if (y + ROW_H > BOTTOM_CONTENT) {
            y = addContentPage(doc, pdfMeeting);
            drawQuoteHeader();
        }

        const expired = supplier.validityStatus === 'EXPIRED';

        const values = [
            safe(supplier.supplierName),
            money(supplier.grossAmount),
            workDate(supplier.rateValidUntil),
            expired ? 'EXPIRED' : 'VALID',
            workDiscountTypeLabel(supplier),
            workDiscountValueLabel(supplier),
            money(supplier.discountAmount),
            money(supplier.netAmount)
        ];

        let cx = LEFT;

        cols.forEach(([, w, align], i) => {

            const options = { align };

            if (i === 3) {
                options.bold = true;
                options.color =
                    expired ? WORK_EXPIRED_COLOR : WORK_VALID_COLOR;
            }

            if (i === 0) {
                options.bold = true;
            }

            if (i === 7) {
                options.bold = true;
                options.fill = FINAL_FILL;
            }

            drawWorkCell(doc, cx, y, w, ROW_H, values[i], options);
            cx += w;
        });

        y += ROW_H;
    }

    if (y + 16 > BOTTOM_CONTENT) {
        y = addContentPage(doc, pdfMeeting);
    }

    doc.font(FONT_REGULAR)
        .fontSize(7.5)
        .fillColor(MUTED)
        .text(
            'Net Payable Amount = Total Quoted Amount − Discount Amount. ' +
            'Discount applies to the total quoted amount only. ' +
            'Rate validity is the date until which the supplier\'s quoted rate holds.',
            LEFT,
            y + 6,
            { width, lineBreak: false, ellipsis: true }
        );

    return y + 24;
};


const generateMeetingComparativePdf = async (
    meetingId,
    res
) => {

    const meeting =
        await chairmanMeetingRepository
            .findMeetingById(meetingId);

    if (!meeting) {
        const error = new Error('Committee meeting not found');
        error.statusCode = 404;
        throw error;
    }

    const enquiryIds =
        await getMeetingEnquiryIds(meetingId);

    const workEnquiryRows =
        await chairmanWorkMeetingRepository
            .findMeetingWorkEnquiries(meetingId);

    if (!enquiryIds.length && !workEnquiryRows.length) {
        const error = new Error(
            'No enquiries are assigned to this meeting'
        );
        error.statusCode = 404;
        throw error;
    }

    // ---------------- Purchase enquiries (unchanged data path) ---------------
    const enquiries = [];
    let totalItems = 0;

    for (let i = 0; i < enquiryIds.length; i++) {

        const comparative =
            await chairmanComparativeService.getComparative(
                enquiryIds[i],
                Number(meetingId)
            );

        comparative.__index = i + 1;
        comparative.__meeting = meeting;
        comparative.__items =
            await chairmanComparativeRepository.getItems(enquiryIds[i]);
        comparative.enquiry.__index = i + 1;
        comparative.enquiry.__meeting = meeting;

        enquiries.push(comparative);

        totalItems += Number(comparative.summary?.totalItems || 0);
    }

    // ---------------- Work enquiries ----------------
    const workBlocks = [];

    for (let i = 0; i < workEnquiryRows.length; i++) {

        const data =
            await chairmanWorkComparativeService.getWorkComparative({
                meetingId: Number(meetingId),
                workEnquiryId: workEnquiryRows[i].work_enquiry_id
            });

        data.__index = enquiries.length + i + 1;
        workBlocks.push(data);

        totalItems += data.items.length;
    }

    const hasWork = workBlocks.length > 0;

    const pdfMeeting = {
        ...meeting,
        totalEnquiries: enquiries.length + workBlocks.length,
        totalItems,
        pdfTitle: hasWork
            ? 'ENQUIRY COMPARATIVE STATEMENT'
            : 'PURCHASE ENQUIRY COMPARATIVE STATEMENT',
        pdfFooterTitle: hasWork
            ? 'Enquiry Comparative Statement'
            : 'Purchase Enquiry Comparative Statement'
    };

    const doc =
        new PDFDocument({
            size: 'A4',
            layout: 'landscape',
            margins: {
                top: 24,
                bottom: 38,
                left: LEFT,
                right: RIGHT
            },
            bufferPages: true,
            info: {
                Title:
                    `${hasWork ? 'Enquiry' : 'Purchase Enquiry'} Comparative Statement - ${safe(meeting.meeting_number, meetingId)}`,
                Author:
                    'Rajarambapu Patil Sahakari Sakhar Karkhana Ltd.'
            }
        });

    res.setHeader('Content-Type', 'application/pdf');

    res.setHeader(
        'Content-Disposition',
        `attachment; filename="Meeting_${safe(meeting.meeting_number, meetingId)}_Comparative.pdf"`
    );

    doc.pipe(res);

    /* FIRST PAGE */
    let currentY = drawPageHeader(doc, pdfMeeting, false);

    /* ---------------- PURCHASE ENQUIRIES ---------------- */
    for (
        let enquiryIndex = 0;
        enquiryIndex < enquiries.length;
        enquiryIndex++
    ) {

        const enquiryData = enquiries[enquiryIndex];
        const enquiry = enquiryData.enquiry;
        const suppliers = enquiryData.suppliers || [];
        const items = enquiryData.__items || [];

        const ensureEnquiryHeader = () => {
            currentY = drawEnquiryHeader(
                doc,
                enquiry,
                enquiryData.__index,
                currentY
            );
        };

        /* Every enquiry starts on a fresh page except the first. */
        if (enquiryIndex > 0) {
            currentY = addContentPage(doc, pdfMeeting);
        }

        ensureEnquiryHeader();

        for (const item of items) {

            const itemHeight = getItemTableHeight(suppliers);

            if (currentY + itemHeight > BOTTOM_CONTENT) {
                currentY = addContentPage(doc, pdfMeeting);
                ensureEnquiryHeader();
            }

            currentY = drawItemTable(doc, item, suppliers, currentY);
        }

        /* Chairman Finalization Summary */
        const summaryHeight = getSummaryHeight(suppliers);

        if (currentY + summaryHeight > BOTTOM_CONTENT) {
            currentY = addContentPage(doc, pdfMeeting);
            ensureEnquiryHeader();
        }

        currentY = drawSummary(doc, enquiry, suppliers, currentY);

        const enquiryId = Number(enquiry.enquiryId ?? enquiry.enquiry_id);

        const isFinalBlock =
            !hasWork && enquiryIndex === enquiries.length - 1;

        const termsMap =
            await getSupplierTerms(Number(meetingId), enquiryId);

        if (isFinalBlock) {

            /* Terms + approvals once, after the final enquiry (as before). */
            const termsHeight = getTermsHeight(suppliers, termsMap);
            const approvalsHeight = 55;

            if (
                currentY + termsHeight + approvalsHeight <= BOTTOM_CONTENT
            ) {
                currentY = drawTerms(doc, currentY, suppliers, termsMap);
                drawApprovals(doc, currentY);
            } else {
                currentY = addContentPage(doc, pdfMeeting);
                currentY = drawTerms(doc, currentY, suppliers, termsMap);
                drawApprovals(doc, currentY);
            }

        } else {

            /*
             * Earlier enquiries used to LOSE their terms (only the last
             * enquiry's terms were printed). Print them now - but only
             * when this enquiry actually has terms, so meetings without
             * terms look exactly as before.
             */
            const hasTerms = suppliers.some(
                s => (termsMap.get(Number(s.supplierId)) || []).length > 0
            );

            if (hasTerms) {

                const termsHeight = getTermsHeight(suppliers, termsMap);

                if (currentY + termsHeight > BOTTOM_CONTENT) {
                    currentY = addContentPage(doc, pdfMeeting);
                    ensureEnquiryHeader();
                }

                currentY = drawTerms(doc, currentY, suppliers, termsMap);
            }
        }
    }

    /* ---------------- WORK ENQUIRIES ---------------- */
    for (
        let workIndex = 0;
        workIndex < workBlocks.length;
        workIndex++
    ) {

        if (enquiries.length > 0 || workIndex > 0) {
            currentY = addContentPage(doc, pdfMeeting);
        }

        currentY = drawWorkBlock(
            doc,
            pdfMeeting,
            workBlocks[workIndex],
            workBlocks[workIndex].__index,
            currentY
        );

        if (workIndex === workBlocks.length - 1) {

            const approvalsHeight = 55;

            if (currentY + approvalsHeight > BOTTOM_CONTENT) {
                currentY = addContentPage(doc, pdfMeeting);
            }

            drawApprovals(doc, currentY);
        }
    }

    /* Page numbers are added after all pages exist. */
    drawFooters(doc, pdfMeeting.pdfFooterTitle);

    doc.end();
};


module.exports = {

    generateMeetingComparativePdf

};