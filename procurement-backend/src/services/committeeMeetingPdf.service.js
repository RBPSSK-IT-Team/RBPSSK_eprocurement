const PDFDocument = require('pdfkit');



const chairmanMeetingRepository =

    require('../repositories/chairmanMeeting.repository');

const chairmanWorkMeetingRepository =
    require('../repositories/chairmanWorkMeeting.repository');



const fs = require('fs');





// =========================================================

// FONTS

// =========================================================



const findFont = (

    candidates

) => {



    for (

        const candidate

        of candidates

    ) {



        if (

            fs.existsSync(candidate)

        ) {

            return candidate;

        }



    }



    return null;

};





const FONT_REGULAR =

    findFont([



        'C:\\\Windows\\\Fonts\\\arial.ttf',



        'C:C:\\Windows\\Fonts\\ARIAL.TTF',



        '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'



    ]) || 'Helvetica';





const FONT_BOLD =

    findFont([



        'C:\\\Windows\\\Fonts\\\arialbd.ttf',



        'C:C:\\Windows\\Fonts\\ARIALBD.TTF',



        '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'



    ]) || 'Helvetica-Bold';





// =========================================================

// COLORS

// =========================================================



const ORANGE =

    '#C97816';



const ORANGE_DARK =

    '#A85F0D';



const ORANGE_SOFT =

    '#FFF3DF';



const TEXT =

    '#20242A';



const MUTED =

    '#6E7680';



const BORDER =

    '#D9DEE3';



const HEADER_FILL =

    '#EEF1F4';



const WHITE =

    '#FFFFFF';



const LIGHT_FILL =

    '#FAFAFA';





// =========================================================

// PAGE

// =========================================================



const LEFT = 38;



const RIGHT = 38;



const TOP_CONTENT = 155;



const BOTTOM_CONTENT = 545;





// =========================================================

// HELPERS

// =========================================================



const safe = (

    value,

    fallback = '—'

) => {



    if (

        value === null ||

        value === undefined ||

        String(value).trim() === ''

    ) {



        return fallback;



    }



    return String(value);



};





const formatDate = (

    value

) => {



    if (!value) {

        return '—';

    }



    const d =

        new Date(value);



    if (

        Number.isNaN(

            d.getTime()

        )

    ) {



        return String(value)

            .slice(0, 10);



    }



    return d.toLocaleDateString(

        'en-IN',

        {

            day: '2-digit',

            month: 'short',

            year: 'numeric'

        }

    );



};





// =========================================================

// MEETING STATUS

// =========================================================



const getMeetingStatus = (

    meetingDate

) => {



    if (!meetingDate) {

        return '—';

    }



    const meeting =

        new Date(meetingDate);



    const today =

        new Date();



    meeting.setHours(

        0,

        0,

        0,

        0

    );



    today.setHours(

        0,

        0,

        0,

        0

    );





    if (

        meeting.getTime() <

        today.getTime()

    ) {



        return 'COMPLETED';



    }





    if (

        meeting.getTime() ===

        today.getTime()

    ) {



        return 'TODAY';



    }





    return 'UPCOMING';



};





// =========================================================

// PAGE HEADER

// =========================================================



