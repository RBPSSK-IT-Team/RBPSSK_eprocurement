require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
const { PDFDocument: PDFLibDocument } = require('pdf-lib');

const app = require('../src/app');
const db = require('../src/config/db');
const { computePanHash, encryptVendorData, decryptVendorData } = require('../src/services/encryption.service');
const { resetRateLimiters } = require('../src/middleware/rateLimit.middleware');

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

const multipartUpload = (baseUrl, urlPath, { token, documentType, expiryDate = null, filename, mimeType, buffer }) =>
    new Promise((resolve, reject) => {
        const url = new URL(urlPath, baseUrl);
        const boundary = '----SelfRegTestBoundary' + Date.now().toString(16);
        const parts = [
            Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="documentType"\r\n\r\n${documentType}\r\n`),
            ...(expiryDate
                ? [Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="expiryDate"\r\n\r\n${expiryDate}\r\n`)]
                : []),
            Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="document"; filename="${filename}"\r\nContent-Type: ${mimeType}\r\n\r\n`),
            buffer,
            Buffer.from(`\r\n--${boundary}--\r\n`)
        ];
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

    const createdSupplierIds = [];
    const createdPendingIds = [];
    const createdUserIds = [];
    const uploadedDirs = [];
    let seqBeforeReg = null;
    let seqBeforeVnd = null;
    const savedAdminLastLogin = [];

    try {
        resetRateLimiters();

        console.log('1. Testing PAN HMAC-SHA256 hash & separate AES key...');
        const h1 = computePanHash('abcde1234f');
        const h2 = computePanHash('ABCDE1234F');
        assert.strictEqual(h1, h2);
        assert.strictEqual(h1.length, 64);
        assert.strictEqual(decryptVendorData(encryptVendorData('ABCDE1234F')), 'ABCDE1234F');

        const [seqRows] = await db.query(`SELECT seq_key, last_number FROM vendor_code_sequences WHERE seq_key IN ('REG', 'VND')`);
        for (const r of seqRows) {
            if (r.seq_key === 'REG') seqBeforeReg = Number(r.last_number);
            if (r.seq_key === 'VND') seqBeforeVnd = Number(r.last_number);
        }

        const [adminRows] = await db.query(
            `SELECT user_id, username, role, supplier_id, last_login_at FROM users WHERE role = 'PURCHASE_ADMIN' AND is_active = 1 LIMIT 1`
        );
        assert.strictEqual(adminRows.length, 1, 'Expected active PURCHASE_ADMIN');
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

        const suffix = Date.now().toString().slice(-6);
        const selfEmail = `selfvendor.${suffix}@example.com`;
        const selfMobile = `9876${suffix}`;
        const selfPass = 'SelfPass@2026';

        console.log('2. Testing CAPTCHA check when enabled...');
        process.env.CAPTCHA_ENABLED = 'true';
        const captchaFail = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/public/register', {
            body: {
                vendorName: 'Test Captcha Vendor',
                contactFirstName: 'Kiran',
                mobile: selfMobile,
                email: selfEmail,
                password: selfPass
            }
        });
        assert.strictEqual(captchaFail.status, 400);
        assert.strictEqual(captchaFail.body.code, 'CAPTCHA_REQUIRED');
        process.env.CAPTCHA_ENABLED = 'false';

        console.log('3. Testing Public Vendor Self-Registration + OTP Issuance...');
        const regRes = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/public/register', {
            body: {
                vendorName: 'Sahyadri Agro Machinery Pvt Ltd',
                contactFirstName: 'Kiran',
                contactLastName: 'Patil',
                mobile: selfMobile,
                email: selfEmail,
                password: selfPass
            }
        });
        assert.strictEqual(regRes.status, 200, JSON.stringify(regRes.body));
        const pendingId = regRes.body.data.pendingId;
        createdPendingIds.push(pendingId);
        const devOtp = regRes.body.data.devPreviewOtp;
        assert.match(devOtp, /^\d{6}$/);

        // Ensure password & OTP are NOT plaintext in DB
        const [pvrRows] = await db.query(`SELECT password_hash FROM pending_vendor_registrations WHERE pending_id = ?`, [pendingId]);
        assert(!pvrRows[0].password_hash.includes(selfPass));
        const [otpRows] = await db.query(
            `SELECT otp_hash FROM verification_otps WHERE target_type = 'PENDING_VENDOR' AND target_id = ? ORDER BY otp_id DESC LIMIT 1`,
            [pendingId]
        );
        assert.notStrictEqual(otpRows[0].otp_hash, devOtp);
        assert.strictEqual(otpRows[0].otp_hash.length, 64);

        console.log('4. Testing Resend Cooldown, Wrong OTP Attempt Tracking & Valid Verification...');
        const resendEarly = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/public/resend-otp', {
            body: { email: selfEmail }
        });
        assert.strictEqual(resendEarly.status, 429);
        assert.strictEqual(resendEarly.body.code, 'OTP_COOLDOWN');

        const wrongOtpRes = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/public/verify-otp', {
            body: { email: selfEmail, otp: '000000' === devOtp ? '111111' : '000000' }
        });
        assert.strictEqual(wrongOtpRes.status, 400);
        assert.strictEqual(wrongOtpRes.body.code, 'OTP_MISMATCH');

        const verifyRes = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/public/verify-otp', {
            body: { email: selfEmail, otp: devOtp }
        });
        assert.strictEqual(verifyRes.status, 201, JSON.stringify(verifyRes.body));
        const selfSupplierId = verifyRes.body.data.supplierId;
        const regCode = verifyRes.body.data.registrationCode;
        const selfToken = verifyRes.body.data.token;
        createdSupplierIds.push(selfSupplierId);
        createdUserIds.push(verifyRes.body.data.user.userId);
        uploadedDirs.push(path.join(__dirname, '../uploads/vendors', String(selfSupplierId)));

        assert.match(regCode, /^REG-\d{5}$/);
        assert.strictEqual(verifyRes.body.data.user.vendorCode, null);
        assert.strictEqual(verifyRes.body.data.user.registrationCode, regCode);
        assert.strictEqual(verifyRes.body.data.user.registrationSource, 'SELF_REGISTERED');
        assert.strictEqual(verifyRes.body.data.user.mustChangePassword, false);
        assert.strictEqual(verifyRes.body.data.user.emailVerified, true);
        assert.strictEqual(verifyRes.body.data.user.approvalStatus, 'DRAFT');

        console.log('5. Testing Unapproved Vendor Strict Isolation (PE, WE, Dashboard, Active Suppliers)...');
        const dashBlock = await jsonRequest(baseUrl, 'GET', '/api/v1/dashboard/summary', { token: selfToken });
        assert.strictEqual(dashBlock.status, 403);

        const peBlock = await jsonRequest(baseUrl, 'GET', '/api/v1/supplier-responses/my-enquiries', { token: selfToken });
        assert.strictEqual(peBlock.status, 403);
        assert.strictEqual(peBlock.body.code, 'VENDOR_NOT_APPROVED');

        const weBlock = await jsonRequest(baseUrl, 'GET', '/api/v1/supplier-work-responses/my-enquiries', { token: selfToken });
        assert.strictEqual(weBlock.status, 403);
        assert.strictEqual(weBlock.body.code, 'VENDOR_NOT_APPROVED');

        const activeSupList = await jsonRequest(baseUrl, 'GET', '/api/v1/suppliers?activeOnly=true', { token: adminToken });
        assert.strictEqual(activeSupList.status, 200);
        assert(!activeSupList.body.data.some((s) => Number(s.supplier_id) === Number(selfSupplierId)));

        console.log('6. Testing Multi-Identifier Login (Email & REG-XXXXX)...');
        const emailLogin = await jsonRequest(baseUrl, 'POST', '/api/v1/auth/login', {
            body: { username: selfEmail.toUpperCase(), password: selfPass }
        });
        assert.strictEqual(emailLogin.status, 200);

        const regCodeLogin = await jsonRequest(baseUrl, 'POST', '/api/v1/auth/login', {
            body: { username: regCode, password: selfPass }
        });
        assert.strictEqual(regCodeLogin.status, 200);

        console.log('7. Testing Duplicate Validation (Email, Mobile +91, Admin-Initiated, GSTIN, Encrypted PAN)...');
        const dupEmailReg = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/public/register', {
            body: {
                vendorName: 'Duplicate Email Co',
                contactFirstName: 'Test',
                mobile: `9899${suffix}`,
                email: selfEmail,
                password: selfPass
            }
        });
        assert.strictEqual(dupEmailReg.status, 409);
        assert.strictEqual(dupEmailReg.body.code, 'DUPLICATE_EMAIL');

        const dupMobileReg = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/public/register', {
            body: {
                vendorName: 'Duplicate Mobile Co',
                contactFirstName: 'Test',
                mobile: `+91 ${selfMobile}`,
                email: `other.${suffix}@example.com`,
                password: selfPass
            }
        });
        assert.strictEqual(dupMobileReg.status, 409);
        assert.strictEqual(dupMobileReg.body.code, 'DUPLICATE_MOBILE');

        const adminDupEmail = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/admin/accounts', {
            token: adminToken,
            body: {
                vendorName: 'Admin Dup Email Co',
                contactFirstName: 'Test',
                mobile1: `9888${suffix}`,
                email1: selfEmail
            }
        });
        assert.strictEqual(adminDupEmail.status, 409);
        assert.strictEqual(adminDupEmail.body.code, 'DUPLICATE_EMAIL');

        // Admin-Initiated vendor creation still works cleanly (VND-XXXX)
        const adminCreateRes = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/admin/accounts', {
            token: adminToken,
            body: {
                vendorName: 'Offline Special Vendor Pvt Ltd',
                contactFirstName: 'Suresh',
                mobile1: `9811${suffix}`,
                email1: `offline.${suffix}@example.com`
            }
        });
        assert.strictEqual(adminCreateRes.status, 201, JSON.stringify(adminCreateRes.body));
        assert.match(adminCreateRes.body.data.vendorCode, /^VND-\d{4}$/);
        const offlineSupplierId = adminCreateRes.body.data.supplierId;
        createdSupplierIds.push(offlineSupplierId);
        uploadedDirs.push(path.join(__dirname, '../uploads/vendors', String(offlineSupplierId)));

        // Upload valid PDF documents & save full profile for self-registered vendor
        const tempDoc = await PDFLibDocument.create();
        const tp = tempDoc.addPage([400, 300]);
        tp.drawText('Vendor KYC Sample Document');
        const fakePdf = Buffer.from(await tempDoc.save());

        // Minimal 1x1 valid PNG buffer
        const samplePng = Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
            'base64'
        );

        for (const docType of ['PAN_CARD', 'CANCELLED_CHEQUE', 'INCORPORATION_CERTIFICATE', 'GST_CERTIFICATE']) {
            const up = await multipartUpload(baseUrl, '/api/v1/vendors/me/documents', {
                token: selfToken,
                documentType: docType,
                filename: `${docType.toLowerCase()}.pdf`,
                mimeType: 'application/pdf',
                buffer: fakePdf
            });
            assert.strictEqual(up.status, 201);
        }

        const uniqueGst = `27AAACS${suffix.slice(0, 4)}A1Z5`.slice(0, 15).toUpperCase();
        const uniquePan = `AAACS${suffix.slice(0, 4)}A`;
        const fullProfile = {
            vendorName: 'Sahyadri Agro Machinery Pvt Ltd',
            industryType: 'PRIVATE',
            yearOfEstablishment: 2015,
            commAddress: 'Plot 14, MIDC Islampur',
            commAt: 'Islampur',
            commPost: 'Islampur',
            commTaluka: 'Walwa',
            commDistrict: 'Sangli',
            commState: 'Maharashtra',
            commCountry: 'India',
            commPincode: '415409',
            worksSameAsComm: true,
            contactFirstName: 'Kiran',
            contactLastName: 'Patil',
            dob: '1988-08-10',
            mobile1: selfMobile,
            email1: selfEmail,
            gstRegistered: true,
            gstNumber: uniqueGst,
            pan: uniquePan,
            bankName: 'Bank of Maharashtra',
            bankBranch: 'Islampur',
            bankAccountType: 'CURRENT',
            bankAccountNumber: '60123456789',
            bankIfscCode: 'MAHB0000123',
            isMaterialSupplier: true,
            scopeOfSupply: 'Sugar plant spares',
            authorizedSignatoryName: 'Kiran Patil',
            authorizedSignatoryDesignation: 'Director',
            declarationAccepted: true
        };

        const submitRes = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/me/profile/submit', {
            token: selfToken,
            body: fullProfile
        });
        assert.strictEqual(submitRes.status, 200, JSON.stringify(submitRes.body));
        assert.strictEqual(submitRes.body.data.approvalStatus, 'PENDING_APPROVAL');

        // Offline vendor changes password and tries same GST / same PAN => must fail 409
        const offLogin = await jsonRequest(baseUrl, 'POST', '/api/v1/auth/login', {
            body: { username: adminCreateRes.body.data.username, password: adminCreateRes.body.data.temporaryPassword }
        });
        const offCp = await jsonRequest(baseUrl, 'POST', '/api/v1/auth/change-password', {
            token: offLogin.body.data.token,
            body: { currentPassword: adminCreateRes.body.data.temporaryPassword, newPassword: 'OfflineNew@2026' }
        });
        const offToken = offCp.body.data.token;

        const dupGstDraft = await jsonRequest(baseUrl, 'PUT', '/api/v1/vendors/me/profile/draft', {
            token: offToken,
            body: { gstRegistered: true, gstNumber: uniqueGst }
        });
        assert.strictEqual(dupGstDraft.status, 409);
        assert.strictEqual(dupGstDraft.body.code, 'DUPLICATE_GST');

        const dupPanDraft = await jsonRequest(baseUrl, 'PUT', '/api/v1/vendors/me/profile/draft', {
            token: offToken,
            body: { pan: uniquePan }
        });
        assert.strictEqual(dupPanDraft.status, 409);
        assert.strictEqual(dupPanDraft.body.code, 'DUPLICATE_PAN');

        console.log('8. Testing Reject -> Resubmit -> Atomic Approval (REG-XXXXX -> VND-XXXXX)...');
        const rejectRes = await jsonRequest(baseUrl, 'POST', `/api/v1/vendors/admin/registrations/${selfSupplierId}/reject`, {
            token: adminToken,
            body: { rejectionReason: 'Upload clearer address details' }
        });
        assert.strictEqual(rejectRes.status, 200);
        assert.strictEqual(rejectRes.body.data.approvalStatus, 'REJECTED');

        const resubmitRes = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/me/profile/submit', {
            token: selfToken,
            body: { ...fullProfile, commAddress: 'Plot 14, Sector B, MIDC Islampur' }
        });
        assert.strictEqual(resubmitRes.status, 200);
        assert.strictEqual(resubmitRes.body.data.approvalStatus, 'PENDING_APPROVAL');

        const approveRes = await jsonRequest(baseUrl, 'POST', `/api/v1/vendors/admin/registrations/${selfSupplierId}/approve`, {
            token: adminToken,
            body: {
                officeUse: {
                    visitDetails: 'Site verified',
                    visitDate: '2026-12-15',
                    visitingOfficerName: 'V. Kulkarni',
                    visitingOfficerSignature: 'V. Kulkarni',
                    adminRemarks: 'Approved self-registered vendor'
                }
            }
        });
        assert.strictEqual(approveRes.status, 200, JSON.stringify(approveRes.body));
        const approvedData = approveRes.body.data;
        assert.strictEqual(approvedData.approvalStatus, 'APPROVED');
        assert.strictEqual(approvedData.registrationCode, regCode);
        assert.match(approvedData.vendorCode, /^VND-\d{5}$/);
        assert.strictEqual(approvedData.supplierIsActive, true);

        const actions = approvedData.history.map((h) => h.action);
        assert(actions.includes('SELF_REGISTERED'));
        assert(actions.includes('EMAIL_VERIFIED'));
        assert(actions.includes('SUBMITTED'));
        assert(actions.includes('REJECTED'));
        assert(actions.includes('RESUBMITTED'));
        assert(actions.includes('CODE_ASSIGNED'));
        assert(actions.includes('APPROVED'));

        // Approved vendor can log in with Email or new VND-XXXXX and access quotation routes, but NOT dashboard
        const vndLogin = await jsonRequest(baseUrl, 'POST', '/api/v1/auth/login', {
            body: { username: approvedData.vendorCode, password: selfPass }
        });
        assert.strictEqual(vndLogin.status, 200);
        const approvedToken = vndLogin.body.data.token;

        const peAllow = await jsonRequest(baseUrl, 'GET', '/api/v1/supplier-responses/my-enquiries', { token: approvedToken });
        assert.strictEqual(peAllow.status, 200);
        const weAllow = await jsonRequest(baseUrl, 'GET', '/api/v1/supplier-work-responses/my-enquiries', { token: approvedToken });
        assert.strictEqual(weAllow.status, 200);
        const dashStillBlocked = await jsonRequest(baseUrl, 'GET', '/api/v1/dashboard/summary', { token: approvedToken });
        assert.strictEqual(dashStillBlocked.status, 403);
        const dashAdminAllowed = await jsonRequest(baseUrl, 'GET', '/api/v1/dashboard/summary', { token: adminToken });
        assert.strictEqual(dashAdminAllowed.status, 200);

        // Active suppliers list now includes newly approved vendor
        const activeAfter = await jsonRequest(baseUrl, 'GET', '/api/v1/suppliers?activeOnly=true', { token: adminToken });
        assert(activeAfter.body.data.some((s) => Number(s.supplier_id) === Number(selfSupplierId)));

        console.log('9. Testing Forgot Password & Reset Password...');
        const fpRes = await jsonRequest(baseUrl, 'POST', '/api/v1/auth/forgot-password', {
            body: { identifier: selfEmail }
        });
        assert.strictEqual(fpRes.status, 200);
        const resetOtp = fpRes.body.data.devPreviewOtp;
        assert.match(resetOtp, /^\d{6}$/);

        const nextPass = 'ResetPass@2027';
        const rpRes = await jsonRequest(baseUrl, 'POST', '/api/v1/auth/reset-password', {
            body: { identifier: selfEmail, otp: resetOtp, newPassword: nextPass }
        });
        assert.strictEqual(rpRes.status, 200);

        const oldLoginFail = await jsonRequest(baseUrl, 'POST', '/api/v1/auth/login', {
            body: { username: selfEmail, password: selfPass }
        });
        assert.strictEqual(oldLoginFail.status, 401);

        const newLoginOk = await jsonRequest(baseUrl, 'POST', '/api/v1/auth/login', {
            body: { username: approvedData.vendorCode, password: nextPass }
        });
        assert.strictEqual(newLoginOk.status, 200);
        const postResetToken = newLoginOk.body.data.token;

        console.log('10. Testing Vendor-Initiated Reopen Request -> Decline -> Approve Reopen -> Resubmit...');
        // Approved vendor requests reopen
        const reqReopenRes = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/me/profile/reopen-request', {
            token: postResetToken,
            body: { reason: 'Need to update branch IFSC and works address' }
        });
        assert.strictEqual(reqReopenRes.status, 200, JSON.stringify(reqReopenRes.body));
        assert.strictEqual(reqReopenRes.body.data.reopenRequestStatus, 'PENDING');
        assert.strictEqual(reqReopenRes.body.data.approvalStatus, 'APPROVED');

        // Duplicate reopen request must fail with 409
        const dupReqReopen = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/me/profile/reopen-request', {
            token: postResetToken,
            body: { reason: 'Duplicate reopen attempt' }
        });
        assert.strictEqual(dupReqReopen.status, 409);

        // Admin lists pending reopen requests
        const listReopenReq = await jsonRequest(
            baseUrl,
            'GET',
            '/api/v1/vendors/admin/registrations?reopenRequestStatus=PENDING',
            { token: adminToken }
        );
        assert.strictEqual(listReopenReq.status, 200);
        assert(listReopenReq.body.data.some((r) => Number(r.supplier_id) === Number(selfSupplierId)));

        // Admin declines reopen request first
        const declineReopen = await jsonRequest(
            baseUrl,
            'POST',
            `/api/v1/vendors/admin/registrations/${selfSupplierId}/reopen-request/reject`,
            { token: adminToken, body: { reviewNote: 'Please clarify updated IFSC letter' } }
        );
        assert.strictEqual(declineReopen.status, 200, JSON.stringify(declineReopen.body));
        assert.strictEqual(declineReopen.body.data.reopenRequestStatus, 'REJECTED');
        assert.strictEqual(declineReopen.body.data.approvalStatus, 'APPROVED');

        // Vendor withdraws reopen request cleanly, then re-requests
        const withdrawTempReq = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/me/profile/reopen-request', {
            token: postResetToken,
            body: { reason: 'Accidental reopen request to withdraw' }
        });
        assert.strictEqual(withdrawTempReq.status, 200);
        const withdrawDone = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/me/profile/reopen-request/withdraw', {
            token: postResetToken
        });
        assert.strictEqual(withdrawDone.status, 200, JSON.stringify(withdrawDone.body));
        assert.strictEqual(withdrawDone.body.data.reopenRequestStatus, 'NONE');
        assert(withdrawDone.body.data.history.some((h) => h.action === 'REOPEN_REQUEST_WITHDRAWN'));

        // Vendor re-requests reopen and Admin approves reopen
        const reqReopenRes2 = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/me/profile/reopen-request', {
            token: postResetToken,
            body: { reason: 'Uploading revised IFSC bank letter and new branch address' }
        });
        assert.strictEqual(reqReopenRes2.status, 200);

        const adminAlertRes = await jsonRequest(baseUrl, 'GET', '/api/v1/vendors/admin/notifications-summary', {
            token: adminToken
        });
        assert.strictEqual(adminAlertRes.status, 200);
        assert(adminAlertRes.body.data.pendingReopenRequests >= 1);

        const approveReopen = await jsonRequest(
            baseUrl,
            'POST',
            `/api/v1/vendors/admin/registrations/${selfSupplierId}/reopen`,
            { token: adminToken, body: { reopenReason: 'Approved reopen for bank update' } }
        );
        assert.strictEqual(approveReopen.status, 200, JSON.stringify(approveReopen.body));
        assert.strictEqual(approveReopen.body.data.approvalStatus, 'REOPENED');
        assert.strictEqual(approveReopen.body.data.reopenRequestStatus, 'APPROVED');

        // Quotation access & certificate PDF paused while REOPENED
        const peBlockedReopen = await jsonRequest(baseUrl, 'GET', '/api/v1/supplier-responses/my-enquiries', { token: postResetToken });
        assert.strictEqual(peBlockedReopen.status, 403);
        const certBlockedReopen = await jsonRequest(baseUrl, 'GET', '/api/v1/vendors/me/certificate/pdf', { token: postResetToken });
        assert.strictEqual(certBlockedReopen.status, 409);

        // Replace Cancelled Cheque with an expiring-soon date (5 days ahead) and edit IFSC + address, then resubmit
        const soonDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
        const replaceChequeRes = await multipartUpload(baseUrl, '/api/v1/vendors/me/documents', {
            token: postResetToken,
            documentType: 'CANCELLED_CHEQUE',
            expiryDate: soonDate,
            filename: 'updated_cancelled_cheque.pdf',
            mimeType: 'application/pdf',
            buffer: fakePdf
        });
        assert.strictEqual(replaceChequeRes.status, 201);
        assert.strictEqual(replaceChequeRes.body.data.expiryDate ? replaceChequeRes.body.data.expiryDate.slice(0, 10) : soonDate, soonDate);

        // Also attach a PNG MSME certificate to verify image embedding in Certificate PDF
        const msmePngRes = await multipartUpload(baseUrl, '/api/v1/vendors/me/documents', {
            token: postResetToken,
            documentType: 'MSME_CERTIFICATE',
            filename: 'msme_cert.png',
            mimeType: 'image/png',
            buffer: samplePng
        });
        assert.strictEqual(msmePngRes.status, 201);

        // Vendor edits and resubmits -> status returns to PENDING_APPROVAL and reopenRequestStatus resets to NONE
        const resubmitAfterReopen = await jsonRequest(baseUrl, 'POST', '/api/v1/vendors/me/profile/submit', {
            token: postResetToken,
            body: {
                ...fullProfile,
                commAddress: 'Plot 21, MIDC Islampur',
                bankIfscCode: 'MAHB0000999',
                declarationAccepted: true
            }
        });
        assert.strictEqual(resubmitAfterReopen.status, 200, JSON.stringify(resubmitAfterReopen.body));
        assert.strictEqual(resubmitAfterReopen.body.data.approvalStatus, 'PENDING_APPROVAL');
        assert.strictEqual(resubmitAfterReopen.body.data.reopenRequestStatus, 'NONE');

        // Admin inspects detail: recentChanges must highlight exact field & document updates
        const adminDiffReview = await jsonRequest(
            baseUrl,
            'GET',
            `/api/v1/vendors/admin/registrations/${selfSupplierId}`,
            { token: adminToken }
        );
        assert.strictEqual(adminDiffReview.status, 200);
        const rc = adminDiffReview.body.data.recentChanges;
        assert(rc && rc.hasChanges === true);
        assert.strictEqual(rc.isPreviouslyApprovedUpdate, true);
        assert(rc.fieldChanges.some((c) => c.field === 'comm_address' && c.currentValue === 'Plot 21, MIDC Islampur'));
        assert(rc.fieldChanges.some((c) => c.field === 'bank_ifsc_code' && c.currentValue === 'MAHB0000999'));
        assert(rc.documentChanges.some((d) => d.documentType === 'CANCELLED_CHEQUE' && d.changeType === 'REPLACED'));

        // Verify vendor_profile_change_logs DB rows & API response record exact changes + timestamps
        const [dbChangeRows] = await db.query(
            `SELECT field_name, change_source, previous_value, new_value, changed_at
             FROM vendor_profile_change_logs
             WHERE supplier_id = ?
             ORDER BY changed_at DESC, change_id DESC`,
            [selfSupplierId]
        );
        assert(dbChangeRows.length > 0);
        assert(dbChangeRows.some((r) => r.field_name === 'comm_address' && r.new_value === 'Plot 21, MIDC Islampur' && r.changed_at));
        assert(dbChangeRows.some((r) => r.field_name === 'bank_ifsc_code' && r.new_value === 'MAHB0000999'));
        assert(dbChangeRows.some((r) => r.field_name === 'CANCELLED_CHEQUE' && r.change_source === 'DOCUMENT_REPLACED' && r.new_value === 'updated_cancelled_cheque.pdf'));
        assert(Array.isArray(adminDiffReview.body.data.changeLogs) && adminDiffReview.body.data.changeLogs.length === dbChangeRows.length);

        // Streamlined update approval: Admin approves updated changes with remarks only (preserves inspection on file)
        const quickReapprove = await jsonRequest(
            baseUrl,
            'POST',
            `/api/v1/vendors/admin/registrations/${selfSupplierId}/approve`,
            { token: adminToken, body: { officeUse: { adminRemarks: 'Verified updated IFSC, address & cheque' } } }
        );
        assert.strictEqual(quickReapprove.status, 200, JSON.stringify(quickReapprove.body));
        assert.strictEqual(quickReapprove.body.data.approvalStatus, 'APPROVED');
        assert.strictEqual(quickReapprove.body.data.vendorCode, approvedData.vendorCode);

        // Quotation access is restored after Admin approves updated details
        const peRestored = await jsonRequest(baseUrl, 'GET', '/api/v1/supplier-responses/my-enquiries', { token: postResetToken });
        assert.strictEqual(peRestored.status, 200);

        console.log('11. Testing Document Expiry Alert, CSV Change Log Export & Approved Vendor Certificate PDF...');
        const alertsWithExpiry = await jsonRequest(baseUrl, 'GET', '/api/v1/vendors/admin/notifications-summary', { token: adminToken });
        assert.strictEqual(alertsWithExpiry.status, 200);
        assert(alertsWithExpiry.body.data.expiringDocuments >= 1);

        const chequeWithExpiry = quickReapprove.body.data.documents.find((d) => d.documentType === 'CANCELLED_CHEQUE');
        assert(chequeWithExpiry && chequeWithExpiry.expiryStatus === 'EXPIRING_SOON');

        const csvRes = await jsonRequest(
            baseUrl,
            'GET',
            `/api/v1/vendors/admin/registrations/${selfSupplierId}/change-logs/export`,
            { token: adminToken }
        );
        assert.strictEqual(csvRes.status, 200);
        assert(String(csvRes.headers['content-type'] || '').includes('text/csv'));
        const csvText = csvRes.body.toString('utf8');
        assert(csvText.includes('comm_address') && csvText.includes('MAHB0000999'));

        const vendorCertRes = await jsonRequest(baseUrl, 'GET', '/api/v1/vendors/me/certificate/pdf', { token: postResetToken });
        assert.strictEqual(vendorCertRes.status, 200);
        assert(String(vendorCertRes.headers['content-type'] || '').includes('application/pdf'));
        assert.strictEqual(vendorCertRes.body.slice(0, 5).toString('utf8'), '%PDF-');

        // Verify Certificate PDF includes base page + all 5 sequential attached documents (PDFs + PNG)
        const parsedMergedCert = await PDFLibDocument.load(vendorCertRes.body);
        assert(
            parsedMergedCert.getPageCount() >= 6,
            `Expected base certificate + 5 attached documents (>= 6 pages), got ${parsedMergedCert.getPageCount()}`
        );

        const adminCertRes = await jsonRequest(
            baseUrl,
            'GET',
            `/api/v1/vendors/admin/registrations/${selfSupplierId}/certificate/pdf`,
            { token: adminToken }
        );
        assert.strictEqual(adminCertRes.status, 200);
        assert.strictEqual(adminCertRes.body.slice(0, 5).toString('utf8'), '%PDF-');

        const reopenActions = quickReapprove.body.data.history.map((h) => h.action);
        assert(reopenActions.includes('REOPEN_REQUESTED'));
        assert(reopenActions.includes('REOPEN_REQUEST_REJECTED'));
        assert(reopenActions.includes('REOPEN_REQUEST_WITHDRAWN'));
        assert(reopenActions.includes('REOPENED_FOR_UPDATE'));

        console.log('ALL SELF-REGISTRATION, SECURITY, APPROVAL, REOPEN DIFF, CSV, PDF & EXPIRY TESTS PASSED!');
    } finally {
        if (createdPendingIds.length > 0) {
            await db.query(
                `DELETE FROM verification_otps WHERE target_type = 'PENDING_VENDOR' AND target_id IN (${createdPendingIds.map(() => '?').join(',')})`,
                createdPendingIds
            );
            await db.query(
                `DELETE FROM pending_vendor_registrations WHERE pending_id IN (${createdPendingIds.map(() => '?').join(',')})`,
                createdPendingIds
            );
        }
        if (createdUserIds.length > 0) {
            await db.query(
                `DELETE FROM verification_otps WHERE target_type = 'USER' AND target_id IN (${createdUserIds.map(() => '?').join(',')})`,
                createdUserIds
            );
        }
        for (const sid of createdSupplierIds) {
            await db.query(`DELETE FROM vendor_documents WHERE supplier_id = ?`, [sid]);
            await db.query(`DELETE FROM vendor_profile_history WHERE supplier_id = ?`, [sid]);
            await db.query(`DELETE FROM vendor_profiles WHERE supplier_id = ?`, [sid]);
            await db.query(`DELETE FROM users WHERE supplier_id = ?`, [sid]);
            await db.query(`DELETE FROM suppliers WHERE supplier_id = ?`, [sid]);
        }
        if (seqBeforeReg !== null) {
            await db.query(`UPDATE vendor_code_sequences SET last_number = ? WHERE seq_key = 'REG'`, [seqBeforeReg]);
        }
        if (seqBeforeVnd !== null) {
            await db.query(`UPDATE vendor_code_sequences SET last_number = ? WHERE seq_key = 'VND'`, [seqBeforeVnd]);
        }
        for (const a of savedAdminLastLogin) {
            await db.query(`UPDATE users SET last_login_at = ? WHERE user_id = ?`, [a.last_login_at, a.user_id]);
        }
        for (const dir of uploadedDirs) {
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
