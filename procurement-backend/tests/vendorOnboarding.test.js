require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/db');
const {
    encryptVendorData,
    decryptVendorData,
    decrypt
} = require('../src/services/encryption.service');
const emailService = require('../src/services/email.service');
const chairmanComparativeService = require('../src/services/chairmanComparative.service');
const chairmanWorkComparativeService = require('../src/services/chairmanWorkComparative.service');
const chairmanEnquiryService = require('../src/services/chairmanEnquiry.service');

const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = process.env.TEST_ADMIN_PASSWORD || 'admin';

const jsonRequest = (baseUrl, method, urlPath, { token, body } = {}) =>
    new Promise((resolve, reject) => {
        const url = new URL(urlPath, baseUrl);
        const payload = body !== undefined ? JSON.stringify(body) : null;
        const req = http.request(
            {
                hostname: url.hostname,
                port: url.port,
                path: url.pathname + url.search,
                method,
                headers: {
                    ...(token ? { Authorization: `Bearer ${token}` } : {}),
                    ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {})
                }
            },
            (res) => {
                const chunks = [];
                res.on('data', (c) => chunks.push(c));
                res.on('end', () => {
                    const raw = Buffer.concat(chunks);
                    const contentType = res.headers['content-type'] || '';
                    if (contentType.includes('application/json')) {
                        try {
                            resolve({ status: res.statusCode, headers: res.headers, body: JSON.parse(raw.toString('utf8')) });
                        } catch {
                            resolve({ status: res.statusCode, headers: res.headers, body: raw.toString('utf8') });
                        }
                    } else {
                        resolve({ status: res.statusCode, headers: res.headers, body: raw });
                    }
                });
            }
        );
        req.on('error', reject);
        if (payload) req.write(payload);
        req.end();
    });

const multipartUpload = (baseUrl, urlPath, { token, documentType, filename, mimeType, buffer }) =>
    new Promise((resolve, reject) => {
        const url = new URL(urlPath, baseUrl);
        const boundary = '----VendorTestBoundary' + Date.now().toString(16);
        const parts = [];
        parts.push(Buffer.from(
            `--${boundary}\r\nContent-Disposition: form-data; name="documentType"\r\n\r\n${documentType}\r\n`
        ));
        parts.push(Buffer.from(
            `--${boundary}\r\nContent-Disposition: form-data; name="document"; filename="${filename}"\r\nContent-Type: ${mimeType}\r\n\r\n`
        ));
        parts.push(buffer);
        parts.push(Buffer.from(`\r\n--${boundary}--\r\n`));
        const payload = Buffer.concat(parts);

        const req = http.request(
            {
                hostname: url.hostname,
                port: url.port,
                path: url.pathname,
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': `multipart/form-data; boundary=${boundary}`,
                    'Content-Length': payload.length
                }
            },
            (res) => {
                const chunks = [];
                res.on('data', (c) => chunks.push(c));
                res.on('end', () => {
                    const text = Buffer.concat(chunks).toString('utf8');
                    try {
                        resolve({ status: res.statusCode, body: JSON.parse(text) });
                    } catch {
                        resolve({ status: res.statusCode, body: text });
                    }
                });
            }
        );
        req.on('error', reject);
        req.write(payload);
        req.end();
    });