const drawPageHeader = (

    doc,

    meeting,

    compact = false

) => {



    const width =

        doc.page.width -

        LEFT -

        RIGHT;





    // -----------------------------------------------------

    // COMPACT HEADER

    // -----------------------------------------------------



    if (compact) {



        doc.font(FONT_BOLD)

            .fontSize(12.5)

            .fillColor(TEXT)

            .text(



                'RAJARAMBAPU PATIL SAHAKARI SAKHAR KARKHANA LTD.',



                LEFT,

                26,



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

                44,



                {

                    width,

                    align: 'center',

                    lineBreak: false

                }



            );





        doc.moveTo(

            LEFT,

            60

        )

            .lineTo(

                doc.page.width - RIGHT,

                60

            )

            .strokeColor(ORANGE)

            .lineWidth(1)

            .stroke();





        doc.font(FONT_BOLD)

            .fontSize(11)

            .fillColor(TEXT)

            .text(



                'COMMITTEE MEETING AGENDA',



                LEFT,

                69,



                {

                    width,

                    align: 'center',

                    lineBreak: false

                }



            );





        return 98;



    }





    // -----------------------------------------------------

    // MAIN HEADER

    // -----------------------------------------------------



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

        32,

        6

    )

        .fillColor(ORANGE_SOFT)

        .fill();





    doc.font(FONT_BOLD)

        .fontSize(13)

        .fillColor(TEXT)

        .text(



            'COMMITTEE MEETING AGENDA',



            LEFT,

            86,



            {

                width,

                align: 'center',

                lineBreak: false

            }



        );





    // -----------------------------------------------------

    // MEETING SUMMARY STRIP

    // -----------------------------------------------------



    const boxY = 118;



    const boxH = 31;





    doc.roundedRect(

        LEFT,

        boxY,

        width,

        boxH,

        6

    )

        .fillColor(LIGHT_FILL)

        .strokeColor(BORDER)

        .lineWidth(0.6)

        .fillAndStroke();





    const columns = [



        [

            'Meeting No.',

            safe(

                meeting.meeting_number ??

                meeting.meetingNumber

            )

        ],



        [

            'Meeting Date',

            formatDate(

                meeting.meeting_date ??

                meeting.meetingDate

            )

        ],



        [

            'Meeting Name',

            safe(

                meeting.meeting_name ??

                meeting.meetingName

            )

        ]



    ];





    const colWidth =

        width /

        columns.length;





    columns.forEach(

        (

            [label, value],

            index

        ) => {



            const x =

                LEFT +

                index * colWidth;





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

                        width:

                            colWidth - 12,



                        align: 'center',



                        lineBreak: false

                    }



                );





            doc.font(FONT_BOLD)

                .fontSize(8.3)

                .fillColor(TEXT)

                .text(



                    value,



                    x + 6,

                    boxY + 16,



                    {

                        width:

                            colWidth - 12,



                        align: 'center',



                        lineBreak: false,



                        ellipsis: true

                    }



                );



        }

    );





    return TOP_CONTENT;



};





// =========================================================

// MEETING INFORMATION

// =========================================================



const drawMeetingInformation = (

    doc,

    meeting,

    enquiries,

    y

) => {



    const width =

        doc.page.width -

        LEFT -

        RIGHT;





    const height = 96;





    doc.roundedRect(

        LEFT,

        y,

        width,

        height,

        6

    )

        .fillColor(WHITE)

        .strokeColor(BORDER)

        .lineWidth(0.7)

        .fillAndStroke();





    doc.font(FONT_BOLD)

        .fontSize(9)

        .fillColor(TEXT)

        .text(



            'MEETING INFORMATION',



            LEFT + 13,

            y + 12



        );





    doc.moveTo(

        LEFT + 13,

        y + 28

    )

        .lineTo(

            LEFT + width - 13,

            y + 28

        )

        .strokeColor(BORDER)

        .lineWidth(0.5)

        .stroke();





    const info = [



        [

            'Meeting Number',

            safe(

                meeting.meeting_number

            )

        ],



        [

            'Meeting Name',

            safe(

                meeting.meeting_name

            )

        ],



        [

            'Meeting Date',

            formatDate(

                meeting.meeting_date

            )

        ],



        [

            'Status',

            getMeetingStatus(

                meeting.meeting_date

            )

        ],



        [

            'Purchase Enquiries',

            String(

                enquiries.length

            )

        ]



    ];





    const leftX =

        LEFT + 13;



    const valueX =

        LEFT + 125;





    info.forEach(

        (

            [label, value],

            index

        ) => {



            const rowY =

                y +

                39 +

                index * 11;





            doc.font(FONT_BOLD)

                .fontSize(7.8)

                .fillColor(TEXT)

                .text(



                    label,



                    leftX,

                    rowY,



                    {

                        width: 105,

                        lineBreak: false

                    }



                );





            doc.font(FONT_REGULAR)

                .fontSize(7.8)

                .fillColor(TEXT)

                .text(



                    value,



                    valueX,

                    rowY,



                    {

                        width:

                            width - 150,



                        lineBreak: false,



                        ellipsis: true

                    }



                );



        }

    );





    return y + height + 18;



};





