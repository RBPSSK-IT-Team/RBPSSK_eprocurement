const fs = require('fs');
const path = require('path');
const PDFDocument = require('pdfkit');
const { PDFDocument: PDFLibDocument, StandardFonts, rgb } = require('pdf-lib');
const { VENDOR_UPLOAD_ROOT } = require('../middleware/vendorUpload.middleware');

const ORG_LOGO_PATH = path.join(__dirname, '../assets/rajarambapu-logo.jpg');

const DOCUMENT_PRINT_SEQUENCE = [
    'GST_CERTIFICATE',
    'PAN_CARD',
    'INCORPORATION_CERTIFICATE',
    'CANCELLED_CHEQUE',
    'AUTHORIZED_DEALER_CERTIFICATE',
    'MSME_CERTIFICATE',
    'ADDRESS_PROOF',
    'OTHER'
];

const DOCUMENT_LABELS = {
    GST_CERTIFICATE: 'GST Registration Certificate (incl. Annexures / Director Details)',
    PAN_CARD: 'PAN Card',
    INCORPORATION_CERTIFICATE: 'Incorporation / Registration Certificate',
    CANCELLED_CHEQUE: 'Cancelled Cheque / Bank Proof',
    AUTHORIZED_DEALER_CERTIFICATE: 'Authorized Dealer Certificate',
    MSME_CERTIFICATE: 'MSME / Udyam Certificate',
    ADDRESS_PROOF: 'Address Proof',
    OTHER: 'Other Supporting Document'
};