const run = async () => {
    const server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    let createdSupplierId = null;
    let seqBefore = null;
    const savedAdminLastLogin = [];
    const uploadedDirToClean = [];

    try {
        console.log('1. Testing separate AES-256-GCM key isolation...');
        const encPan = encryptVendorData('ABCDE1234F');
        assert.strictEqual(decryptVendorData(encPan), 'ABCDE1234F');
        assert.throws(() => decrypt(encPan), /Unsupported state|unable to authenticate|Encrypted/i);

        console.log('2. Testing Nodemailer graceful fallback when SMTP not configured...');
        assert.strictEqual(emailService.isSmtpConfigured(), false);
        const mailRes = await emailService.sendVendorCredentialsEmail({
            to: 'test@example.com',
            vendorName: 'Test Vendor',
            vendorCode: 'VND-0001',
            username: 'VND-0001',
            temporaryPassword: 'TempPass1!'
        });
        assert.strictEqual(mailRes.skipped, true);
        assert.strictEqual(mailRes.sent, false);

        console.log('3. Saving pre-test sequence & logging in as PURCHASE_ADMIN...');
        const [seqRows] = await db.query(`SELECT last_number FROM vendor_code_sequences WHERE seq_key = 'VND'`);
        seqBefore = Number(seqRows[0]?.last_number || 0);

        const [adminRows] = await db.query(
            `SELECT user_id, username, role, supplier_id, last_login_at FROM users WHERE role = 'PURCHASE_ADMIN' AND is_active = 1 LIMIT 1`
        );
        assert(adminRows.length === 1, 'Expected PURCHASE_ADMIN user');
        savedAdminLastLogin.push(adminRows[0]);

        const adminToken = jwt.sign(
            {
                userId: adminRows[0].user_id,
                username: adminRows[0].username,
                role: adminRows[0].role,
                supplierId: adminRows[0].supplier_id,
                mustChangePassword: false
            },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        console.log('4. Testing Admin Vendor Account Creation & VND-XXXX code generation...');
        const createRes = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/admin/accounts', {
            token: adminToken,
            body: {
                vendorName: 'Test Precision Engineering Pvt Ltd',
                contactFirstName: 'Amit',
                contactMiddleName: 'Ramesh',
                contactLastName: 'Deshmukh',
                mobile1: '9876501234',
                email1: 'amit.testvendor@example.com'
            }
        });
        assert.strictEqual(createRes.status, 201, JSON.stringify(createRes.body));
        const created = createRes.body.data;
        createdSupplierId = created.supplierId;
        uploadedDirToClean.push(path.join(__dirname, '../uploads/vendors', String(createdSupplierId)));

        assert.match(created.vendorCode, /^VND-\d{4}$/);
        assert.strictEqual(created.username, created.vendorCode);
        assert.strictEqual(created.mustChangePassword, true);
        assert.strictEqual(created.approvalStatus, 'DRAFT');
        assert(created.temporaryPassword && created.temporaryPassword.length >= 8);

        console.log('5. Testing Vendor First Login & Forced Password Change...');
        const firstLogin = await jsonRequest(baseUrl, 'POST', '/api/v1/auth/login', {
            body: { username: created.username, password: created.temporaryPassword }
        });
        assert.strictEqual(firstLogin.status, 200);
        assert.strictEqual(firstLogin.body.data.user.mustChangePassword, true);
        const tempToken = firstLogin.body.data.token;

        const blockedProfile = await jsonRequest(baseUrl, 'GET', '/api/v1/vendors/me/profile', { token: tempToken });
        assert.strictEqual(blockedProfile.status, 403);
        assert.strictEqual(blockedProfile.body.code, 'PASSWORD_CHANGE_REQUIRED');

        const blockedQuoteBeforePwd = await jsonRequest(baseUrl, 'GET', '/api/v1/supplier-responses/my-enquiries', { token: tempToken });
        assert.strictEqual(blockedQuoteBeforePwd.status, 403);

        const newVendorPass = 'VendorNew@2026';
        const cpRes = await jsonRequest(baseUrl, 'POST', '/api/v1/auth/change-password', {
            token: tempToken,
            body: { currentPassword: created.temporaryPassword, newPassword: newVendorPass }
        });
        assert.strictEqual(cpRes.status, 200, JSON.stringify(cpRes.body));
        assert.strictEqual(cpRes.body.data.user.mustChangePassword, false);
        const vendorToken = cpRes.body.data.token;

        const oldLogin = await jsonRequest(baseUrl, 'POST', '/api/v1/auth/login', {
            body: { username: created.username, password: created.temporaryPassword }
        });
        assert.strictEqual(oldLogin.status, 401);

        console.log('6. Testing Unapproved Vendor Blocked from PE/WE Quotation APIs...');
        const peDraftBlock = await jsonRequest(baseUrl, 'GET', '/api/v1/supplier-responses/my-enquiries', { token: vendorToken });
        assert.strictEqual(peDraftBlock.status, 403);
        const weDraftBlock = await jsonRequest(baseUrl, 'GET', '/api/v1/supplier-work-responses/my-enquiries', { token: vendorToken });
        assert.strictEqual(weDraftBlock.status, 403);

        console.log('7. Testing Document Upload Validation (PDF/JPG/PNG, 5MB limit) & Conditional Docs...');
        const badType = await multipartUpload(baseUrl, '/api/v1/vendors/me/documents', {
            token: vendorToken,
            documentType: 'PAN_CARD',
            filename: 'malicious.txt',
            mimeType: 'text/plain',
            buffer: Buffer.from('hello')
        });
        assert.strictEqual(badType.status, 400);

        const oversized = await multipartUpload(baseUrl, '/api/v1/vendors/me/documents', {
            token: vendorToken,
            documentType: 'PAN_CARD',
            filename: 'huge.pdf',
            mimeType: 'application/pdf',
            buffer: Buffer.alloc(5 * 1024 * 1024 + 64, 0x25)
        });
        assert.strictEqual(oversized.status, 400);

        const fakePdf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF');
        const fakePng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
        const fakeJpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);

        const upPan1 = await multipartUpload(baseUrl, '/api/v1/vendors/me/documents', {
            token: vendorToken, documentType: 'PAN_CARD', filename: 'pan1.pdf', mimeType: 'application/pdf', buffer: fakePdf
        });
        assert.strictEqual(upPan1.status, 201);

        // Replace PAN card to test replacement history
        const upPan2 = await multipartUpload(baseUrl, '/api/v1/vendors/me/documents', {
            token: vendorToken, documentType: 'PAN_CARD', filename: 'pan2.png', mimeType: 'image/png', buffer: fakePng
        });
        assert.strictEqual(upPan2.status, 201);

        const upCheque = await multipartUpload(baseUrl, '/api/v1/vendors/me/documents', {
            token: vendorToken, documentType: 'CANCELLED_CHEQUE', filename: 'cheque.jpg', mimeType: 'image/jpeg', buffer: fakeJpg
        });
        assert.strictEqual(upCheque.status, 201);

        const upIncorp = await multipartUpload(baseUrl, '/api/v1/vendors/me/documents', {
            token: vendorToken, documentType: 'INCORPORATION_CERTIFICATE', filename: 'incorp.pdf', mimeType: 'application/pdf', buffer: fakePdf
        });
        assert.strictEqual(upIncorp.status, 201);

        const upGst = await multipartUpload(baseUrl, '/api/v1/vendors/me/documents', {
            token: vendorToken, documentType: 'GST_CERTIFICATE', filename: 'gst.pdf', mimeType: 'application/pdf', buffer: fakePdf
        });
        assert.strictEqual(upGst.status, 201);

        console.log('8. Testing Complete PDF Fields Draft Save & Conditional Validation...');
        const fullProfilePayload = {
            vendorName: 'Test Precision Engineering Pvt Ltd',
            industryType: 'CO_OPERATIVE',
            yearOfEstablishment: 2010,
            commAddress: 'Plot 42, MIDC Kupwad',
            commAt: 'Kupwad',
            commPost: 'Kupwad MIDC',
            commTaluka: 'Miraj',
            commDistrict: 'Sangli',
            commState: 'Maharashtra',
            commCountry: 'India',
            commPincode: '416436',
            worksSameAsComm: true,
            contactFirstName: 'Amit',
            contactMiddleName: 'Ramesh',
            contactLastName: 'Deshmukh',
            dob: '1985-05-15',
            landline1: '0233-2644111',
            landline2: '0233-2644222',
            fax: '0233-2644333',
            mobile1: '9876501234',
            mobile2: '9876505678',
            website: 'https://precision-test.example.com',
            email1: 'amit.testvendor@example.com',
            email2: 'sales.testvendor@example.com',
            gstRegistered: true,
            gstNumber: '27AABCU9603R1ZM',
            pan: 'AABCU9603R',
            weeklyOff: 'Sunday',
            officeWorkingTime: '09:30 AM - 06:00 PM',
            bankName: 'State Bank of India',
            bankBranch: 'Sangli MIDC',
            bankAccountType: 'CURRENT',
            bankAccountNumber: '301234567890',
            bankIfscCode: 'SBIN0004321',
            bankBranchCode: '004321',
            bankSwiftCode: 'SBININBB123',
            isMaterialSupplier: true,
            materialSupplierDetails: 'Electrical panels and switchgear',
            isServiceSupplier: true,
            serviceSupplierDetails: 'VFD annual servicing',
            isManufacturer: true,
            manufacturerDetails: 'ISO 9001 facility',
            isAuthorizedDealer: true,
            authorizedDealerDetails: 'Authorized Dealer for L&T Switchgear',
            scopeOfSupply: 'LT Switchgear, Starters, Relays',
            scopeOfServices: 'Installation, Testing & Commissioning',
            authorizedSignatoryName: 'Amit R. Deshmukh',
            authorizedSignatoryDesignation: 'Managing Director',
            declarationAccepted: true
        };

        const draftRes = await jsonRequest(baseUrl, 'PUT', '/api/v1/vendors/me/profile/draft', {
            token: vendorToken,
            body: fullProfilePayload
        });
        assert.strictEqual(draftRes.status, 200, JSON.stringify(draftRes.body));
        assert.strictEqual(draftRes.body.data.worksDistrict, 'Sangli');
        assert.strictEqual(draftRes.body.data.pan, 'AABCU9603R');

        // Submit without AUTHORIZED_DEALER_CERTIFICATE while isAuthorizedDealer=true => must fail
        const submitMissingDealerCert = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/me/profile/submit', {
            token: vendorToken,
            body: {}
        });
        assert.strictEqual(submitMissingDealerCert.status, 400);
        assert(submitMissingDealerCert.body.message.includes('Authorized Dealer Certificate'));

        // Upload AUTHORIZED_DEALER_CERTIFICATE and submit => must succeed
        const upDealer = await multipartUpload(baseUrl, '/api/v1/vendors/me/documents', {
            token: vendorToken, documentType: 'AUTHORIZED_DEALER_CERTIFICATE', filename: 'dealer.pdf', mimeType: 'application/pdf', buffer: fakePdf
        });
        assert.strictEqual(upDealer.status, 201);

        const submitRes = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/me/profile/submit', {
            token: vendorToken,
            body: fullProfilePayload
        });
        assert.strictEqual(submitRes.status, 200, JSON.stringify(submitRes.body));
        assert.strictEqual(submitRes.body.data.approvalStatus, 'PENDING_APPROVAL');

        // Profile must be locked while PENDING_APPROVAL
        const lockedEdit = await jsonRequest(baseUrl, 'PUT', '/api/v1/vendors/me/profile/draft', {
            token: vendorToken,
            body: { weeklyOff: 'Monday' }
        });
        assert.strictEqual(lockedEdit.status, 409);

        console.log('9. Testing Encrypted DB Storage & History Snapshots...');
        const [dbProf] = await db.query(
            `SELECT encrypted_pan, encrypted_dob, encrypted_bank_account_number FROM vendor_profiles WHERE supplier_id = ?`,
            [createdSupplierId]
        );
        assert(!dbProf[0].encrypted_pan.includes('AABCU9603R'));
        assert(!dbProf[0].encrypted_dob.includes('1985-05-15'));
        assert(!dbProf[0].encrypted_bank_account_number.includes('301234567890'));

        const [histRows] = await db.query(
            `SELECT action, profile_snapshot FROM vendor_profile_history WHERE supplier_id = ? ORDER BY history_id ASC`,
            [createdSupplierId]
        );
        const actions = histRows.map((h) => h.action);
        assert(actions.includes('ACCOUNT_CREATED'));
        assert(actions.includes('DOCUMENT_UPLOADED'));
        assert(actions.includes('DOCUMENT_REPLACED'));
        assert(actions.includes('DRAFT_SAVED'));
        assert(actions.includes('SUBMITTED'));
        for (const h of histRows) {
            const snapObj = typeof h.profile_snapshot === 'string' ? JSON.parse(h.profile_snapshot) : h.profile_snapshot;
            assert.strictEqual(snapObj.pan, undefined, 'History snapshot must not have plaintext pan key');
            assert.strictEqual(snapObj.dob, undefined, 'History snapshot must not have plaintext dob key');
            assert.strictEqual(snapObj.bankAccountNumber, undefined, 'History snapshot must not have plaintext bankAccountNumber key');
            if (snapObj.encrypted_pan) {
                assert.strictEqual(decryptVendorData(snapObj.encrypted_pan), 'AABCU9603R');
            }
            if (snapObj.encrypted_dob) {
                assert.strictEqual(decryptVendorData(snapObj.encrypted_dob), '1985-05-15');
            }
            if (snapObj.encrypted_bank_account_number) {
                assert.strictEqual(decryptVendorData(snapObj.encrypted_bank_account_number), '301234567890');
            }
        }

        console.log('10. Testing Admin Review, Reject (Mandatory Reason), Resubmit & Approve...');
        const adminDetail = await jsonRequest(baseUrl, 'GET', `/api/v1/vendors/admin/registrations/${createdSupplierId}`, {
            token: adminToken
        });
        assert.strictEqual(adminDetail.status, 200);
        assert.strictEqual(adminDetail.body.data.pan, 'AABCU9603R');
        assert.strictEqual(adminDetail.body.data.bankAccountNumber, '301234567890');

        const docDownload = await jsonRequest(baseUrl, 'GET', `/api/v1/vendors/admin/documents/${upDealer.body.data.documentId}/download`, {
            token: adminToken
        });
        assert.strictEqual(docDownload.status, 200);

        const rejectNoReason = await jsonRequest(baseUrl, 'POST', `/api/v1/vendors/admin/registrations/${createdSupplierId}/reject`, {
            token: adminToken,
            body: {}
        });
        assert.strictEqual(rejectNoReason.status, 400);

        const rejectOk = await jsonRequest(baseUrl, 'POST', `/api/v1/vendors/admin/registrations/${createdSupplierId}/reject`, {
            token: adminToken,
            body: { rejectionReason: 'Please clarify Works Address separately' }
        });
        assert.strictEqual(rejectOk.status, 200);
        assert.strictEqual(rejectOk.body.data.approvalStatus, 'REJECTED');

        // Rejected vendor cannot access quotations
        const peRejectBlock = await jsonRequest(baseUrl, 'GET', '/api/v1/supplier-responses/my-enquiries', { token: vendorToken });
        assert.strictEqual(peRejectBlock.status, 403);

        // Resubmit
        const resubmitRes = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/me/profile/submit', {
            token: vendorToken,
            body: {
                ...fullProfilePayload,
                worksSameAsComm: false,
                worksAddress: 'Unit 2, MIDC Islampur',
                worksAt: 'Islampur',
                worksPost: 'Islampur',
                worksTaluka: 'Walwa',
                worksDistrict: 'Sangli',
                worksState: 'Maharashtra',
                worksCountry: 'India',
                worksPincode: '415409'
            }
        });
        assert.strictEqual(resubmitRes.status, 200);
        assert.strictEqual(resubmitRes.body.data.approvalStatus, 'PENDING_APPROVAL');

        // Approve with Original PDF Office Use Details
        const approveRes = await jsonRequest(baseUrl, 'POST', `/api/v1/vendors/admin/registrations/${createdSupplierId}/approve`, {
            token: adminToken,
            body: {
                officeUse: {
                    visitDetails: 'Factory and machinery verified in person',
                    visitDate: '2026-12-10',
                    visitingOfficerName: 'S. K. Kulkarni',
                    visitingOfficerSignature: 'S. K. Kulkarni',
                    adminRemarks: 'All documents and plant capacity verified.',
                    approvalDate: '2026-12-11'
                }
            }
        });
        assert.strictEqual(approveRes.status, 200, JSON.stringify(approveRes.body));
        assert.strictEqual(approveRes.body.data.approvalStatus, 'APPROVED');
        assert.strictEqual(approveRes.body.data.officeUse.officeDecision, 'APPROVED');

        // Verify supplier master synchronization
        const [supSync] = await db.query(
            `SELECT supplier_name, city, state, pincode, contact_person, phone, email, gst_number, is_active FROM suppliers WHERE supplier_id = ?`,
            [createdSupplierId]
        );
        assert.strictEqual(supSync[0].is_active, 1);
        assert.strictEqual(supSync[0].gst_number, '27AABCU9603R1ZM');
        assert.strictEqual(supSync[0].contact_person, 'Amit Ramesh Deshmukh');

        // Approved vendor can access PE & WE quotation APIs
        const peApproved = await jsonRequest(baseUrl, 'GET', '/api/v1/supplier-responses/my-enquiries', { token: vendorToken });
        assert.strictEqual(peApproved.status, 200);
        const weApproved = await jsonRequest(baseUrl, 'GET', '/api/v1/supplier-work-responses/my-enquiries', { token: vendorToken });
        assert.strictEqual(weApproved.status, 200);

        console.log('11. Testing Reopen for Update, History Versioning & Reapproval...');
        const reopenNoReason = await jsonRequest(baseUrl, 'POST', `/api/v1/vendors/admin/registrations/${createdSupplierId}/reopen`, {
            token: adminToken,
            body: {}
        });
        assert.strictEqual(reopenNoReason.status, 400);

        const reopenOk = await jsonRequest(baseUrl, 'POST', `/api/v1/vendors/admin/registrations/${createdSupplierId}/reopen`, {
            token: adminToken,
            body: { reopenReason: 'Update company name after ROC change' }
        });
        assert.strictEqual(reopenOk.status, 200);
        assert.strictEqual(reopenOk.body.data.approvalStatus, 'REOPENED');
        assert.strictEqual(reopenOk.body.data.profileVersion, 2);

        // Reopened vendor is blocked from quotations until reapproved
        const peReopenBlock = await jsonRequest(baseUrl, 'GET', '/api/v1/supplier-responses/my-enquiries', { token: vendorToken });
        assert.strictEqual(peReopenBlock.status, 403);

        // Vendor edits & resubmits -> Admin reapproves
        const resubmitV2 = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/me/profile/submit', {
            token: vendorToken,
            body: {
                vendorName: 'Test Precision Engineering Global Pvt Ltd',
                declarationAccepted: true
            }
        });
        assert.strictEqual(resubmitV2.status, 200);

        const reapprove = await jsonRequest(baseUrl, 'POST', `/api/v1/vendors/admin/registrations/${createdSupplierId}/approve`, {
            token: adminToken,
            body: {
                officeUse: {
                    visitDetails: 'ROC name change certificate verified',
                    visitDate: '2026-12-11',
                    visitingOfficerName: 'S. K. Kulkarni',
                    visitingOfficerSignature: 'S. K. Kulkarni',
                    adminRemarks: 'Approved updated company name.',
                    approvalDate: '2026-12-11'
                }
            }
        });
        assert.strictEqual(reapprove.status, 200);
        assert.strictEqual(reapprove.body.data.vendorName, 'Test Precision Engineering Global Pvt Ltd');

        const [supAfterV2] = await db.query(`SELECT supplier_name FROM suppliers WHERE supplier_id = ?`, [createdSupplierId]);
        assert.strictEqual(supAfterV2[0].supplier_name, 'Test Precision Engineering Global Pvt Ltd');

        console.log('12. Testing Legacy Backfill (APPROVED LEGACY), Forced Password Change & PE/WE Regression...');
        const [legacyRows] = await db.query(
            `SELECT s.supplier_id, s.supplier_code, vp.approval_status, vp.approval_type, u.user_id, u.username, u.role, u.must_change_password
             FROM suppliers s
             INNER JOIN vendor_profiles vp ON vp.supplier_id = s.supplier_id
             INNER JOIN users u ON u.supplier_id = s.supplier_id AND u.role = 'SUPPLIER'
             WHERE s.supplier_id IN (1, 3)
             ORDER BY s.supplier_id ASC`
        );
        assert.strictEqual(legacyRows.length, 2);
        assert.strictEqual(legacyRows[0].approval_status, 'APPROVED');
        assert.strictEqual(legacyRows[0].approval_type, 'LEGACY');
        assert.strictEqual(legacyRows[0].must_change_password, 1);
        assert.strictEqual(legacyRows[1].approval_status, 'APPROVED');
        assert.strictEqual(legacyRows[1].approval_type, 'LEGACY');
        assert.strictEqual(legacyRows[1].must_change_password, 1);

        // Verify legacy vendor cannot access quotation APIs until password is changed
        const legacyTempToken = jwt.sign(
            {
                userId: legacyRows[0].user_id,
                username: legacyRows[0].username,
                role: legacyRows[0].role,
                supplierId: legacyRows[0].supplier_id,
                mustChangePassword: true
            },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );
        const legacyBlockedQuote = await jsonRequest(baseUrl, 'GET', '/api/v1/supplier-responses/my-enquiries', { token: legacyTempToken });
        assert.strictEqual(legacyBlockedQuote.status, 403);
        assert.strictEqual(legacyBlockedQuote.body.code, 'PASSWORD_CHANGE_REQUIRED');

        // Verify assertVendorApproved allows APPROVED (LEGACY) suppliers
        const vendorOnboardingService = require('../src/services/vendorOnboarding.service');
        assert.strictEqual(await vendorOnboardingService.assertVendorApproved(1), true);
        assert.strictEqual(await vendorOnboardingService.assertVendorApproved(3), true);

        // Existing PE & WE comparative + decryption services still work cleanly
        const peComp = await chairmanComparativeService.getComparative(1, 1);
        assert(peComp.suppliers.length >= 1, 'PE comparative should return submitted suppliers');
        const peDecrypted = await chairmanEnquiryService.decryptSupplierResponseForChairman(1, 1);
        assert.strictEqual(peDecrypted.summary.encrypted, false);
        const weComp = await chairmanWorkComparativeService.getWorkComparative({ meetingId: 1, workEnquiryId: 1 });
        assert(weComp.suppliers.length >= 1, 'WE comparative should return submitted suppliers');

        console.log('ALL VENDOR ONBOARDING & PE/WE REGRESSION TESTS PASSED!');
    } finally {
        // Clean up ONLY test records created during this run
        if (createdSupplierId) {
            await db.query(`DELETE FROM vendor_documents WHERE supplier_id = ?`, [createdSupplierId]);
            await db.query(`DELETE FROM vendor_profile_history WHERE supplier_id = ?`, [createdSupplierId]);
            await db.query(`DELETE FROM vendor_profiles WHERE supplier_id = ?`, [createdSupplierId]);
            await db.query(`DELETE FROM users WHERE supplier_id = ?`, [createdSupplierId]);
            await db.query(`DELETE FROM suppliers WHERE supplier_id = ?`, [createdSupplierId]);
        }
        if (seqBefore !== null) {
            await db.query(`UPDATE vendor_code_sequences SET last_number = ? WHERE seq_key = 'VND'`, [seqBefore]);
        }
        for (const a of savedAdminLastLogin) {
            await db.query(`UPDATE users SET last_login_at = ? WHERE user_id = ?`, [a.last_login_at, a.user_id]);
        }
        for (const dir of uploadedDirToClean) {
            if (fs.existsSync(dir)) {
                fs.rmSync(dir, { recursive: true, force: true });
            }
        }
        server.close();
        await db.end();
    }
};

run().catch((err) => {
    console.error('TEST FAILED:', err);
    process.exit(1);
});