// =========================================================

// SECTION TITLE

// =========================================================



const drawSectionTitle = (

    doc,

    title,

    y

) => {



    const width =

        doc.page.width -

        LEFT -

        RIGHT;





    doc.roundedRect(

        LEFT,

        y,

        width,

        28,

        5

    )

        .fillColor(ORANGE_SOFT)

        .strokeColor('#F0D5A9')

        .lineWidth(0.6)

        .fillAndStroke();





    doc.font(FONT_BOLD)

        .fontSize(9.5)

        .fillColor(ORANGE_DARK)

        .text(



            title,



            LEFT + 10,

            y + 9,



            {

                width:

                    width - 20,



                lineBreak: false

            }



        );





    return y + 36;



};





// =========================================================

// ENQUIRY TABLE

// =========================================================



const drawEnquiryTable = (

    doc,

    enquiries,

    y

) => {



    const width =

        doc.page.width -

        LEFT -

        RIGHT;





    /*

     * Discussion column is intentionally

     * slightly wider.

     */



    const columns = [



        {

            key: 'sr',

            title: '#',

            width: 30

        },



        {

            key: 'enquiry',

            title:
                enquiries.some(e => e.__isWork)
                    ? 'Enquiry'
                    : 'Purchase Enquiry',

            width: 115

        },



        {

            key: 'unit',

            title: 'Unit Name',

            width: 105

        },



        {

            key: 'department',

            title: 'Department Name',

            width: 112

        },



        {

            key: 'date',

            title: 'Enquiry Date',

            width: 78

        },



        {

            key: 'discussion',

            title: 'Discussion',

            width:

                width -

                (

                    30 +

                    115 +

                    105 +

                    112 +

                    78

                )

        }



    ];





    const headerHeight =

        29;



    const rowHeight =

        42;





    // -----------------------------------------------------

    // HEADER

    // -----------------------------------------------------



    let x = LEFT;





    columns.forEach(

        column => {



            doc.rect(

                x,

                y,

                column.width,

                headerHeight

            )

                .fillColor(HEADER_FILL)

                .strokeColor(BORDER)

                .lineWidth(0.6)

                .fillAndStroke();





            doc.font(FONT_BOLD)

                .fontSize(7.4)

                .fillColor(TEXT)

                .text(



                    column.title,



                    x + 4,

                    y + 10,



                    {

                        width:

                            column.width - 8,



                        align:

                            column.key === 'sr'

                                ? 'center'

                                : 'left',



                        lineBreak: false

                    }



                );





            x +=

                column.width;



        }

    );





    y +=

        headerHeight;





    // -----------------------------------------------------

    // ROWS

    // -----------------------------------------------------



    enquiries.forEach(

        (

            enquiry,

            index

        ) => {



            x = LEFT;





            const rowValues = [



                String(

                    index + 1

                ),



                safe(

                    enquiry.enquiry_number

                ),



                /*

                 * Existing meeting API gives

                 * division. Therefore division

                 * is displayed here.

                 */

                safe(

                    enquiry.division

                ),



                /*

                 * Department is not currently

                 * available in meeting enquiry data.

                 */

                '—',



                formatDate(

                    enquiry.enquiry_date

                ),



                ''



            ];





            columns.forEach(

                (

                    column,

                    columnIndex

                ) => {



                    const fill =

                        index % 2 === 0

                            ? WHITE

                            : '#FCFCFC';





                    doc.rect(

                        x,

                        y,

                        column.width,

                        rowHeight

                    )

                        .fillColor(fill)

                        .strokeColor(BORDER)

                        .lineWidth(0.5)

                        .fillAndStroke();





                    if (

                        column.key ===

                        'discussion'

                    ) {



                        /*

                         * Bigger checkbox for

                         * committee pen marking.

                         */



                        const boxSize =

                            17;





                        const boxX =

                            x +

                            (

                                column.width -

                                boxSize

                            ) / 2;





                        const boxY =

                            y +

                            (

                                rowHeight -

                                boxSize

                            ) / 2;





                        doc.roundedRect(

                            boxX,

                            boxY,

                            boxSize,

                            boxSize,

                            2

                        )

                            .strokeColor(TEXT)

                            .lineWidth(0.9)

                            .stroke();





                    } else {



                        const value =

                            rowValues[

                            columnIndex

                            ];





                        doc.font(

                            column.key === 'sr'

                                ? FONT_BOLD

                                : FONT_REGULAR

                        )

                            .fontSize(8.2)

                            .fillColor(TEXT)

                            .text(



                                value,



                                x + 5,

                                y + 15,



                                {

                                    width:

                                        column.width - 10,



                                    align:

                                        column.key === 'sr'

                                            ? 'center'

                                            : 'left',



                                    lineBreak: false,



                                    ellipsis: true

                                }



                            );



                    }





                    x +=

                        column.width;



                }

            );





            y +=

                rowHeight;



        }

    );





    return y;



};