const formatDisplayDate = (val) => {
    if (!val) return '—';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return String(val).slice(0, 10);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${day}-${m}-${y}`;
};

const formatIndustryLabel = (type) => {
    if (type === 'PRIVATE') return 'Private';
    if (type === 'CO_OPERATIVE') return 'Co-operative';
    if (type === 'PUBLIC_LTD') return 'Public Ltd.';
    return type || '—';
};

const sortDocumentsInSequence = (docs = []) => {
    return [...docs].sort((a, b) => {
        const typeA = String(a.documentType || a.document_type || '');
        const typeB = String(b.documentType || b.document_type || '');
        const idxA = DOCUMENT_PRINT_SEQUENCE.indexOf(typeA);
        const idxB = DOCUMENT_PRINT_SEQUENCE.indexOf(typeB);
        const rankA = idxA === -1 ? DOCUMENT_PRINT_SEQUENCE.length : idxA;
        const rankB = idxB === -1 ? DOCUMENT_PRINT_SEQUENCE.length : idxB;
        if (rankA !== rankB) return rankA - rankB;
        return Number(a.documentId || a.document_id || 0) - Number(b.documentId || b.document_id || 0);
    });
};

const buildBaseCertificateBuffer = (profile, orderedDocs) => {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: 'A4', margin: 36, autoFirstPage: true });
        const chunks = [];

        doc.on('data', (chunk) => chunks.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        doc.on('error', reject);

        const left = 36;
        const pageW = doc.page.width - 72; // 523.28
        const bottomLimit = doc.page.height - 46;
        const hasLogo = fs.existsSync(ORG_LOGO_PATH);

        const col1W = 36;
        const col2W = 186;
        const col3W = pageW - col1W - col2W;

        const drawLetterhead = (showTitleBanner = false) => {
            doc.rect(left, 24, pageW, 3).fill('#4c1d95');

            doc.fillColor('#1e1b4b').font('Helvetica-Bold').fontSize(9.5)
                .text('An ISO 9001 - 2015 Company', left, 32, { width: pageW, align: 'center' });

            if (hasLogo) {
                try {
                    doc.image(ORG_LOGO_PATH, left + 2, 42, { fit: [48, 48] });
                } catch {
                    /* ignore image draw failure */
                }
            }

            const textStart = hasLogo ? left + 58 : left;
            const textW = pageW - (textStart - left);

            doc.fillColor('#3b0764').font('Helvetica-Bold').fontSize(12.5)
                .text('Rajarambapu Patil Sahakari Sakhar Karkhana Ltd., Rajaramnagar', textStart, 44, {
                    width: textW
                });
            doc.fillColor('#b91c1c').font('Helvetica').fontSize(8.8)
                .text('Post. - Sakharale, Tal. - Walwa, Dist. - Sangli, Maharashtra - 415414', textStart, 61, {
                    width: textW
                });
            doc.fillColor('#374151').font('Helvetica').fontSize(8.2)
                .text(
                    'Phone: 02342-220861 to 220867  |  Fax: 02342-220869  |  Email: purchase@rajarambapusugar.com',
                    textStart,
                    74,
                    { width: textW }
                );

            doc.moveTo(left, 94).lineTo(left + pageW, 94).lineWidth(1.1).strokeColor('#4c1d95').stroke();

            if (showTitleBanner) {
                doc.fillColor('#111827').font('Helvetica-Bold').fontSize(13)
                    .text('VENDOR REGISTRATION FORM', left, 102, { width: pageW, align: 'center' });

                const pillY = 121;
                doc.rect(left, pillY, pageW, 24).fillAndStroke('#f5f3ff', '#c4b5fd');
                const codeStr = profile.vendorCode || 'Pending Assignment';
                const appStr = profile.registrationCode || '—';
                const statusStr = String(profile.approvalStatus || 'DRAFT').replace(/_/g, ' ');
                doc.fillColor('#3b0764').font('Helvetica-Bold').fontSize(9)
                    .text(
                        `Vendor Code: ${codeStr}    |    Application ID: ${appStr}    |    Status: ${statusStr} (v${profile.profileVersion})`,
                        left + 10,
                        pillY + 7,
                        { width: pageW - 20, align: 'center' }
                    );
                doc.y = 152;
            } else {
                doc.y = 104;
            }
        };

        const ensureSpace = (neededH) => {
            if (doc.y + neededH > bottomLimit) {
                doc.addPage();
                drawLetterhead(false);
            }
        };

        const drawSectionBand = (serialNo, title) => {
            ensureSpace(26);
            const y = doc.y;
            doc.rect(left, y, col1W, 22).fillAndStroke('#ede9fe', '#94a3b8');
            doc.rect(left + col1W, y, pageW - col1W, 22).fillAndStroke('#ede9fe', '#94a3b8');

            doc.fillColor('#3b0764').font('Helvetica-Bold').fontSize(9.5)
                .text(serialNo ? String(serialNo) : '', left + 4, y + 6, { width: col1W - 8, align: 'center' });
            doc.fillColor('#1e1b4b').font('Helvetica-Bold').fontSize(10.5)
                .text(title, left + col1W + 8, y + 5, { width: pageW - col1W - 16, align: 'center' });
            doc.y = y + 22;
        };

        const drawTableRow = (serialNo, label, value, minH = 20) => {
            const valText = value !== null && value !== undefined && String(value).trim() !== '' ? String(value) : '—';
            const lblText = String(label || '');

            doc.font('Helvetica-Bold').fontSize(9);
            const lblH = doc.heightOfString(lblText, { width: col2W - 14 });
            doc.font('Helvetica').fontSize(9);
            const valH = doc.heightOfString(valText, { width: col3W - 14 });

            const rowH = Math.max(minH, Math.ceil(Math.max(lblH, valH)) + 10);
            ensureSpace(rowH);

            const y = doc.y;
            doc.rect(left, y, col1W, rowH).fillAndStroke('#ffffff', '#94a3b8');
            doc.rect(left + col1W, y, col2W, rowH).fillAndStroke('#f8fafc', '#94a3b8');
            doc.rect(left + col1W + col2W, y, col3W, rowH).fillAndStroke('#ffffff', '#94a3b8');

            if (serialNo) {
                doc.fillColor('#1e1b4b').font('Helvetica-Bold').fontSize(9)
                    .text(String(serialNo), left + 4, y + 5, { width: col1W - 8, align: 'center' });
            }
            doc.fillColor('#1f2937').font('Helvetica-Bold').fontSize(9)
                .text(lblText, left + col1W + 7, y + 5, { width: col2W - 14 });
            doc.fillColor('#111827').font('Helvetica').fontSize(9)
                .text(valText, left + col1W + col2W + 7, y + 5, { width: col3W - 14 });

            doc.y = y + rowH;
        };

        drawLetterhead(true);

        // 1. Type of Industry
        drawSectionBand('1', 'Type of Industry');
        drawTableRow('', 'Private / Co-operative / Public Ltd.', formatIndustryLabel(profile.industryType));

        // 2. Name of Company
        drawTableRow('2', 'Name of Company', profile.vendorName, 24);

        // 3. Communication Address
        drawSectionBand('3', 'Communication Address');
        drawTableRow('', 'Details Address', profile.commAddress, 24);
        drawTableRow('', 'At/Post', [profile.commAt, profile.commPost].filter(Boolean).join(', ') || '—');
        drawTableRow('', 'Tal.', profile.commTaluka);
        drawTableRow('', 'Dist.', profile.commDistrict);
        drawTableRow('', 'State', profile.commState);
        drawTableRow('', 'Country', profile.commCountry);
        drawTableRow('', 'Pin', profile.commPincode);

        // 4. Works Address
        drawSectionBand('4', 'Works Address');
        drawTableRow('', 'Details Address', profile.worksAddress, 24);
        drawTableRow('', 'At/Post', [profile.worksAt, profile.worksPost].filter(Boolean).join(', ') || '—');
        drawTableRow('', 'Tal.', profile.worksTaluka);
        drawTableRow('', 'Dist.', profile.worksDistrict);
        drawTableRow('', 'State', profile.worksState);
        drawTableRow('', 'Country', profile.worksCountry);
        drawTableRow('', 'Pin', profile.worksPincode);
        drawTableRow('', 'Year of Establishment', profile.yearOfEstablishment);

        // 5. Contact Person Name
        drawSectionBand('5', 'Contact Person Name');
        drawTableRow('', 'First Name', profile.contactFirstName);
        drawTableRow('', 'Middle Name', profile.contactMiddleName);
        drawTableRow('', 'Last Name', profile.contactLastName);
        drawTableRow('', 'Date of Birth', formatDisplayDate(profile.dob));

        // 6. Phone Nos.
        drawSectionBand('6', 'Phone Nos. & Electronic Contacts');
        drawTableRow('', 'Landline No. 1', profile.landline1);
        drawTableRow('', 'Landline No. 2', profile.landline2);
        drawTableRow('', 'Fax No.', profile.fax);
        drawTableRow('', 'Mobile No. 1', profile.mobile1);
        drawTableRow('', 'Mobile No. 2', profile.mobile2);
        drawTableRow('', 'Web Site', profile.website);
        drawTableRow('', 'E-mail ID - 1', profile.email1);
        drawTableRow('', 'E-mail ID - 2', profile.email2);

        // 7. Tax Details
        drawSectionBand('7', 'Tax Details (Supporting Documents Attached Below)');
        drawTableRow(
            '',
            'GST No.',
            profile.gstRegistered === true
                ? (profile.gstNumber || 'Registered')
                : `Not Registered (${profile.gstNotRegisteredReason || '—'})`
        );
        drawTableRow('', 'PAN No.', profile.pan || '—');

        // 8 & 9. Weekly Off & Working Time
        drawTableRow('8', 'Weekly Off Day', profile.weeklyOff);
        drawTableRow('9', 'Office Working Time', profile.officeWorkingTime);

        // 10. Bankers Details
        drawSectionBand('10', 'Bankers Details');
        drawTableRow('', 'Bank Name', profile.bankName);
        drawTableRow('', 'Branch', profile.bankBranch);
        drawTableRow('', 'Account Type', profile.bankAccountType);
        drawTableRow('', 'Account No.', profile.bankAccountNumber);
        drawTableRow('', 'IFSC No.', profile.bankIfscCode);
        drawTableRow('', 'Branch Code', profile.bankBranchCode);
        drawTableRow('', 'Swift Code', profile.bankSwiftCode);

        // 11. Type of Supplier
        drawSectionBand('11', 'Type of Supplier & Scope');
        drawTableRow('', 'Material Supplier', profile.isMaterialSupplier ? (profile.materialSupplierDetails || 'Yes') : 'No');
        drawTableRow('', 'Service Supplier', profile.isServiceSupplier ? (profile.serviceSupplierDetails || 'Yes') : 'No');
        drawTableRow('', 'Manufacturer', profile.isManufacturer ? (profile.manufacturerDetails || 'Yes') : 'No');
        drawTableRow(
            '',
            'Scope of Supply / Service - Details',
            [profile.scopeOfSupply, profile.scopeOfServices].filter(Boolean).join(' | ') || '—',
            26
        );

        // 12. Authorized Dealers
        drawTableRow(
            '12',
            'Authorized Dealers (Certificate Attached if Applicable)',
            profile.isAuthorizedDealer ? (profile.authorizedDealerDetails || 'Yes') : 'No',
            26
        );

        // Vendor Company Seal / Stamp & Authorized Signatory Block (Spacious Box for Rubber Stamp!)
        ensureSpace(106);
        const signY = doc.y;
        const halfW = pageW / 2;
        doc.rect(left, signY, halfW, 96).fillAndStroke('#ffffff', '#94a3b8');
        doc.rect(left + halfW, signY, halfW, 96).fillAndStroke('#ffffff', '#94a3b8');

        // Subtle dashed rubber stamp circle/box guide on left side
        doc.save();
        doc.dash(3, { space: 3 });
        doc.roundedRect(left + halfW / 2 - 42, signY + 10, 84, 52, 8).strokeColor('#cbd5e1').stroke();
        doc.restore();
        doc.fillColor('#94a3b8').font('Helvetica').fontSize(8)
            .text('Company Seal / Rubber Stamp', left + 8, signY + 32, { width: halfW - 16, align: 'center' });
        doc.fillColor('#1e1b4b').font('Helvetica-Bold').fontSize(9)
            .text(`For ${profile.vendorName}`, left + 8, signY + 72, { width: halfW - 16, align: 'center' });

        // Right box: Authorized Signatory
        doc.fillColor('#374151').font('Helvetica').fontSize(8.5)
            .text(
                profile.declarationAccepted
                    ? `Digitally Declared on ${formatDisplayDate(profile.declarationAcceptedAt || profile.submittedAt)}`
                    : 'Authorized Signatory',
                left + halfW + 10,
                signY + 10,
                { width: halfW - 20, align: 'right' }
            );
        doc.fillColor('#111827').font('Helvetica-Bold').fontSize(9.5)
            .text(
                profile.authorizedSignatoryName
                    ? `${profile.authorizedSignatoryName}${profile.authorizedSignatoryDesignation ? ` (${profile.authorizedSignatoryDesignation})` : ''}`
                    : 'Authorized Signatory',
                left + halfW + 10,
                signY + 54,
                { width: halfW - 20, align: 'center' }
            );
        doc.fillColor('#3b0764').font('Helvetica-Bold').fontSize(9)
            .text('Seal and Authorized Signature', left + halfW + 10, signY + 74, { width: halfW - 20, align: 'center' });

        doc.y = signY + 96;

        // FOR OFFICE USE ONLY (Items 13 - 16 + Managing Director Seal & Sign Box)
        drawSectionBand('', 'For Office Use Only');
        drawTableRow(
            '13',
            'Particulars of Visit If Made',
            profile.officeUse?.visitDetails
                ? `${profile.officeUse.visitDetails}${profile.officeUse.visitDate ? ` (Visit Date: ${formatDisplayDate(profile.officeUse.visitDate)})` : ''}`
                : '',
            42
        );
        drawTableRow(
            '14',
            'Signature and Name of Visiting Officer',
            profile.officeUse?.visitingOfficerName
                ? `${profile.officeUse.visitingOfficerName}${profile.officeUse.visitingOfficerSignature ? ` (${profile.officeUse.visitingOfficerSignature})` : ''}`
                : '',
            36
        );
        drawSectionBand('', 'Remark & Final Approval');
        drawTableRow('', 'Admin / Office Remarks', profile.officeUse?.adminRemarks || '', 28);
        drawTableRow('15', 'Date of Approval', formatDisplayDate(profile.officeUse?.approvalDate || profile.approvedAt));
        drawTableRow(
            '16',
            'This Supplier Approved / Not Approved',
            profile.approvalStatus === 'APPROVED'
                ? `APPROVED (${profile.vendorCode || ''})`
                : (profile.officeUse?.officeDecision || String(profile.approvalStatus || '').replace(/_/g, ' '))
        );

        // Purchase Department & Managing Director Stamp / Signature Boxes
        ensureSpace(94);
        const mdY = doc.y;
        doc.rect(left, mdY, halfW, 84).fillAndStroke('#ffffff', '#94a3b8');
        doc.rect(left + halfW, mdY, halfW, 84).fillAndStroke('#ffffff', '#94a3b8');

        doc.fillColor('#6b7280').font('Helvetica').fontSize(8)
            .text('Purchase Department Stamp & Sign', left + 10, mdY + 12, { width: halfW - 20, align: 'center' });
        doc.fillColor('#1e1b4b').font('Helvetica-Bold').fontSize(9.5)
            .text('Purchase Officer / HOD', left + 10, mdY + 62, { width: halfW - 20, align: 'center' });

        doc.fillColor('#6b7280').font('Helvetica').fontSize(8)
            .text('Approving Authority Stamp & Signature', left + halfW + 10, mdY + 12, { width: halfW - 20, align: 'center' });
        doc.fillColor('#3b0764').font('Helvetica-Bold').fontSize(10)
            .text('Managing Director', left + halfW + 10, mdY + 62, { width: halfW - 20, align: 'center' });

        doc.y = mdY + 84;

        // Attached KYC Documents Sequence Index
        drawSectionBand('', 'Attached KYC & Supporting Documents Sequence');
        if (orderedDocs.length === 0) {
            drawTableRow('', 'Documents', 'No active supporting documents attached.');
        } else {
            orderedDocs.forEach((item, idx) => {
                const docType = item.documentType || item.document_type;
                const label = DOCUMENT_LABELS[docType] || docType;
                const fileName = item.originalFileName || item.original_file_name;
                const expDate = item.expiryDate || (item.expiry_date ? formatDisplayDate(item.expiry_date) : null);
                const expText = expDate && expDate !== '—' ? ` | Valid Until: ${expDate}` : '';
                drawTableRow(`${idx + 1}`, label, `${fileName}${expText}`);
            });
        }

        doc.end();
    });
};

const addNoticePage = (mergedPdf, fontBold, fontRegular, { annexureNo, docLabel, fileName, reason }) => {
    const page = mergedPdf.addPage([595.28, 841.89]);
    page.drawRectangle({ x: 36, y: 760, width: 523.28, height: 46, color: rgb(0.298, 0.114, 0.584) });
    page.drawText(`Annexure ${annexureNo}: ${docLabel}`, {
        x: 48,
        y: 786,
        size: 11.5,
        font: fontBold,
        color: rgb(1, 1, 1)
    });
    page.drawText(`File: ${fileName}`, {
        x: 48,
        y: 770,
        size: 9.5,
        font: fontRegular,
        color: rgb(0.914, 0.835, 1)
    });
    page.drawText(reason, {
        x: 48,
        y: 710,
        size: 11,
        font: fontRegular,
        color: rgb(0.45, 0.15, 0.15)
    });
};

const appendAttachedDocuments = async (baseCertBuffer, orderedDocs) => {
    if (!orderedDocs || orderedDocs.length === 0) {
        return baseCertBuffer;
    }

    const mergedPdf = await PDFLibDocument.load(baseCertBuffer);
    const fontBold = await mergedPdf.embedFont(StandardFonts.HelveticaBold);
    const fontRegular = await mergedPdf.embedFont(StandardFonts.Helvetica);
    const resolvedRoot = path.resolve(VENDOR_UPLOAD_ROOT);

    for (let i = 0; i < orderedDocs.length; i++) {
        const docItem = orderedDocs[i];
        const annexureNo = i + 1;
        const docType = docItem.documentType || docItem.document_type;
        const docLabel = DOCUMENT_LABELS[docType] || docType;
        const fileName = docItem.originalFileName || docItem.original_file_name || 'document';
        const storagePath = docItem.storagePath || docItem.storage_path;
        const mime = String(docItem.mimeType || docItem.mime_type || '').toLowerCase();

        if (!storagePath) {
            addNoticePage(mergedPdf, fontBold, fontRegular, {
                annexureNo,
                docLabel,
                fileName,
                reason: 'Document storage path is unavailable.'
            });
            continue;
        }

        const resolvedFile = path.resolve(storagePath);
        if (!resolvedFile.startsWith(resolvedRoot + path.sep) && resolvedFile !== resolvedRoot) {
            addNoticePage(mergedPdf, fontBold, fontRegular, {
                annexureNo,
                docLabel,
                fileName,
                reason: 'Skipped document due to invalid storage path.'
            });
            continue;
        }

        if (!fs.existsSync(resolvedFile)) {
            addNoticePage(mergedPdf, fontBold, fontRegular, {
                annexureNo,
                docLabel,
                fileName,
                reason: 'Attached file was not found on server storage.'
            });
            continue;
        }

        const fileBytes = fs.readFileSync(resolvedFile);
        const ext = path.extname(fileName).toLowerCase();

        try {
            if (mime === 'application/pdf' || ext === '.pdf') {
                const attachmentPdf = await PDFLibDocument.load(fileBytes, { ignoreEncryption: true });
                const copiedPages = await mergedPdf.copyPages(attachmentPdf, attachmentPdf.getPageIndices());
                copiedPages.forEach((copiedPage, pageIdx) => {
                    const { width, height } = copiedPage.getSize();
                    copiedPage.drawRectangle({
                        x: 16,
                        y: height - 24,
                        width: Math.max(200, width - 32),
                        height: 18,
                        color: rgb(0.96, 0.95, 1),
                        borderColor: rgb(0.77, 0.71, 0.99),
                        borderWidth: 0.7
                    });
                    copiedPage.drawText(
                        `Annexure ${annexureNo}: ${docLabel} (${fileName}) - Page ${pageIdx + 1}/${copiedPages.length}`,
                        {
                            x: 22,
                            y: height - 18,
                            size: 8.2,
                            font: fontBold,
                            color: rgb(0.298, 0.114, 0.584)
                        }
                    );
                    mergedPdf.addPage(copiedPage);
                });
            } else if (mime === 'image/png' || ext === '.png' || mime === 'image/jpeg' || ext === '.jpg' || ext === '.jpeg') {
                const embeddedImg = (mime === 'image/png' || ext === '.png')
                    ? await mergedPdf.embedPng(fileBytes)
                    : await mergedPdf.embedJpg(fileBytes);

                const pageWidth = 595.28;
                const pageHeight = 841.89;
                const page = mergedPdf.addPage([pageWidth, pageHeight]);

                page.drawRectangle({ x: 36, y: pageHeight - 82, width: pageWidth - 72, height: 46, color: rgb(0.298, 0.114, 0.584) });
                page.drawText(`Annexure ${annexureNo}: ${docLabel}`, {
                    x: 48,
                    y: pageHeight - 56,
                    size: 11.5,
                    font: fontBold,
                    color: rgb(1, 1, 1)
                });
                page.drawText(`File: ${fileName}`, {
                    x: 48,
                    y: pageHeight - 72,
                    size: 9.5,
                    font: fontRegular,
                    color: rgb(0.914, 0.835, 1)
                });

                const maxW = pageWidth - 72;
                const maxH = pageHeight - 134;
                const dims = embeddedImg.scaleToFit(maxW, maxH);
                const drawX = 36 + (maxW - dims.width) / 2;
                const drawY = 36 + (maxH - dims.height) / 2;

                page.drawImage(embeddedImg, {
                    x: drawX,
                    y: drawY,
                    width: dims.width,
                    height: dims.height
                });
            } else {
                addNoticePage(mergedPdf, fontBold, fontRegular, {
                    annexureNo,
                    docLabel,
                    fileName,
                    reason: `Unsupported preview format (${mime || ext || 'unknown'}).`
                });
            }
        } catch (err) {
            addNoticePage(mergedPdf, fontBold, fontRegular, {
                annexureNo,
                docLabel,
                fileName,
                reason: `Could not embed document cleanly: ${err.message}`
            });
        }
    }

    const finalBytes = await mergedPdf.save();
    return Buffer.from(finalBytes);
};

const generateVendorCertificateBuffer = async (profile, rawDocs = []) => {
    const orderedDocs = sortDocumentsInSequence(rawDocs.length > 0 ? rawDocs : (profile.documents || []));
    const baseCertBuffer = await buildBaseCertificateBuffer(profile, orderedDocs);
    return appendAttachedDocuments(baseCertBuffer, orderedDocs);
};

module.exports = {
    DOCUMENT_PRINT_SEQUENCE,
    generateVendorCertificateBuffer
};