// =========================================================

// NOTES SECTION

// =========================================================



const drawNotes = (

    doc,

    y

) => {



    const width =

        doc.page.width -

        LEFT -

        RIGHT;





    const height = 82;





    doc.roundedRect(

        LEFT,

        y,

        width,

        height,

        6

    )

        .fillColor('#FAFAFA')

        .strokeColor(BORDER)

        .lineWidth(0.6)

        .fillAndStroke();





    doc.font(FONT_BOLD)

        .fontSize(9)

        .fillColor(TEXT)

        .text(

            'COMMITTEE NOTES',

            LEFT + 12,

            y + 11

        );





    doc.moveTo(

        LEFT + 12,

        y + 28

    )

        .lineTo(

            LEFT + width - 12,

            y + 28

        )

        .strokeColor(BORDER)

        .lineWidth(0.5)

        .stroke();





    /*

     * Empty writing area.

     */



    for (

        let i = 0;

        i < 3;

        i++

    ) {



        const lineY =

            y +

            43 +
            i * 12;





        doc.moveTo(

            LEFT + 13,

            lineY

        )

            .lineTo(

                LEFT + width - 13,

                lineY

            )

            .strokeColor('#D9D9D9')

            .lineWidth(0.4)

            .stroke();



    }





    return y + height + 18;



};





// =========================================================

// SIGNATURE SECTION

// =========================================================



const drawApprovals = (

    doc,

    y

) => {



    const width =

        doc.page.width -

        LEFT -

        RIGHT;





    const labels = [



        'Prepared By',



        'GM (C&P)',



        'Managing Director',



        'Vice Chairman',



        'Chairman'



    ];





    const gap = 9;





    const cellWidth =

        (

            width -

            gap * 4

        ) / 5;





    labels.forEach(

        (

            label,

            index

        ) => {



            const x =

                LEFT +

                index *

                (

                    cellWidth +

                    gap

                );





            doc.moveTo(

                x,

                y + 24

            )

                .lineTo(

                    x + cellWidth,

                    y + 24

                )

                .strokeColor(TEXT)

                .lineWidth(0.6)

                .stroke();





            doc.font(FONT_BOLD)

                .fontSize(7.8)

                .fillColor(TEXT)

                .text(



                    label,



                    x,

                    y + 30,



                    {

                        width:

                            cellWidth,



                        align: 'center',



                        lineBreak: false

                    }



                );



        }

    );



};





// =========================================================

// FOOTERS

// =========================================================



const drawFooters = (

    doc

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

            doc.page.height -

            31;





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



                'Committee Meeting Agenda',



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





// =========================================================

// ADD NEW PAGE

// =========================================================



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





// =========================================================

// GENERATE COMMITTEE MEETING PDF

// =========================================================



const generateCommitteeMeetingPdf = async (

    meetingId,

    res

) => {



    const meeting =

        await chairmanMeetingRepository

            .findMeetingById(

                meetingId

            );





    if (!meeting) {



        const error =

            new Error(

                'Committee meeting not found'

            );





        error.statusCode =

            404;





        throw error;



    }





    // Agenda lists BOTH Purchase and Work enquiries of the meeting.
    const purchaseEnquiries =
        await chairmanMeetingRepository
            .findMeetingEnquiries(
                meetingId
            );

    const workEnquiries =
        await chairmanWorkMeetingRepository
            .findMeetingWorkEnquiries(
                meetingId
            );

    const enquiries = [
        ...(purchaseEnquiries || []),
        ...(workEnquiries || []).map(workEnquiry => ({
            ...workEnquiry,
            enquiry_number:
                `${workEnquiry.enquiry_number} (Work)`,
            __isWork: true
        }))
    ];





    if (

        !enquiries ||

        enquiries.length === 0

    ) {



        const error =

            new Error(

                'No enquiries are assigned to this meeting'

            );





        error.statusCode =

            404;





        throw error;



    }





    const pdfMeeting = {



        ...meeting,



        totalEnquiries:

            enquiries.length



    };





    const doc =

        new PDFDocument({



            size: 'A4',



            layout: 'portrait',



            margins: {



                top: 24,



                bottom: 38,



                left: LEFT,



                right: RIGHT



            },



            bufferPages: true,



            info: {



                Title:

                    `Committee Meeting Agenda - ${safe(

                        meeting.meeting_number,

                        meetingId

                    )}`,



                Author:

                    'Rajarambapu Patil Sahakari Sakhar Karkhana Ltd.'



            }



        });





    res.setHeader(

        'Content-Type',

        'application/pdf'

    );





    res.setHeader(

        'Content-Disposition',



        `attachment; filename="Committee_Meeting\_${safe(

            meeting.meeting_number,

            meetingId

        )}.pdf"`

    );





    doc.pipe(res);





    //----------------------------------------------------

    // FIRST PAGE

    //----------------------------------------------------



    let currentY =

        drawPageHeader(

            doc,

            pdfMeeting,

            false

        );





    currentY =

        drawMeetingInformation(

            doc,

            pdfMeeting,

            enquiries,

            currentY

        );





    currentY =

        drawSectionTitle(

            doc,

            'PURCHASE ENQUIRIES FOR DISCUSSION',

            currentY

        );





    /*

     * Table height calculation.

     */



    const tableHeaderHeight =

        29;



    const tableRowHeight =

        42;



    const tableHeight =

        tableHeaderHeight +

        enquiries.length *

        tableRowHeight;





    /*

     * If table cannot fit,

     * continue on new page.

     */



    if (

        currentY +

        tableHeight >

        BOTTOM_CONTENT

    ) {



        currentY =

            addContentPage(

                doc,

                pdfMeeting

            );





        currentY =

            drawSectionTitle(

                doc,

                'PURCHASE ENQUIRIES FOR DISCUSSION',

                currentY

            );



    }





    currentY =

        drawEnquiryTable(

            doc,

            enquiries,

            currentY

        );






    // Add breathing room between the enquiry table and committee notes.
    currentY += 16;
    /*
    
         * Notes + signatures.
    
         */



    const notesHeight = 82 + 18;



    const approvalHeight =

        55;





    if (

        currentY +

        notesHeight +

        approvalHeight >

        BOTTOM_CONTENT

    ) {



        currentY =

            addContentPage(

                doc,

                pdfMeeting

            );



    }





    currentY =

        drawNotes(

            doc,

            currentY

        );





    drawApprovals(

        doc,

        currentY

    );





    // -----------------------------------------------------

    // FOOTERS

    // -----------------------------------------------------



    drawFooters(

        doc

    );





    doc.end();



};





// =========================================================

// EXPORT

// =========================================================



module.exports = {



    generateCommitteeMeetingPdf



};