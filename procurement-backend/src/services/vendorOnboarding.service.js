const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../config/db');
const repo = require('../repositories/vendorOnboarding.repository');
const authRepository = require('../repositories/auth.repository');
const { encryptVendorData, decryptVendorData, computePanHash } = require('./encryption.service');
const emailService = require('./email.service');
const otpService = require('./otp.service');
const { generateVendorCertificateBuffer } = require('./vendorCertificatePdf.service');
const {
    normalizeEmail,
    isValidEmail,
    normalizeMobile,
    isValidMobile,
    normalizeGst,
    cleanStr
} = require('../utils/vendorNormalization.util');

const EDITABLE_STATUSES = ['DRAFT', 'REJECTED', 'REOPENED'];

const INDUSTRY_TYPES = ['PRIVATE', 'CO_OPERATIVE', 'PUBLIC_LTD'];

const DOCUMENT_TYPES = [
    'PAN_CARD',
    'GST_CERTIFICATE',
    'CANCELLED_CHEQUE',
    'AUTHORIZED_DEALER_CERTIFICATE',
    'INCORPORATION_CERTIFICATE',
    'ADDRESS_PROOF',
    'MSME_CERTIFICATE',
    'OTHER'
];

const httpError = (message, statusCode = 400, code = null) => {
    const err = new Error(message);
    err.statusCode = statusCode;
    if (code) err.code = code;
    return err;
};

const toBoolFlag = (val) => (val === true || val === 1 || val === '1' || val === 'true') ? 1 : 0;

const allowAdminMultiBranchPan = () =>
    String(process.env.ALLOW_ADMIN_MULTI_BRANCH_PAN || 'false').toLowerCase() === 'true';

const assertUniqueVendorIdentity = async (connection, {
    excludeSupplierId = null,
    excludeUserId = null,
    email = null,
    mobile = null,
    gstNumber = null,
    panHash = null,
    allowMultiBranchPan = false
}) => {
    const normEmail = normalizeEmail(email);
    if (normEmail) {
        const dupEmail = await repo.findDuplicateEmailOwner(connection, normEmail, {
            excludeSupplierId,
            excludeUserId
        });
        if (dupEmail) {
            throw httpError('A vendor or user account with this email address already exists', 409, 'DUPLICATE_EMAIL');
        }
    }

    const normMobile = normalizeMobile(mobile);
    if (normMobile) {
        const dupMobile = await repo.findDuplicateMobileOwner(connection, normMobile, {
            excludeSupplierId,
            excludeUserId
        });
        if (dupMobile) {
            throw httpError('A vendor account with this mobile number already exists', 409, 'DUPLICATE_MOBILE');
        }
    }

    const normGst = normalizeGst(gstNumber);
    if (normGst) {
        const dupGst = await repo.findDuplicateGstOwner(connection, normGst, { excludeSupplierId });
        if (dupGst) {
            throw httpError('A vendor profile with this GSTIN already exists', 409, 'DUPLICATE_GST');
        }
    }

    if (panHash && !(allowMultiBranchPan && allowAdminMultiBranchPan())) {
        const dupPan = await repo.findDuplicatePanOwner(connection, panHash, { excludeSupplierId });
        if (dupPan) {
            throw httpError('A vendor profile with this PAN already exists', 409, 'DUPLICATE_PAN');
        }
    }
};

const generateTempPassword = () => {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnpqrstuvwxyz';
    const digits = '23456789';
    const special = '@#$%&*!';
    const all = upper + lower + digits + special;

    const pick = (charset) => charset[crypto.randomInt(0, charset.length)];
    const chars = [
        pick(upper),
        pick(lower),
        pick(digits),
        pick(special)
    ];

    for (let i = 0; i < 6; i++) {
        chars.push(pick(all));
    }

    // Fisher-Yates shuffle with crypto.randomInt
    for (let i = chars.length - 1; i > 0; i--) {
        const j = crypto.randomInt(0, i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    return chars.join('');
};

const decryptSafe = (cipherText, fieldLabel) => {
    if (!cipherText) {
        return null;
    }

    try {
        return decryptVendorData(cipherText);
    } catch (err) {
        console.error(`Failed to decrypt ${fieldLabel}:`, err.message);
        return null;
    }
};

const formatDateOnly = (val) => {
    if (!val) {
        return null;
    }
    if (val instanceof Date) {
        const y = val.getFullYear();
        const m = String(val.getMonth() + 1).padStart(2, '0');
        const d = String(val.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
    return String(val).slice(0, 10);
};

const computeExpiryMeta = (expiryVal) => {
    const expiryDate = formatDateOnly(expiryVal);
    if (!expiryDate) {
        return { expiryDate: null, expiryStatus: null, daysToExpiry: null };
    }
    const todayStr = formatDateOnly(new Date());
    const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
    const expMs = Date.parse(`${expiryDate}T00:00:00Z`);
    const daysToExpiry = Math.round((expMs - todayMs) / (1000 * 60 * 60 * 24));
    let expiryStatus = 'VALID';
    if (daysToExpiry < 0) {
        expiryStatus = 'EXPIRED';
    } else if (daysToExpiry <= 30) {
        expiryStatus = 'EXPIRING_SOON';
    }
    return { expiryDate, expiryStatus, daysToExpiry };
};

const formatProfileResponse = (row, documents = [], history = [], recentChanges = null, changeLogs = []) => {
    if (!row) {
        return null;
    }

    return {
        profileId: row.profile_id,
        supplierId: row.supplier_id,
        registrationCode: row.registration_code || null,
        vendorCode: row.vendor_code || null,
        displayCode: row.vendor_code || row.registration_code || null,
        username: row.username || row.vendor_code || row.registration_code,
        approvalStatus: row.approval_status,
        approvalType: row.approval_type,
        registrationSource: row.registration_source || 'ADMIN_INVITED',
        profileVersion: row.profile_version,
        supplierIsActive: Boolean(row.supplier_is_active),
        mustChangePassword: Boolean(row.must_change_password),
        emailVerified: Boolean(row.email_verified),

        vendorName: row.vendor_name,
        industryType: row.industry_type,
        yearOfEstablishment: row.year_of_establishment,

        commAddress: row.comm_address,
        commAt: row.comm_at,
        commPost: row.comm_post,
        commTaluka: row.comm_taluka,
        commDistrict: row.comm_district,
        commState: row.comm_state,
        commCountry: row.comm_country,
        commPincode: row.comm_pincode,

        worksSameAsComm: Boolean(row.works_same_as_comm),
        worksAddress: row.works_address,
        worksAt: row.works_at,
        worksPost: row.works_post,
        worksTaluka: row.works_taluka,
        worksDistrict: row.works_district,
        worksState: row.works_state,
        worksCountry: row.works_country,
        worksPincode: row.works_pincode,

        contactFirstName: row.contact_first_name,
        contactMiddleName: row.contact_middle_name,
        contactLastName: row.contact_last_name,
        dob: decryptSafe(row.encrypted_dob, 'dob'),
        landline1: row.landline_1,
        landline2: row.landline_2,
        fax: row.fax,
        mobile1: row.mobile_1,
        mobile2: row.mobile_2,
        website: row.website,
        email1: row.email_1,
        email2: row.email_2,

        gstRegistered: row.gst_registered === null ? null : Boolean(row.gst_registered),
        gstNumber: row.gst_number,
        gstNotRegisteredReason: row.gst_not_registered_reason,
        pan: decryptSafe(row.encrypted_pan, 'pan'),
        weeklyOff: row.weekly_off,
        officeWorkingTime: row.office_working_time,

        bankName: row.bank_name,
        bankBranch: row.bank_branch,
        bankAccountType: row.bank_account_type,
        bankAccountNumber: decryptSafe(row.encrypted_bank_account_number, 'bank_account_number'),
        bankIfscCode: row.bank_ifsc_code,
        bankBranchCode: row.bank_branch_code,
        bankSwiftCode: row.bank_swift_code,

        isMaterialSupplier: Boolean(row.is_material_supplier),
        materialSupplierDetails: row.material_supplier_details,
        isServiceSupplier: Boolean(row.is_service_supplier),
        serviceSupplierDetails: row.service_supplier_details,
        isManufacturer: Boolean(row.is_manufacturer),
        manufacturerDetails: row.manufacturer_details,
        isAuthorizedDealer: Boolean(row.is_authorized_dealer),
        authorizedDealerDetails: row.authorized_dealer_details,
        scopeOfSupply: row.scope_of_supply,
        scopeOfServices: row.scope_of_services,

        authorizedSignatoryName: row.authorized_signatory_name,
        authorizedSignatoryDesignation: row.authorized_signatory_designation,
        declarationAccepted: Boolean(row.declaration_accepted),
        declarationAcceptedAt: row.declaration_accepted_at,

        officeUse: {
            visitDetails: row.visit_details,
            visitDate: formatDateOnly(row.visit_date),
            visitingOfficerName: row.visiting_officer_name,
            visitingOfficerSignature: row.visiting_officer_signature,
            adminRemarks: row.admin_remarks,
            approvalDate: formatDateOnly(row.approval_date),
            officeDecision: row.office_decision
        },

        submittedAt: row.submitted_at,
        approvedAt: row.approved_at,
        rejectedAt: row.rejected_at,
        rejectionReason: row.rejection_reason,
        reopenedAt: row.reopened_at,
        reopenReason: row.reopen_reason,
        reopenRequestStatus: row.reopen_request_status || 'NONE',
        reopenRequestedAt: row.reopen_requested_at || null,
        reopenRequestReason: row.reopen_request_reason || null,
        reopenRequestReviewedAt: row.reopen_request_reviewed_at || null,
        reopenRequestReviewNote: row.reopen_request_review_note || null,
        createdAt: row.created_at,
        updatedAt: row.updated_at,

        documents: documents.map((d) => ({
            documentId: d.document_id,
            documentType: d.document_type,
            originalFileName: d.original_file_name,
            mimeType: d.mime_type,
            fileSize: d.file_size,
            uploadedAt: d.uploaded_at,
            ...computeExpiryMeta(d.expiry_date)
        })),

        history: history.map((h) => ({
            historyId: h.history_id,
            profileVersion: h.profile_version,
            action: h.action,
            fromStatus: h.from_status,
            toStatus: h.to_status,
            reason: h.reason,
            actedBy: h.acted_by,
            actedByUsername: h.acted_by_username,
            actedByName: h.acted_by_name,
            actedByRole: h.acted_by_role,
            actedAt: h.acted_at
        })),

        recentChanges,

        changeLogs: (changeLogs || []).map((c) => ({
            changeId: c.change_id,
            historyId: c.history_id,
            profileVersion: c.profile_version,
            changeSource: c.change_source,
            changeCategory: c.change_category,
            fieldName: c.field_name,
            fieldLabel: c.field_label,
            previousValue: c.previous_value,
            newValue: c.new_value,
            changedBy: c.changed_by,
            changedByUsername: c.changed_by_username,
            changedByName: c.changed_by_name,
            changedByRole: c.changed_by_role,
            changedAt: c.changed_at
        }))
    };
};

const DIFF_FIELDS = [
    { key: 'vendor_name', label: 'Vendor / Company Name' },
    { key: 'industry_type', label: 'Industry Type' },
    { key: 'year_of_establishment', label: 'Year of Establishment' },
    { key: 'comm_address', label: 'Communication Address' },
    { key: 'comm_at', label: 'Communication At' },
    { key: 'comm_post', label: 'Communication Post' },
    { key: 'comm_taluka', label: 'Communication Taluka' },
    { key: 'comm_district', label: 'Communication District' },
    { key: 'comm_state', label: 'Communication State' },
    { key: 'comm_country', label: 'Communication Country' },
    { key: 'comm_pincode', label: 'Communication PIN Code' },
    { key: 'works_same_as_comm', label: 'Works Same as Communication', type: 'bool' },
    { key: 'works_address', label: 'Works Address' },
    { key: 'works_at', label: 'Works At' },
    { key: 'works_post', label: 'Works Post' },
    { key: 'works_taluka', label: 'Works Taluka' },
    { key: 'works_district', label: 'Works District' },
    { key: 'works_state', label: 'Works State' },
    { key: 'works_country', label: 'Works Country' },
    { key: 'works_pincode', label: 'Works PIN Code' },
    { key: 'contact_first_name', label: 'Contact First Name' },
    { key: 'contact_middle_name', label: 'Contact Middle Name' },
    { key: 'contact_last_name', label: 'Contact Last Name' },
    { key: 'encrypted_dob', label: 'Date of Birth', type: 'encrypted' },
    { key: 'landline_1', label: 'Landline 1' },
    { key: 'landline_2', label: 'Landline 2' },
    { key: 'fax', label: 'Fax' },
    { key: 'mobile_1', label: 'Primary Mobile' },
    { key: 'mobile_2', label: 'Alternate Mobile' },
    { key: 'website', label: 'Website' },
    { key: 'email_1', label: 'Primary Email' },
    { key: 'email_2', label: 'Alternate Email' },
    { key: 'gst_registered', label: 'GST Registered', type: 'bool' },
    { key: 'gst_number', label: 'GSTIN' },
    { key: 'gst_not_registered_reason', label: 'GST Non-Registration Reason' },
    { key: 'encrypted_pan', label: 'PAN Number', type: 'encrypted' },
    { key: 'weekly_off', label: 'Weekly Off' },
    { key: 'office_working_time', label: 'Office Working Time' },
    { key: 'bank_name', label: 'Bank Name' },
    { key: 'bank_branch', label: 'Bank Branch' },
    { key: 'bank_account_type', label: 'Bank Account Type' },
    { key: 'encrypted_bank_account_number', label: 'Bank Account Number', type: 'encrypted' },
    { key: 'bank_ifsc_code', label: 'IFSC Code' },
    { key: 'bank_branch_code', label: 'Bank Branch Code' },
    { key: 'bank_swift_code', label: 'SWIFT Code' },
    { key: 'is_material_supplier', label: 'Material Supplier', type: 'bool' },
    { key: 'material_supplier_details', label: 'Material Supplier Details' },
    { key: 'is_service_supplier', label: 'Service Supplier', type: 'bool' },
    { key: 'service_supplier_details', label: 'Service Supplier Details' },
    { key: 'is_manufacturer', label: 'Manufacturer', type: 'bool' },
    { key: 'manufacturer_details', label: 'Manufacturer Details' },
    { key: 'is_authorized_dealer', label: 'Authorized Dealer', type: 'bool' },
    { key: 'authorized_dealer_details', label: 'Authorized Dealer Details' },
    { key: 'scope_of_supply', label: 'Scope of Supply' },
    { key: 'scope_of_services', label: 'Scope of Services' },
    { key: 'authorized_signatory_name', label: 'Authorized Signatory Name' },
    { key: 'authorized_signatory_designation', label: 'Signatory Designation' }
];

const formatDiffDisplayValue = (rawVal, type) => {
    if (type === 'encrypted') {
        const plain = rawVal ? decryptSafe(rawVal, 'diff') : null;
        return plain ? String(plain).trim() : null;
    }
    if (type === 'bool') {
        if (rawVal === null || rawVal === undefined) return null;
        return toBoolFlag(rawVal) === 1 ? 'Yes' : 'No';
    }
    if (rawVal === null || rawVal === undefined) return null;
    const str = String(rawVal).trim();
    return str === '' ? null : str;
};

const maskSensitiveAuditValue = (fieldKey, value) => {
    if (!value) return null;
    const str = String(value).trim();
    if (!str) return null;
    if (fieldKey === 'encrypted_pan') {
        return str.length >= 6 ? `${str.slice(0, 3)}****${str.slice(-3)}` : '***';
    }
    if (fieldKey === 'encrypted_bank_account_number') {
        return str.length > 4 ? `${'*'.repeat(Math.max(4, str.length - 4))}${str.slice(-4)}` : '****';
    }
    if (fieldKey === 'encrypted_dob') {
        return str.length === 10 ? `****-${str.slice(5)}` : '****-**-**';
    }
    return str;
};

const DOCUMENT_TYPE_LABELS = {
    PAN_CARD: 'PAN Card',
    GST_CERTIFICATE: 'GST Registration Certificate',
    CANCELLED_CHEQUE: 'Cancelled Cheque / Bank Proof',
    AUTHORIZED_DEALER_CERTIFICATE: 'Authorized Dealer Certificate',
    INCORPORATION_CERTIFICATE: 'Incorporation / Registration Certificate',
    ADDRESS_PROOF: 'Address Proof',
    MSME_CERTIFICATE: 'MSME / Udyam Certificate',
    OTHER: 'Other Supporting Document'
};

const recordFieldChangeLogs = async (connection, {
    existingRow,
    updatedRow,
    historyId,
    changeSource,
    changedBy
}) => {
    if (!existingRow || !updatedRow) return;
    const entries = [];

    for (const def of DIFF_FIELDS) {
        const prevPlain = formatDiffDisplayValue(existingRow[def.key], def.type);
        const nextPlain = formatDiffDisplayValue(updatedRow[def.key], def.type);

        if ((prevPlain || null) !== (nextPlain || null)) {
            entries.push({
                historyId,
                profileId: updatedRow.profile_id,
                supplierId: updatedRow.supplier_id,
                profileVersion: updatedRow.profile_version,
                changeSource,
                changeCategory: 'FIELD',
                fieldName: def.key,
                fieldLabel: def.label,
                previousValue: maskSensitiveAuditValue(def.key, prevPlain),
                newValue: maskSensitiveAuditValue(def.key, nextPlain),
                changedBy
            });
        }
    }

    if (entries.length > 0) {
        await repo.insertChangeLogs(connection, entries);
    }
};

const computeRecentChanges = (currentRow, currentDocs, historyWithSnapshots) => {
    if (!currentRow || !['PENDING_APPROVAL', 'REOPENED'].includes(currentRow.approval_status)) {
        return null;
    }

    let baseline = null;
    for (const h of historyWithSnapshots) {
        if (h.action === 'REOPENED_FOR_UPDATE' || h.action === 'REJECTED') {
            baseline = h;
            break;
        }
        if (h.action === 'APPROVED' || h.action === 'ACCOUNT_CREATED' || h.action === 'SELF_REGISTERED') {
            break;
        }
    }

    if (!baseline || !baseline.profile_snapshot) {
        return null;
    }

    let snap = baseline.profile_snapshot;
    if (typeof snap === 'string') {
        try {
            snap = JSON.parse(snap);
        } catch {
            return null;
        }
    }

    const fieldChanges = [];
    for (const def of DIFF_FIELDS) {
        const prevVal = formatDiffDisplayValue(snap[def.key], def.type);
        const currVal = formatDiffDisplayValue(currentRow[def.key], def.type);
        if ((prevVal || null) !== (currVal || null)) {
            fieldChanges.push({
                field: def.key,
                label: def.label,
                previousValue: prevVal || '—',
                currentValue: currVal || '—'
            });
        }
    }

    const prevDocsByType = new Map();
    for (const d of snap.documents || []) {
        prevDocsByType.set(d.document_type, d);
    }
    const currDocsByType = new Map();
    for (const d of currentDocs || []) {
        currDocsByType.set(d.document_type, d);
    }

    const allDocTypes = new Set([...prevDocsByType.keys(), ...currDocsByType.keys()]);
    const documentChanges = [];
    for (const docType of allDocTypes) {
        const prevDoc = prevDocsByType.get(docType);
        const currDoc = currDocsByType.get(docType);
        if (!prevDoc && currDoc) {
            documentChanges.push({
                documentType: docType,
                changeType: 'ADDED',
                previousFileName: null,
                currentFileName: currDoc.original_file_name
            });
        } else if (prevDoc && !currDoc) {
            documentChanges.push({
                documentType: docType,
                changeType: 'REMOVED',
                previousFileName: prevDoc.original_file_name,
                currentFileName: null
            });
        } else if (
            prevDoc &&
            currDoc &&
            (Number(prevDoc.document_id) !== Number(currDoc.document_id) ||
                prevDoc.original_file_name !== currDoc.original_file_name)
        ) {
            documentChanges.push({
                documentType: docType,
                changeType: 'REPLACED',
                previousFileName: prevDoc.original_file_name,
                currentFileName: currDoc.original_file_name
            });
        }
    }

    return {
        hasChanges: fieldChanges.length > 0 || documentChanges.length > 0,
        baselineAction: baseline.action,
        baselineFromStatus: baseline.from_status,
        baselineAt: baseline.acted_at,
        baselineReason: baseline.reason || currentRow.reopen_reason || null,
        isPreviouslyApprovedUpdate: Boolean(
            baseline.action === 'REOPENED_FOR_UPDATE' &&
            currentRow.vendor_code &&
            currentRow.visit_details &&
            currentRow.visiting_officer_name
        ),
        fieldChanges,
        documentChanges
    };
};

/**
 * Snapshot retains AES-256-GCM encrypted fields verbatim (never plaintext PII).
 */
const buildEncryptedSnapshot = (row, documents = []) => ({
    registration_code: row.registration_code || null,
    vendor_code: row.vendor_code || null,
    approval_status: row.approval_status,
    approval_type: row.approval_type,
    registration_source: row.registration_source || null,
    profile_version: row.profile_version,
    vendor_name: row.vendor_name,
    industry_type: row.industry_type,
    year_of_establishment: row.year_of_establishment,
    comm_address: row.comm_address,
    comm_at: row.comm_at,
    comm_post: row.comm_post,
    comm_taluka: row.comm_taluka,
    comm_district: row.comm_district,
    comm_state: row.comm_state,
    comm_country: row.comm_country,
    comm_pincode: row.comm_pincode,
    works_same_as_comm: row.works_same_as_comm,
    works_address: row.works_address,
    works_at: row.works_at,
    works_post: row.works_post,
    works_taluka: row.works_taluka,
    works_district: row.works_district,
    works_state: row.works_state,
    works_country: row.works_country,
    works_pincode: row.works_pincode,
    contact_first_name: row.contact_first_name,
    contact_middle_name: row.contact_middle_name,
    contact_last_name: row.contact_last_name,
    encrypted_dob: row.encrypted_dob,
    landline_1: row.landline_1,
    landline_2: row.landline_2,
    fax: row.fax,
    mobile_1: row.mobile_1,
    mobile_2: row.mobile_2,
    website: row.website,
    email_1: row.email_1,
    email_2: row.email_2,
    gst_registered: row.gst_registered,
    gst_number: row.gst_number,
    gst_not_registered_reason: row.gst_not_registered_reason,
    encrypted_pan: row.encrypted_pan,
    weekly_off: row.weekly_off,
    office_working_time: row.office_working_time,
    bank_name: row.bank_name,
    bank_branch: row.bank_branch,
    bank_account_type: row.bank_account_type,
    encrypted_bank_account_number: row.encrypted_bank_account_number,
    bank_ifsc_code: row.bank_ifsc_code,
    bank_branch_code: row.bank_branch_code,
    bank_swift_code: row.bank_swift_code,
    is_material_supplier: row.is_material_supplier,
    material_supplier_details: row.material_supplier_details,
    is_service_supplier: row.is_service_supplier,
    service_supplier_details: row.service_supplier_details,
    is_manufacturer: row.is_manufacturer,
    manufacturer_details: row.manufacturer_details,
    is_authorized_dealer: row.is_authorized_dealer,
    authorized_dealer_details: row.authorized_dealer_details,
    scope_of_supply: row.scope_of_supply,
    scope_of_services: row.scope_of_services,
    authorized_signatory_name: row.authorized_signatory_name,
    authorized_signatory_designation: row.authorized_signatory_designation,
    declaration_accepted: row.declaration_accepted,
    visit_details: row.visit_details,
    visit_date: formatDateOnly(row.visit_date),
    visiting_officer_name: row.visiting_officer_name,
    visiting_officer_signature: row.visiting_officer_signature,
    admin_remarks: row.admin_remarks,
    approval_date: formatDateOnly(row.approval_date),
    office_decision: row.office_decision,
    documents: documents.map((d) => ({
        document_id: d.document_id,
        document_type: d.document_type,
        original_file_name: d.original_file_name
    }))
});

const normalizeVendorPayloadToColumns = (payload, existingRow = null) => {
    const data = payload || {};
    const fields = {};

    if (data.vendorName !== undefined) {
        const name = cleanStr(data.vendorName);
        if (!name) {
            throw httpError('Vendor name is required');
        }
        fields.vendor_name = name;
    }

    if (data.industryType !== undefined) {
        const ind = cleanStr(data.industryType);
        if (ind && !INDUSTRY_TYPES.includes(ind)) {
            throw httpError('Industry type must be PRIVATE, CO_OPERATIVE, or PUBLIC_LTD');
        }
        fields.industry_type = ind;
    }

    if (data.yearOfEstablishment !== undefined) {
        const raw = cleanStr(data.yearOfEstablishment);
        if (raw !== null) {
            const yr = Number(raw);
            const currentYear = new Date().getFullYear();
            if (!Number.isInteger(yr) || yr < 1800 || yr > currentYear) {
                throw httpError(`Year of establishment must be between 1800 and ${currentYear}`);
            }
            fields.year_of_establishment = yr;
        } else {
            fields.year_of_establishment = null;
        }
    }

    const commKeys = [
        ['commAddress', 'comm_address'],
        ['commAt', 'comm_at'],
        ['commPost', 'comm_post'],
        ['commTaluka', 'comm_taluka'],
        ['commDistrict', 'comm_district'],
        ['commState', 'comm_state'],
        ['commCountry', 'comm_country'],
        ['commPincode', 'comm_pincode']
    ];

    for (const [camel, col] of commKeys) {
        if (data[camel] !== undefined) {
            fields[col] = cleanStr(data[camel]);
        }
    }

    const worksSame = data.worksSameAsComm !== undefined
        ? toBoolFlag(data.worksSameAsComm)
        : (existingRow ? Number(existingRow.works_same_as_comm) : 0);

    if (data.worksSameAsComm !== undefined) {
        fields.works_same_as_comm = worksSame;
    }

    const worksKeys = [
        ['worksAddress', 'works_address', 'comm_address'],
        ['worksAt', 'works_at', 'comm_at'],
        ['worksPost', 'works_post', 'comm_post'],
        ['worksTaluka', 'works_taluka', 'comm_taluka'],
        ['worksDistrict', 'works_district', 'comm_district'],
        ['worksState', 'works_state', 'comm_state'],
        ['worksCountry', 'works_country', 'comm_country'],
        ['worksPincode', 'works_pincode', 'comm_pincode']
    ];

    if (worksSame === 1) {
        for (const [, worksCol, commCol] of worksKeys) {
            fields[worksCol] = fields[commCol] !== undefined
                ? fields[commCol]
                : (existingRow ? existingRow[commCol] : null);
        }
    } else {
        for (const [camel, worksCol] of worksKeys) {
            if (data[camel] !== undefined) {
                fields[worksCol] = cleanStr(data[camel]);
            }
        }
    }

    const directMap = [
        ['contactFirstName', 'contact_first_name'],
        ['contactMiddleName', 'contact_middle_name'],
        ['contactLastName', 'contact_last_name'],
        ['landline1', 'landline_1'],
        ['landline2', 'landline_2'],
        ['fax', 'fax'],
        ['mobile1', 'mobile_1'],
        ['mobile2', 'mobile_2'],
        ['website', 'website'],
        ['email1', 'email_1'],
        ['email2', 'email_2'],
        ['weeklyOff', 'weekly_off'],
        ['officeWorkingTime', 'office_working_time'],
        ['bankName', 'bank_name'],
        ['bankBranch', 'bank_branch'],
        ['bankAccountType', 'bank_account_type'],
        ['bankIfscCode', 'bank_ifsc_code'],
        ['bankBranchCode', 'bank_branch_code'],
        ['bankSwiftCode', 'bank_swift_code'],
        ['materialSupplierDetails', 'material_supplier_details'],
        ['serviceSupplierDetails', 'service_supplier_details'],
        ['manufacturerDetails', 'manufacturer_details'],
        ['authorizedDealerDetails', 'authorized_dealer_details'],
        ['scopeOfSupply', 'scope_of_supply'],
        ['scopeOfServices', 'scope_of_services'],
        ['authorizedSignatoryName', 'authorized_signatory_name'],
        ['authorizedSignatoryDesignation', 'authorized_signatory_designation']
    ];

    for (const [camel, col] of directMap) {
        if (data[camel] !== undefined) {
            let val = cleanStr(data[camel]);
            if (val && col === 'bank_ifsc_code') {
                val = val.toUpperCase();
            }
            if (val && col === 'bank_swift_code') {
                val = val.toUpperCase();
            }
            fields[col] = val;
            if (col === 'email_1') {
                fields.normalized_email_1 = normalizeEmail(val);
            }
            if (col === 'mobile_1') {
                fields.normalized_mobile_1 = normalizeMobile(val);
            }
        }
    }

    // Encrypted DOB
    if (data.dob !== undefined) {
        const dob = cleanStr(data.dob);
        if (dob) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
                throw httpError('Date of Birth must be in YYYY-MM-DD format');
            }
            fields.encrypted_dob = encryptVendorData(dob);
        } else {
            fields.encrypted_dob = null;
        }
    }

    // Encrypted PAN + non-unique HMAC-SHA256 hash for duplicate check
    if (data.pan !== undefined) {
        const pan = cleanStr(data.pan);
        if (pan) {
            const upperPan = pan.toUpperCase();
            if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(upperPan)) {
                throw httpError('PAN must be in valid 10-character format (e.g. ABCDE1234F)');
            }
            fields.encrypted_pan = encryptVendorData(upperPan);
            fields.pan_hash = computePanHash(upperPan);
        } else {
            fields.encrypted_pan = null;
            fields.pan_hash = null;
        }
    }

    // Encrypted Bank Account Number
    if (data.bankAccountNumber !== undefined) {
        const acct = cleanStr(data.bankAccountNumber);
        if (acct) {
            if (!/^[A-Za-z0-9]{6,34}$/.test(acct)) {
                throw httpError('Bank account number must be 6-34 alphanumeric characters');
            }
            fields.encrypted_bank_account_number = encryptVendorData(acct);
        } else {
            fields.encrypted_bank_account_number = null;
        }
    }

    // GST Registered / Not Registered
    if (data.gstRegistered !== undefined) {
        if (data.gstRegistered === null || data.gstRegistered === '') {
            fields.gst_registered = null;
        } else {
            fields.gst_registered = toBoolFlag(data.gstRegistered);
        }
    }

    if (data.gstNumber !== undefined) {
        const gst = cleanStr(data.gstNumber);
        fields.gst_number = gst ? gst.toUpperCase() : null;
    }

    if (data.gstNotRegisteredReason !== undefined) {
        fields.gst_not_registered_reason = cleanStr(data.gstNotRegisteredReason);
    }

    const effectiveGstRegistered = fields.gst_registered !== undefined
        ? fields.gst_registered
        : (existingRow ? existingRow.gst_registered : null);

    if (effectiveGstRegistered === 1) {
        fields.gst_not_registered_reason = null;
    } else if (effectiveGstRegistered === 0) {
        fields.gst_number = null;
    }

    // Categories
    if (data.isMaterialSupplier !== undefined) {
        fields.is_material_supplier = toBoolFlag(data.isMaterialSupplier);
    }
    if (data.isServiceSupplier !== undefined) {
        fields.is_service_supplier = toBoolFlag(data.isServiceSupplier);
    }
    if (data.isManufacturer !== undefined) {
        fields.is_manufacturer = toBoolFlag(data.isManufacturer);
    }
    if (data.isAuthorizedDealer !== undefined) {
        fields.is_authorized_dealer = toBoolFlag(data.isAuthorizedDealer);
    }

    // Electronic Declaration
    if (data.declarationAccepted !== undefined) {
        const accepted = toBoolFlag(data.declarationAccepted);
        fields.declaration_accepted = accepted;
        fields.declaration_accepted_at = accepted ? new Date() : null;
    }

    return fields;
};

const validateProfileCompleteForSubmit = (row, activeDocuments) => {
    const requiredText = [
        ['vendor_name', 'Vendor Name'],
        ['industry_type', 'Industry Type'],
        ['comm_address', 'Communication Address'],
        ['comm_at', 'Communication At'],
        ['comm_post', 'Communication Post'],
        ['comm_taluka', 'Communication Taluka'],
        ['comm_district', 'Communication District'],
        ['comm_state', 'Communication State'],
        ['comm_country', 'Communication Country'],
        ['comm_pincode', 'Communication PIN Code'],
        ['works_address', 'Works Address'],
        ['works_at', 'Works At'],
        ['works_post', 'Works Post'],
        ['works_taluka', 'Works Taluka'],
        ['works_district', 'Works District'],
        ['works_state', 'Works State'],
        ['works_country', 'Works Country'],
        ['works_pincode', 'Works PIN Code'],
        ['contact_first_name', 'Contact Person First Name'],
        ['contact_last_name', 'Contact Person Last Name'],
        ['encrypted_dob', 'Contact Person Date of Birth'],
        ['mobile_1', 'Mobile 1'],
        ['email_1', 'Email 1'],
        ['encrypted_pan', 'PAN'],
        ['bank_name', 'Bank Name'],
        ['bank_branch', 'Bank Branch'],
        ['bank_account_type', 'Bank Account Type'],
        ['encrypted_bank_account_number', 'Bank Account Number'],
        ['bank_ifsc_code', 'IFSC Code'],
        ['authorized_signatory_name', 'Authorized Signatory Name'],
        ['authorized_signatory_designation', 'Authorized Signatory Designation']
    ];

    for (const [col, label] of requiredText) {
        if (!row[col] || String(row[col]).trim() === '') {
            throw httpError(`${label} is required before submitting for approval`);
        }
    }

    if (!row.year_of_establishment) {
        throw httpError('Year of Establishment is required before submitting for approval');
    }

    if (!/^\d{6}$/.test(String(row.comm_pincode).trim())) {
        throw httpError('Communication PIN Code must be 6 digits');
    }

    if (!/^\d{6}$/.test(String(row.works_pincode).trim())) {
        throw httpError('Works PIN Code must be 6 digits');
    }

    if (row.gst_registered === null || row.gst_registered === undefined) {
        throw httpError('Please indicate whether GST is Registered or Not Registered');
    }

    if (Number(row.gst_registered) === 1) {
        if (!row.gst_number || !/^[0-9A-Z]{15}$/.test(String(row.gst_number).trim())) {
            throw httpError('A valid 15-character GST Number is required when GST is registered');
        }
    } else if (!row.gst_not_registered_reason || !String(row.gst_not_registered_reason).trim()) {
        throw httpError('Reason for not being GST registered is mandatory');
    }

    const hasCategory =
        Number(row.is_material_supplier) === 1 ||
        Number(row.is_service_supplier) === 1 ||
        Number(row.is_manufacturer) === 1 ||
        Number(row.is_authorized_dealer) === 1;

    if (!hasCategory) {
        throw httpError('Select at least one vendor category (Material Supplier, Service Supplier, Manufacturer, or Authorized Dealer)');
    }

    if (
        (Number(row.is_material_supplier) === 1 ||
            Number(row.is_manufacturer) === 1 ||
            Number(row.is_authorized_dealer) === 1) &&
        (!row.scope_of_supply || !String(row.scope_of_supply).trim())
    ) {
        throw httpError('Scope of Supply is required for the selected category');
    }

    if (Number(row.is_service_supplier) === 1 && (!row.scope_of_services || !String(row.scope_of_services).trim())) {
        throw httpError('Scope of Services is required for Service Supplier');
    }

    if (Number(row.is_authorized_dealer) === 1 && (!row.authorized_dealer_details || !String(row.authorized_dealer_details).trim())) {
        throw httpError('Authorized Dealer details are required when Authorized Dealer is selected');
    }

    if (Number(row.declaration_accepted) !== 1) {
        throw httpError('You must accept the electronic declaration before submitting');
    }

    // Supporting Documents validation
    const docTypesPresent = new Set(activeDocuments.map((d) => d.document_type));
    const missingDocs = [];

    if (!docTypesPresent.has('PAN_CARD')) {
        missingDocs.push('PAN Card');
    }
    if (!docTypesPresent.has('CANCELLED_CHEQUE')) {
        missingDocs.push('Cancelled Cheque / Bank Proof');
    }
    if (!docTypesPresent.has('INCORPORATION_CERTIFICATE')) {
        missingDocs.push('Incorporation / Registration Certificate');
    }
    if (Number(row.gst_registered) === 1 && !docTypesPresent.has('GST_CERTIFICATE')) {
        missingDocs.push('GST Certificate');
    }
    if (Number(row.is_authorized_dealer) === 1 && !docTypesPresent.has('AUTHORIZED_DEALER_CERTIFICATE')) {
        missingDocs.push('Authorized Dealer Certificate');
    }

    if (missingDocs.length > 0) {
        throw httpError(`Required supporting documents missing: ${missingDocs.join(', ')}`);
    }
};

const buildSupplierSyncData = (profile) => {
    const addressParts = [
        profile.comm_address,
        profile.comm_at,
        profile.comm_post,
        profile.comm_taluka
    ].filter((v) => v && String(v).trim());

    const contactName = [
        profile.contact_first_name,
        profile.contact_middle_name,
        profile.contact_last_name
    ].filter((v) => v && String(v).trim()).join(' ');

    return {
        supplierName: profile.vendor_name,
        address: addressParts.length ? addressParts.join(', ') : null,
        city: profile.comm_district || profile.comm_taluka || profile.comm_at || null,
        state: profile.comm_state || null,
        pincode: profile.comm_pincode || null,
        contactPerson: contactName || null,
        phone: profile.mobile_1 || profile.landline_1 || null,
        email: profile.email_1 || null,
        gstNumber: Number(profile.gst_registered) === 1 ? (profile.gst_number || null) : null,
        isActive: true
    };
};

// ============================================================================
// ADMIN: CREATE VENDOR ACCOUNT + TEMPORARY CREDENTIALS
// ============================================================================
const createVendorAccount = async ({
    vendorName,
    contactFirstName,
    contactMiddleName,
    contactLastName,
    mobile1,
    email1,
    createdBy
}) => {
    const cleanName = cleanStr(vendorName);
    const cleanEmail = cleanStr(email1);
    const cleanMobile = cleanStr(mobile1);
    const cleanFirst = cleanStr(contactFirstName);

    if (!cleanName) {
        throw httpError('Vendor name is required');
    }
    if (!isValidEmail(cleanEmail)) {
        throw httpError('A valid primary email address is required');
    }
    if (cleanMobile && !isValidMobile(cleanMobile)) {
        throw httpError('Mobile number must be a valid 10-digit Indian mobile number');
    }

    const temporaryPassword = generateTempPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);

    const contactFullName = [cleanFirst, cleanStr(contactMiddleName), cleanStr(contactLastName)]
        .filter(Boolean)
        .join(' ') || cleanName;

    let connection;
    let supplierId;
    let vendorCode;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        await assertUniqueVendorIdentity(connection, {
            email: cleanEmail,
            mobile: cleanMobile
        });

        vendorCode = await repo.generateNextVendorCode(connection, 4);

        supplierId = await repo.insertSupplier(connection, {
            vendorCode,
            vendorName: cleanName,
            contactPerson: contactFullName,
            phone: cleanMobile,
            email: cleanEmail
        });

        await repo.insertVendorUser(connection, {
            username: vendorCode,
            passwordHash,
            supplierId,
            fullName: cleanName,
            email: cleanEmail,
            mobile: cleanMobile,
            mustChangePassword: 1,
            emailVerified: 1
        });

        const profileId = await repo.insertInitialProfile(connection, {
            supplierId,
            registrationCode: null,
            vendorCode,
            registrationSource: 'ADMIN_INVITED',
            vendorName: cleanName,
            contactFirstName: cleanFirst,
            contactMiddleName: cleanStr(contactMiddleName),
            contactLastName: cleanStr(contactLastName),
            mobile1: cleanMobile,
            email1: cleanEmail,
            createdBy
        });

        const createdProfile = await repo.findProfileBySupplierId(supplierId, connection);

        await repo.insertHistory(connection, {
            profileId,
            supplierId,
            profileVersion: 1,
            action: 'ACCOUNT_CREATED',
            fromStatus: null,
            toStatus: 'DRAFT',
            reason: 'Vendor account initiated by Purchase Admin',
            profileSnapshot: buildEncryptedSnapshot(createdProfile, []),
            actedBy: createdBy
        });

        await connection.commit();
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }

    const emailResult = await emailService.sendVendorCredentialsEmail({
        to: cleanEmail,
        vendorName: cleanName,
        vendorCode,
        username: vendorCode,
        temporaryPassword
    });

    return {
        supplierId,
        vendorCode,
        registrationCode: null,
        registrationSource: 'ADMIN_INVITED',
        username: vendorCode,
        temporaryPassword,
        mustChangePassword: true,
        approvalStatus: 'DRAFT',
        emailSent: Boolean(emailResult.sent),
        emailSkipped: Boolean(emailResult.skipped)
    };
};

// ============================================================================
// PUBLIC SELF-REGISTRATION (FLIPKART-STYLE: EMAIL OTP -> REG-XXXXX)
// ============================================================================
const initiateSelfRegistration = async ({
    vendorName,
    contactFirstName,
    contactMiddleName,
    contactLastName,
    mobile,
    email,
    password,
    captchaVerified = false,
    ipAddress = null,
    userAgent = null
}) => {
    const authService = require('./auth.service');

    const cleanName = cleanStr(vendorName);
    const cleanFirst = cleanStr(contactFirstName);
    const cleanEmail = normalizeEmail(email);
    const cleanMobile = normalizeMobile(mobile);

    if (!cleanName) {
        throw httpError('Organization / Firm name is required');
    }
    if (!cleanFirst) {
        throw httpError('Contact person first name is required');
    }
    if (!isValidEmail(cleanEmail)) {
        throw httpError('A valid email address is required');
    }
    if (!isValidMobile(cleanMobile)) {
        throw httpError('A valid 10-digit Indian mobile number is required');
    }

    const validPassword = authService.validatePasswordStrength(password);
    const passwordHash = await bcrypt.hash(validPassword, 12);

    let connection;
    let pendingId;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        await assertUniqueVendorIdentity(connection, {
            email: cleanEmail,
            mobile: cleanMobile
        });

        const activePendings = await repo.findActivePendingByEmailOrMobile(
            connection,
            cleanEmail,
            cleanMobile
        );

        let reusablePendingId = null;
        for (const p of activePendings) {
            if (p.normalized_email === cleanEmail && p.normalized_mobile === cleanMobile) {
                reusablePendingId = p.pending_id;
            } else if (p.normalized_mobile === cleanMobile) {
                throw httpError(
                    'This mobile number already has a pending verification with another email address',
                    409,
                    'PENDING_MOBILE_CONFLICT'
                );
            } else if (p.normalized_email === cleanEmail) {
                // Same email restarting with updated mobile: allow replacing their own pending row
                reusablePendingId = p.pending_id;
            }
        }

        const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
        pendingId = await repo.upsertPendingRegistration(connection, {
            existingPendingId: reusablePendingId,
            vendorName: cleanName,
            contactFirstName: cleanFirst,
            contactMiddleName: cleanStr(contactMiddleName),
            contactLastName: cleanStr(contactLastName),
            normalizedEmail: cleanEmail,
            normalizedMobile: cleanMobile,
            passwordHash,
            captchaVerified,
            ipAddress,
            userAgent,
            expiresAt
        });

        await connection.commit();
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }

    const otpMeta = await otpService.issueOtp({
        purpose: 'VENDOR_REGISTRATION',
        channel: 'EMAIL',
        recipient: cleanEmail,
        recipientName: cleanFirst || cleanName,
        targetType: 'PENDING_VENDOR',
        targetId: pendingId,
        ipAddress,
        enforceResendCooldown: false
    });

    return {
        pendingId,
        email: cleanEmail,
        mobile: cleanMobile,
        expiresInMinutes: otpMeta.expiresInMinutes,
        resendCooldownSeconds: otpMeta.resendCooldownSeconds,
        emailSent: otpMeta.emailSent,
        emailSkipped: otpMeta.emailSkipped,
        ...(otpMeta.devPreviewOtp ? { devPreviewOtp: otpMeta.devPreviewOtp } : {})
    };
};

const verifySelfRegistrationOtp = async ({ email, otp, ipAddress = null }) => {
    const authService = require('./auth.service');

    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
        throw httpError('A valid email address is required');
    }

    let connection;
    let userId;
    let supplierId;
    let registrationCode;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const pending = await repo.findLatestActivePendingByEmail(connection, cleanEmail, true);
        if (!pending) {
            throw httpError('No active registration found for this email. Please register again.', 404, 'PENDING_NOT_FOUND');
        }

        const verifiedOtp = await otpService.verifyOtp({
            purpose: 'VENDOR_REGISTRATION',
            channel: 'EMAIL',
            recipient: cleanEmail,
            otp,
            connection
        });

        if (verifiedOtp.target_type !== 'PENDING_VENDOR' || Number(verifiedOtp.target_id) !== Number(pending.pending_id)) {
            throw httpError('Verification code does not match this registration session', 400);
        }

        await assertUniqueVendorIdentity(connection, {
            email: pending.normalized_email,
            mobile: pending.normalized_mobile
        });

        registrationCode = await repo.generateNextRegistrationCode(connection);

        const contactFullName = [
            pending.contact_first_name,
            pending.contact_middle_name,
            pending.contact_last_name
        ].filter(Boolean).join(' ') || pending.vendor_name;

        supplierId = await repo.insertSupplier(connection, {
            vendorCode: registrationCode,
            vendorName: pending.vendor_name,
            contactPerson: contactFullName,
            phone: pending.normalized_mobile,
            email: pending.normalized_email
        });

        userId = await repo.insertVendorUser(connection, {
            username: registrationCode,
            passwordHash: pending.password_hash,
            supplierId,
            fullName: pending.vendor_name,
            email: pending.normalized_email,
            mobile: pending.normalized_mobile,
            mustChangePassword: 0,
            emailVerified: 1
        });

        const profileId = await repo.insertInitialProfile(connection, {
            supplierId,
            registrationCode,
            vendorCode: null,
            registrationSource: 'SELF_REGISTERED',
            vendorName: pending.vendor_name,
            contactFirstName: pending.contact_first_name,
            contactMiddleName: pending.contact_middle_name,
            contactLastName: pending.contact_last_name,
            mobile1: pending.normalized_mobile,
            email1: pending.normalized_email,
            createdBy: userId
        });

        await repo.markPendingRegistrationConsumed(connection, pending.pending_id, supplierId);

        const createdProfile = await repo.findProfileBySupplierId(supplierId, connection);
        const snapshot = buildEncryptedSnapshot(createdProfile, []);

        await repo.insertHistory(connection, {
            profileId,
            supplierId,
            profileVersion: 1,
            action: 'SELF_REGISTERED',
            fromStatus: null,
            toStatus: 'DRAFT',
            reason: `Self-registered via verified email OTP (Application ID: ${registrationCode}, IP: ${ipAddress || 'unknown'})`,
            profileSnapshot: snapshot,
            actedBy: userId
        });

        await repo.insertHistory(connection, {
            profileId,
            supplierId,
            profileVersion: 1,
            action: 'EMAIL_VERIFIED',
            fromStatus: 'DRAFT',
            toStatus: 'DRAFT',
            reason: `Primary email verified: ${pending.normalized_email}`,
            profileSnapshot: snapshot,
            actedBy: userId
        });

        await connection.commit();
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }

    const userRow = await authRepository.findUserById(userId);
    await authRepository.updateLastLogin(userId);

    return {
        token: authService.signUserToken(userRow),
        user: authService.buildUserResponse(userRow),
        registrationCode,
        supplierId
    };
};

const resendSelfRegistrationOtp = async ({ email, ipAddress = null }) => {
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
        throw httpError('A valid email address is required');
    }

    const pending = await repo.findLatestActivePendingByEmail(db, cleanEmail, false);
    if (!pending) {
        throw httpError('No active pending registration found for this email. Please register again.', 404, 'PENDING_NOT_FOUND');
    }

    const otpMeta = await otpService.issueOtp({
        purpose: 'VENDOR_REGISTRATION',
        channel: 'EMAIL',
        recipient: cleanEmail,
        recipientName: pending.contact_first_name || pending.vendor_name,
        targetType: 'PENDING_VENDOR',
        targetId: pending.pending_id,
        ipAddress,
        enforceResendCooldown: true
    });

    return {
        email: cleanEmail,
        expiresInMinutes: otpMeta.expiresInMinutes,
        resendCooldownSeconds: otpMeta.resendCooldownSeconds,
        emailSent: otpMeta.emailSent,
        emailSkipped: otpMeta.emailSkipped,
        ...(otpMeta.devPreviewOtp ? { devPreviewOtp: otpMeta.devPreviewOtp } : {})
    };
};

// ============================================================================
// ADMIN: LIST & REVIEW REGISTRATIONS
// ============================================================================
const listRegistrationsForAdmin = async ({
    approvalStatus,
    search,
    registrationSource,
    reopenRequestStatus
} = {}) => {
    return repo.findAllProfiles({
        approvalStatus,
        search,
        registrationSource,
        reopenRequestStatus
    });
};

const getAdminAlertCounts = async () => {
    return repo.getAdminAlertCounts();
};

const getRegistrationDetailsForAdmin = async (supplierId) => {
    const id = Number(supplierId);
    if (!Number.isInteger(id) || id <= 0) {
        throw httpError('Invalid supplier ID');
    }

    const profile = await repo.findProfileBySupplierId(id);
    if (!profile) {
        throw httpError('Vendor profile not found', 404);
    }

    const [documents, historyWithSnapshots, changeLogs] = await Promise.all([
        repo.findActiveDocumentsBySupplierId(id),
        repo.findHistoryWithSnapshotsBySupplierId(id),
        repo.findChangeLogsBySupplierId(id)
    ]);

    const recentChanges = computeRecentChanges(profile, documents, historyWithSnapshots);
    return formatProfileResponse(profile, documents, historyWithSnapshots, recentChanges, changeLogs);
};

// ============================================================================
// ADMIN: APPROVE / REJECT / REOPEN
// ============================================================================
const normalizeOfficeUse = (officeUse = {}, decision) => {
    const visitDetails = cleanStr(officeUse.visitDetails);
    const visitDate = cleanStr(officeUse.visitDate);
    const visitingOfficerName = cleanStr(officeUse.visitingOfficerName);
    const visitingOfficerSignature = cleanStr(officeUse.visitingOfficerSignature);
    const adminRemarks = cleanStr(officeUse.adminRemarks);
    const approvalDate = cleanStr(officeUse.approvalDate) || formatDateOnly(new Date());

    if (decision === 'APPROVED') {
        if (!visitDetails) {
            throw httpError('Office Use: Visit Details are required for approval');
        }
        if (!visitDate || !/^\d{4}-\d{2}-\d{2}$/.test(visitDate)) {
            throw httpError('Office Use: Valid Visit Date (YYYY-MM-DD) is required for approval');
        }
        if (!visitingOfficerName) {
            throw httpError('Office Use: Visiting Officer Name is required for approval');
        }
        if (!visitingOfficerSignature) {
            throw httpError('Office Use: Visiting Officer Signature/Name is required for approval');
        }
        if (!adminRemarks) {
            throw httpError('Office Use: Admin Remarks are required for approval');
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(approvalDate)) {
            throw httpError('Office Use: Approval Date must be in YYYY-MM-DD format');
        }
    } else if (visitDate && !/^\d{4}-\d{2}-\d{2}$/.test(visitDate)) {
        throw httpError('Office Use: Visit Date must be in YYYY-MM-DD format');
    }

    return {
        visit_details: visitDetails,
        visit_date: visitDate,
        visiting_officer_name: visitingOfficerName,
        visiting_officer_signature: visitingOfficerSignature,
        admin_remarks: adminRemarks,
        approval_date: decision === 'APPROVED' ? approvalDate : null,
        office_decision: decision
    };
};

const approveVendorProfile = async ({ supplierId, officeUse = {}, adminUserId }) => {
    const id = Number(supplierId);
    if (!Number.isInteger(id) || id <= 0) {
        throw httpError('Invalid supplier ID');
    }

    let connection;
    let updatedProfile;
    let officeFields;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const existing = await repo.findProfileBySupplierId(id, connection, true);
        if (!existing) {
            throw httpError('Vendor profile not found', 404);
        }

        if (existing.approval_status !== 'PENDING_APPROVAL') {
            throw httpError(`Cannot approve profile in ${existing.approval_status} status`, 409);
        }

        if (existing.reopen_request_status === 'PENDING') {
            throw httpError('Please review the vendor\'s pending reopen request before approving', 409);
        }

        const canReuseInspection = Boolean(
            existing.vendor_code &&
            existing.visit_details &&
            existing.visit_date &&
            existing.visiting_officer_name &&
            existing.visiting_officer_signature
        );

        const resolvedOfficeInput = canReuseInspection
            ? {
                visitDetails: cleanStr(officeUse.visitDetails) || cleanStr(existing.visit_details),
                visitDate: cleanStr(officeUse.visitDate) || formatDateOnly(existing.visit_date),
                visitingOfficerName: cleanStr(officeUse.visitingOfficerName) || cleanStr(existing.visiting_officer_name),
                visitingOfficerSignature:
                    cleanStr(officeUse.visitingOfficerSignature) || cleanStr(existing.visiting_officer_signature),
                adminRemarks: cleanStr(officeUse.adminRemarks),
                approvalDate: cleanStr(officeUse.approvalDate) || formatDateOnly(new Date())
            }
            : officeUse;

        officeFields = normalizeOfficeUse(resolvedOfficeInput, 'APPROVED');

        const activeDocs = await repo.findActiveDocumentsBySupplierId(id, connection);
        validateProfileCompleteForSubmit(existing, activeDocs);

        await assertUniqueVendorIdentity(connection, {
            excludeSupplierId: id,
            excludeUserId: existing.user_id || null,
            email: existing.email_1,
            mobile: existing.mobile_1,
            gstNumber: Number(existing.gst_registered) === 1 ? existing.gst_number : null,
            panHash: existing.pan_hash,
            allowMultiBranchPan: true
        });

        let assignedVendorCode = existing.vendor_code;
        let newlyAssignedPermanentCode = false;
        if (!assignedVendorCode) {
            assignedVendorCode = await repo.generateNextPermanentVendorCode(connection);
            newlyAssignedPermanentCode = true;
        }

        await repo.updateProfileFields(connection, id, {
            ...officeFields,
            vendor_code: assignedVendorCode,
            approval_status: 'APPROVED',
            approval_type: 'STANDARD',
            approved_at: new Date(),
            approved_by: adminUserId,
            rejection_reason: null
        });

        const syncData = buildSupplierSyncData(existing);
        await repo.syncSupplierMaster(connection, id, {
            ...syncData,
            supplierCode: assignedVendorCode
        });

        const shouldUpdateUsername =
            newlyAssignedPermanentCode &&
            existing.registration_code &&
            existing.username === existing.registration_code;

        await repo.syncSupplierUser(connection, id, {
            username: shouldUpdateUsername ? assignedVendorCode : undefined,
            fullName: syncData.supplierName,
            email: syncData.email,
            mobile: syncData.phone,
            isActive: true
        });

        updatedProfile = await repo.findProfileBySupplierId(id, connection);

        if (newlyAssignedPermanentCode) {
            await repo.insertHistory(connection, {
                profileId: updatedProfile.profile_id,
                supplierId: id,
                profileVersion: updatedProfile.profile_version,
                action: 'CODE_ASSIGNED',
                fromStatus: existing.approval_status,
                toStatus: 'APPROVED',
                reason: `Permanent Vendor Code ${assignedVendorCode} assigned (Application ID: ${updatedProfile.registration_code || 'N/A'})`,
                profileSnapshot: buildEncryptedSnapshot(updatedProfile, activeDocs),
                actedBy: adminUserId
            });
        }

        await repo.insertHistory(connection, {
            profileId: updatedProfile.profile_id,
            supplierId: id,
            profileVersion: updatedProfile.profile_version,
            action: 'APPROVED',
            fromStatus: existing.approval_status,
            toStatus: 'APPROVED',
            reason: officeFields.admin_remarks,
            profileSnapshot: buildEncryptedSnapshot(updatedProfile, activeDocs),
            actedBy: adminUserId
        });

        await connection.commit();
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }

    await emailService.sendVendorStatusEmail({
        to: updatedProfile.email_1,
        vendorName: updatedProfile.vendor_name,
        vendorCode: updatedProfile.vendor_code,
        registrationCode: updatedProfile.registration_code,
        status: 'APPROVED',
        reason: updatedProfile.admin_remarks
    });

    return getRegistrationDetailsForAdmin(id);
};

const rejectVendorProfile = async ({ supplierId, rejectionReason, officeUse, adminUserId }) => {
    const id = Number(supplierId);
    if (!Number.isInteger(id) || id <= 0) {
        throw httpError('Invalid supplier ID');
    }

    const reason = cleanStr(rejectionReason);
    if (!reason) {
        throw httpError('Rejection reason is mandatory');
    }

    const officeFields = normalizeOfficeUse(officeUse || {}, 'NOT_APPROVED');
    if (!officeFields.admin_remarks) {
        officeFields.admin_remarks = reason;
    }

    let connection;
    let updatedProfile;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const existing = await repo.findProfileBySupplierId(id, connection, true);
        if (!existing) {
            throw httpError('Vendor profile not found', 404);
        }

        if (existing.approval_status !== 'PENDING_APPROVAL') {
            throw httpError(`Cannot reject profile in ${existing.approval_status} status`, 409);
        }

        if (existing.reopen_request_status === 'PENDING') {
            throw httpError('Please review the vendor\'s pending reopen request before rejecting', 409);
        }

        await repo.updateProfileFields(connection, id, {
            ...officeFields,
            approval_status: 'REJECTED',
            rejected_at: new Date(),
            rejected_by: adminUserId,
            rejection_reason: reason
        });

        // Keep suppliers.is_active FALSE on rejection
        await connection.execute(
            `UPDATE suppliers SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE supplier_id = ?`,
            [id]
        );

        const activeDocs = await repo.findActiveDocumentsBySupplierId(id, connection);
        updatedProfile = await repo.findProfileBySupplierId(id, connection);

        await repo.insertHistory(connection, {
            profileId: updatedProfile.profile_id,
            supplierId: id,
            profileVersion: updatedProfile.profile_version,
            action: 'REJECTED',
            fromStatus: existing.approval_status,
            toStatus: 'REJECTED',
            reason,
            profileSnapshot: buildEncryptedSnapshot(updatedProfile, activeDocs),
            actedBy: adminUserId
        });

        await connection.commit();
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }

    await emailService.sendVendorStatusEmail({
        to: updatedProfile.email_1,
        vendorName: updatedProfile.vendor_name,
        vendorCode: updatedProfile.vendor_code,
        registrationCode: updatedProfile.registration_code,
        status: 'REJECTED',
        reason
    });

    return getRegistrationDetailsForAdmin(id);
};

const reopenVendorProfile = async ({ supplierId, reopenReason, adminUserId }) => {
    const id = Number(supplierId);
    if (!Number.isInteger(id) || id <= 0) {
        throw httpError('Invalid supplier ID');
    }

    const explicitReason = cleanStr(reopenReason);

    let connection;
    let updatedProfile;
    let resolvedReason;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const existing = await repo.findProfileBySupplierId(id, connection, true);
        if (!existing) {
            throw httpError('Vendor profile not found', 404);
        }

        if (!['APPROVED', 'PENDING_APPROVAL'].includes(existing.approval_status)) {
            throw httpError(
                `Only APPROVED or PENDING_APPROVAL profiles can be reopened (current status: ${existing.approval_status})`,
                409
            );
        }

        resolvedReason = explicitReason || (
            existing.reopen_request_status === 'PENDING'
                ? cleanStr(existing.reopen_request_reason)
                : null
        );

        if (!resolvedReason) {
            throw httpError('Reopen reason is mandatory');
        }

        const nextVersion = Number(existing.profile_version || 1) + 1;
        const fieldsToUpdate = {
            approval_status: 'REOPENED',
            profile_version: nextVersion,
            reopened_at: new Date(),
            reopened_by: adminUserId,
            reopen_reason: resolvedReason,
            declaration_accepted: 0,
            declaration_accepted_at: null
        };

        if (existing.reopen_request_status === 'PENDING') {
            fieldsToUpdate.reopen_request_status = 'APPROVED';
            fieldsToUpdate.reopen_request_reviewed_at = new Date();
            fieldsToUpdate.reopen_request_reviewed_by = adminUserId;
            fieldsToUpdate.reopen_request_review_note = explicitReason || 'Approved for vendor update';
        }

        await repo.updateProfileFields(connection, id, fieldsToUpdate);

        const activeDocs = await repo.findActiveDocumentsBySupplierId(id, connection);
        updatedProfile = await repo.findProfileBySupplierId(id, connection);

        await repo.insertHistory(connection, {
            profileId: updatedProfile.profile_id,
            supplierId: id,
            profileVersion: nextVersion,
            action: 'REOPENED_FOR_UPDATE',
            fromStatus: existing.approval_status,
            toStatus: 'REOPENED',
            reason: resolvedReason,
            profileSnapshot: buildEncryptedSnapshot(updatedProfile, activeDocs),
            actedBy: adminUserId
        });

        await connection.commit();
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }

    await emailService.sendVendorStatusEmail({
        to: updatedProfile.email_1,
        vendorName: updatedProfile.vendor_name,
        vendorCode: updatedProfile.vendor_code,
        registrationCode: updatedProfile.registration_code,
        status: 'REOPENED',
        reason: resolvedReason
    });

    return getRegistrationDetailsForAdmin(id);
};

const rejectReopenRequest = async ({ supplierId, reviewNote, adminUserId }) => {
    const id = Number(supplierId);
    if (!Number.isInteger(id) || id <= 0) {
        throw httpError('Invalid supplier ID');
    }

    const note = cleanStr(reviewNote);
    if (!note || note.length < 3) {
        throw httpError('Review note is mandatory (minimum 3 characters)');
    }
    if (note.length > 1000) {
        throw httpError('Review note must not exceed 1000 characters');
    }

    let connection;
    let updatedProfile;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const existing = await repo.findProfileBySupplierId(id, connection, true);
        if (!existing) {
            throw httpError('Vendor profile not found', 404);
        }

        if (existing.reopen_request_status !== 'PENDING') {
            throw httpError('No pending reopen request found for this vendor', 409);
        }

        await repo.updateProfileFields(connection, id, {
            reopen_request_status: 'REJECTED',
            reopen_request_reviewed_at: new Date(),
            reopen_request_reviewed_by: adminUserId,
            reopen_request_review_note: note
        });

        const activeDocs = await repo.findActiveDocumentsBySupplierId(id, connection);
        updatedProfile = await repo.findProfileBySupplierId(id, connection);

        await repo.insertHistory(connection, {
            profileId: updatedProfile.profile_id,
            supplierId: id,
            profileVersion: updatedProfile.profile_version,
            action: 'REOPEN_REQUEST_REJECTED',
            fromStatus: existing.approval_status,
            toStatus: existing.approval_status,
            reason: note,
            profileSnapshot: buildEncryptedSnapshot(updatedProfile, activeDocs),
            actedBy: adminUserId
        });

        await connection.commit();
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }

    await emailService.sendVendorStatusEmail({
        to: updatedProfile.email_1,
        vendorName: updatedProfile.vendor_name,
        vendorCode: updatedProfile.vendor_code,
        registrationCode: updatedProfile.registration_code,
        status: 'REOPEN_REQUEST_REJECTED',
        reason: note
    });

    return getRegistrationDetailsForAdmin(id);
};

// ============================================================================
// VENDOR SELF-SERVICE: VIEW, DRAFT, SUBMIT, DOCUMENTS
// ============================================================================
const getMyProfile = async (supplierId) => {
    return getRegistrationDetailsForAdmin(supplierId);
};

const saveProfileDraft = async ({ supplierId, userId, payload }) => {
    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const existing = await repo.findProfileBySupplierId(supplierId, connection, true);
        if (!existing) {
            throw httpError('Vendor profile not found', 404);
        }

        if (!EDITABLE_STATUSES.includes(existing.approval_status)) {
            throw httpError(`Profile cannot be modified in ${existing.approval_status} status`, 409);
        }

        const fields = normalizeVendorPayloadToColumns(payload, existing);

        const nextEmail = fields.email_1 !== undefined ? fields.email_1 : existing.email_1;
        const nextMobile = fields.mobile_1 !== undefined ? fields.mobile_1 : existing.mobile_1;
        const nextGstReg = fields.gst_registered !== undefined ? fields.gst_registered : existing.gst_registered;
        const nextGst = Number(nextGstReg) === 1
            ? (fields.gst_number !== undefined ? fields.gst_number : existing.gst_number)
            : null;
        const nextPanHash = fields.pan_hash !== undefined ? fields.pan_hash : existing.pan_hash;

        await assertUniqueVendorIdentity(connection, {
            excludeSupplierId: supplierId,
            excludeUserId: existing.user_id || null,
            email: nextEmail,
            mobile: nextMobile,
            gstNumber: nextGst,
            panHash: nextPanHash
        });

        await repo.updateProfileFields(connection, supplierId, fields);

        if (fields.email_1 !== undefined || fields.mobile_1 !== undefined || fields.vendor_name !== undefined) {
            await repo.syncSupplierUser(connection, supplierId, {
                fullName: fields.vendor_name !== undefined ? fields.vendor_name : existing.vendor_name,
                email: nextEmail,
                mobile: nextMobile,
                isActive: Boolean(existing.user_is_active)
            });
            await connection.execute(
                `UPDATE suppliers SET email = ?, phone = ?, updated_at = CURRENT_TIMESTAMP WHERE supplier_id = ?`,
                [nextEmail || null, nextMobile || null, supplierId]
            );
        }

        const updated = await repo.findProfileBySupplierId(supplierId, connection);
        const docs = await repo.findActiveDocumentsBySupplierId(supplierId, connection);

        const historyId = await repo.insertHistory(connection, {
            profileId: updated.profile_id,
            supplierId,
            profileVersion: updated.profile_version,
            action: 'DRAFT_SAVED',
            fromStatus: existing.approval_status,
            toStatus: updated.approval_status,
            reason: 'Vendor saved profile draft',
            profileSnapshot: buildEncryptedSnapshot(updated, docs),
            actedBy: userId
        });

        await recordFieldChangeLogs(connection, {
            existingRow: existing,
            updatedRow: updated,
            historyId,
            changeSource: 'DRAFT_SAVED',
            changedBy: userId
        });

        await connection.commit();
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }

    return getMyProfile(supplierId);
};

const submitProfileForApproval = async ({ supplierId, userId, payload }) => {
    let connection;
    let submittedProfile;
    let isResubmit = false;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const existing = await repo.findProfileBySupplierId(supplierId, connection, true);
        if (!existing) {
            throw httpError('Vendor profile not found', 404);
        }

        if (!EDITABLE_STATUSES.includes(existing.approval_status)) {
            throw httpError(`Profile cannot be submitted in ${existing.approval_status} status`, 409);
        }

        isResubmit = existing.approval_status === 'REJECTED' || existing.approval_status === 'REOPENED';

        if (payload && Object.keys(payload).length > 0) {
            const fields = normalizeVendorPayloadToColumns(payload, existing);

            const nextEmail = fields.email_1 !== undefined ? fields.email_1 : existing.email_1;
            const nextMobile = fields.mobile_1 !== undefined ? fields.mobile_1 : existing.mobile_1;
            const nextGstReg = fields.gst_registered !== undefined ? fields.gst_registered : existing.gst_registered;
            const nextGst = Number(nextGstReg) === 1
                ? (fields.gst_number !== undefined ? fields.gst_number : existing.gst_number)
                : null;
            const nextPanHash = fields.pan_hash !== undefined ? fields.pan_hash : existing.pan_hash;

            await assertUniqueVendorIdentity(connection, {
                excludeSupplierId: supplierId,
                excludeUserId: existing.user_id || null,
                email: nextEmail,
                mobile: nextMobile,
                gstNumber: nextGst,
                panHash: nextPanHash
            });

            await repo.updateProfileFields(connection, supplierId, fields);
        }

        const latest = await repo.findProfileBySupplierId(supplierId, connection);
        const activeDocs = await repo.findActiveDocumentsBySupplierId(supplierId, connection);

        validateProfileCompleteForSubmit(latest, activeDocs);

        await assertUniqueVendorIdentity(connection, {
            excludeSupplierId: supplierId,
            excludeUserId: latest.user_id || null,
            email: latest.email_1,
            mobile: latest.mobile_1,
            gstNumber: Number(latest.gst_registered) === 1 ? latest.gst_number : null,
            panHash: latest.pan_hash
        });

        await repo.syncSupplierUser(connection, supplierId, {
            fullName: latest.vendor_name,
            email: latest.email_1,
            mobile: latest.mobile_1,
            isActive: Boolean(latest.user_is_active)
        });
        await connection.execute(
            `UPDATE suppliers SET email = ?, phone = ?, updated_at = CURRENT_TIMESTAMP WHERE supplier_id = ?`,
            [latest.email_1 || null, latest.mobile_1 || null, supplierId]
        );

        await repo.updateProfileFields(connection, supplierId, {
            approval_status: 'PENDING_APPROVAL',
            submitted_at: new Date(),
            submitted_by: userId,
            reopen_request_status: 'NONE'
        });

        submittedProfile = await repo.findProfileBySupplierId(supplierId, connection);

        const submitHistoryId = await repo.insertHistory(connection, {
            profileId: submittedProfile.profile_id,
            supplierId,
            profileVersion: submittedProfile.profile_version,
            action: isResubmit ? 'RESUBMITTED' : 'SUBMITTED',
            fromStatus: existing.approval_status,
            toStatus: 'PENDING_APPROVAL',
            reason: isResubmit ? 'Vendor resubmitted profile for approval' : 'Vendor submitted profile for approval',
            profileSnapshot: buildEncryptedSnapshot(submittedProfile, activeDocs),
            actedBy: userId
        });

        await recordFieldChangeLogs(connection, {
            existingRow: existing,
            updatedRow: submittedProfile,
            historyId: submitHistoryId,
            changeSource: isResubmit ? 'RESUBMITTED' : 'SUBMITTED',
            changedBy: userId
        });

        await connection.commit();
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }

    await emailService.sendVendorStatusEmail({
        to: submittedProfile.email_1,
        vendorName: submittedProfile.vendor_name,
        vendorCode: submittedProfile.vendor_code,
        registrationCode: submittedProfile.registration_code,
        status: 'PENDING_APPROVAL'
    });

    return getMyProfile(supplierId);
};

const uploadVendorDocument = async ({ supplierId, userId, documentType, expiryDate = null, file }) => {
    const normalizedType = String(documentType || '').trim().toUpperCase();
    if (!DOCUMENT_TYPES.includes(normalizedType)) {
        throw httpError('Invalid document type');
    }

    if (!file) {
        throw httpError('Document file is required');
    }

    const cleanExpiry = cleanStr(expiryDate);
    if (cleanExpiry && !/^\d{4}-\d{2}-\d{2}$/.test(cleanExpiry)) {
        throw httpError('Document expiry date must be in YYYY-MM-DD format');
    }

    let connection;
    let newDocId;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const existing = await repo.findProfileBySupplierId(supplierId, connection, true);
        if (!existing) {
            throw httpError('Vendor profile not found', 404);
        }

        if (!EDITABLE_STATUSES.includes(existing.approval_status)) {
            throw httpError(`Documents cannot be modified in ${existing.approval_status} status`, 409);
        }

        const existingDoc = await repo.findActiveDocumentByType(connection, supplierId, normalizedType);

        newDocId = await repo.insertDocument(connection, {
            profileId: existing.profile_id,
            supplierId,
            documentType: normalizedType,
            originalFileName: file.originalname,
            storedFileName: file.filename,
            storagePath: file.path,
            mimeType: file.mimetype,
            fileSize: file.size,
            expiryDate: cleanExpiry || null,
            uploadedBy: userId
        });

        if (existingDoc) {
            await repo.deactivateDocument(connection, existingDoc.document_id, newDocId);
        }

        const docs = await repo.findActiveDocumentsBySupplierId(supplierId, connection);

        const docAction = existingDoc ? 'DOCUMENT_REPLACED' : 'DOCUMENT_UPLOADED';
        const docHistoryId = await repo.insertHistory(connection, {
            profileId: existing.profile_id,
            supplierId,
            profileVersion: existing.profile_version,
            action: docAction,
            fromStatus: existing.approval_status,
            toStatus: existing.approval_status,
            reason: `${normalizedType}: ${file.originalname}`,
            profileSnapshot: buildEncryptedSnapshot(existing, docs),
            actedBy: userId
        });

        await repo.insertChangeLogs(connection, [{
            historyId: docHistoryId,
            profileId: existing.profile_id,
            supplierId,
            profileVersion: existing.profile_version,
            changeSource: docAction,
            changeCategory: 'DOCUMENT',
            fieldName: normalizedType,
            fieldLabel: DOCUMENT_TYPE_LABELS[normalizedType] || normalizedType,
            previousValue: existingDoc ? existingDoc.original_file_name : null,
            newValue: file.originalname,
            changedBy: userId
        }]);

        await connection.commit();
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }

    const createdDoc = await repo.findDocumentById(newDocId);
    return {
        ...createdDoc,
        ...computeExpiryMeta(createdDoc?.expiry_date)
    };
};

const deleteVendorDocument = async ({ supplierId, userId, documentId }) => {
    const docId = Number(documentId);
    if (!Number.isInteger(docId) || docId <= 0) {
        throw httpError('Invalid document ID');
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const existing = await repo.findProfileBySupplierId(supplierId, connection, true);
        if (!existing) {
            throw httpError('Vendor profile not found', 404);
        }

        if (!EDITABLE_STATUSES.includes(existing.approval_status)) {
            throw httpError(`Documents cannot be deleted in ${existing.approval_status} status`, 409);
        }

        const doc = await repo.findDocumentById(docId, connection);
        if (!doc || Number(doc.supplier_id) !== Number(supplierId) || !doc.is_active) {
            throw httpError('Document not found', 404);
        }

        await repo.deactivateDocument(connection, docId, null);

        const docs = await repo.findActiveDocumentsBySupplierId(supplierId, connection);

        const delHistoryId = await repo.insertHistory(connection, {
            profileId: existing.profile_id,
            supplierId,
            profileVersion: existing.profile_version,
            action: 'DOCUMENT_DELETED',
            fromStatus: existing.approval_status,
            toStatus: existing.approval_status,
            reason: `${doc.document_type}: ${doc.original_file_name}`,
            profileSnapshot: buildEncryptedSnapshot(existing, docs),
            actedBy: userId
        });

        await repo.insertChangeLogs(connection, [{
            historyId: delHistoryId,
            profileId: existing.profile_id,
            supplierId,
            profileVersion: existing.profile_version,
            changeSource: 'DOCUMENT_DELETED',
            changeCategory: 'DOCUMENT',
            fieldName: doc.document_type,
            fieldLabel: DOCUMENT_TYPE_LABELS[doc.document_type] || doc.document_type,
            previousValue: doc.original_file_name,
            newValue: null,
            changedBy: userId
        }]);

        await connection.commit();
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }

    return { documentId: docId, deleted: true };
};

const getDocumentForDownload = async ({ documentId, requesterRole, requesterSupplierId }) => {
    const docId = Number(documentId);
    if (!Number.isInteger(docId) || docId <= 0) {
        throw httpError('Invalid document ID');
    }

    const doc = await repo.findDocumentById(docId);
    if (!doc) {
        throw httpError('Document not found', 404);
    }

    if (requesterRole === 'SUPPLIER') {
        if (Number(doc.supplier_id) !== Number(requesterSupplierId)) {
            throw httpError('You do not have permission to access this document', 403);
        }
    } else if (requesterRole !== 'PURCHASE_ADMIN') {
        throw httpError('You do not have permission to access this document', 403);
    }

    return doc;
};

// ============================================================================
// QUOTATION ACCESS GUARD (APPROVED STANDARD & APPROVED LEGACY ONLY)
// ============================================================================
const requestReopenVendorProfile = async ({ supplierId, reason, userId }) => {
    const id = Number(supplierId);
    if (!Number.isInteger(id) || id <= 0) {
        throw httpError('Invalid supplier ID');
    }

    const cleanReason = cleanStr(reason);
    if (!cleanReason || cleanReason.length < 5) {
        throw httpError('Please explain what information you need to update (minimum 5 characters)');
    }
    if (cleanReason.length > 1000) {
        throw httpError('Reopen request reason must not exceed 1000 characters');
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const existing = await repo.findProfileBySupplierId(id, connection, true);
        if (!existing) {
            throw httpError('Vendor profile not found', 404);
        }

        if (!['PENDING_APPROVAL', 'APPROVED'].includes(existing.approval_status)) {
            throw httpError(
                `Your profile is already editable in ${existing.approval_status} status — no reopen request is required`,
                409
            );
        }

        if (existing.reopen_request_status === 'PENDING') {
            throw httpError('A reopen request is already pending Purchase Admin review', 409);
        }

        await repo.updateProfileFields(connection, id, {
            reopen_request_status: 'PENDING',
            reopen_requested_at: new Date(),
            reopen_requested_by: userId,
            reopen_request_reason: cleanReason,
            reopen_request_reviewed_at: null,
            reopen_request_reviewed_by: null,
            reopen_request_review_note: null
        });

        const activeDocs = await repo.findActiveDocumentsBySupplierId(id, connection);
        const updatedProfile = await repo.findProfileBySupplierId(id, connection);

        await repo.insertHistory(connection, {
            profileId: updatedProfile.profile_id,
            supplierId: id,
            profileVersion: updatedProfile.profile_version,
            action: 'REOPEN_REQUESTED',
            fromStatus: existing.approval_status,
            toStatus: existing.approval_status,
            reason: cleanReason,
            profileSnapshot: buildEncryptedSnapshot(updatedProfile, activeDocs),
            actedBy: userId
        });

        await connection.commit();
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }

    return getMyProfile(id);
};

const withdrawReopenRequest = async ({ supplierId, userId }) => {
    const id = Number(supplierId);
    if (!Number.isInteger(id) || id <= 0) {
        throw httpError('Invalid supplier ID');
    }

    let connection;

    try {
        connection = await db.getConnection();
        await connection.beginTransaction();

        const existing = await repo.findProfileBySupplierId(id, connection, true);
        if (!existing) {
            throw httpError('Vendor profile not found', 404);
        }

        if (existing.reopen_request_status !== 'PENDING') {
            throw httpError('No pending reopen request to withdraw', 409);
        }

        const priorReason = existing.reopen_request_reason;

        await repo.updateProfileFields(connection, id, {
            reopen_request_status: 'NONE',
            reopen_requested_at: null,
            reopen_requested_by: null,
            reopen_request_reason: null
        });

        const activeDocs = await repo.findActiveDocumentsBySupplierId(id, connection);
        const updatedProfile = await repo.findProfileBySupplierId(id, connection);

        await repo.insertHistory(connection, {
            profileId: updatedProfile.profile_id,
            supplierId: id,
            profileVersion: updatedProfile.profile_version,
            action: 'REOPEN_REQUEST_WITHDRAWN',
            fromStatus: existing.approval_status,
            toStatus: existing.approval_status,
            reason: priorReason ? `Withdrawn by vendor (was: ${priorReason})` : 'Withdrawn by vendor',
            profileSnapshot: buildEncryptedSnapshot(updatedProfile, activeDocs),
            actedBy: userId
        });

        await connection.commit();
    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) {
            connection.release();
        }
    }

    return getMyProfile(id);
};

const escapeCsvCell = (val) => {
    const raw = val === null || val === undefined ? '' : String(val);
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
};

const exportVendorChangeLogsCsv = async (supplierId) => {
    const id = Number(supplierId);
    if (!Number.isInteger(id) || id <= 0) {
        throw httpError('Invalid supplier ID');
    }

    const profile = await repo.findProfileBySupplierId(id);
    if (!profile) {
        throw httpError('Vendor profile not found', 404);
    }

    const logs = await repo.findChangeLogsBySupplierId(id);
    const header = [
        'Date & Time',
        'Category',
        'Field Key',
        'Field / Document',
        'Previous Value',
        'New Value',
        'Action',
        'Version',
        'Changed By'
    ];

    const lines = [header.map(escapeCsvCell).join(',')];
    for (const row of logs) {
        const dt = row.changed_at instanceof Date
            ? row.changed_at.toISOString().replace('T', ' ').slice(0, 19)
            : String(row.changed_at || '').slice(0, 19);
        const actor = row.changed_by_name || row.changed_by_username || 'Vendor';
        lines.push([
            dt,
            row.change_category,
            row.field_name,
            row.field_label,
            row.previous_value || '',
            row.new_value || '',
            row.change_source,
            `v${row.profile_version}`,
            actor
        ].map(escapeCsvCell).join(','));
    }

    const code = profile.vendor_code || profile.registration_code || `SUP-${id}`;
    return {
        filename: `vendor-change-log-${code}.csv`,
        csvContent: `\uFEFF${lines.join('\r\n')}`
    };
};

const generateVendorCertificatePdf = async (supplierId, { allowPending = false } = {}) => {
    const profile = await getRegistrationDetailsForAdmin(supplierId);
    const allowed = allowPending ? ['APPROVED', 'PENDING_APPROVAL'] : ['APPROVED'];
    if (!allowed.includes(profile.approvalStatus)) {
        throw httpError('Registration Certificate is only available for APPROVED vendors', 409);
    }

    const rawDocs = await repo.findActiveDocumentsBySupplierId(Number(supplierId));
    const buffer = await generateVendorCertificateBuffer(profile, rawDocs);
    const code = profile.vendorCode || profile.registrationCode || `SUP-${supplierId}`;
    return {
        filename: `vendor-certificate-${code}.pdf`,
        buffer
    };
};

const assertVendorApproved = async (supplierId) => {
    const state = await repo.findSupplierApprovalState(supplierId);

    if (!state) {
        throw httpError('Vendor account not found', 403);
    }

    if (!state.supplier_is_active) {
        throw httpError('Vendor account is inactive and cannot access quotations', 403);
    }

    if (state.approval_status !== 'APPROVED') {
        throw httpError(
            `Vendor profile approval is required before accessing quotations (current status: ${state.approval_status || 'PENDING'})`,
            403
        );
    }

    return true;
};

module.exports = {
    DOCUMENT_TYPES,
    createVendorAccount,
    initiateSelfRegistration,
    verifySelfRegistrationOtp,
    resendSelfRegistrationOtp,
    listRegistrationsForAdmin,
    getAdminAlertCounts,
    getRegistrationDetailsForAdmin,
    approveVendorProfile,
    rejectVendorProfile,
    reopenVendorProfile,
    rejectReopenRequest,
    getMyProfile,
    saveProfileDraft,
    submitProfileForApproval,
    requestReopenVendorProfile,
    withdrawReopenRequest,
    exportVendorChangeLogsCsv,
    generateVendorCertificatePdf,
    uploadVendorDocument,
    deleteVendorDocument,
    getDocumentForDownload,
    assertVendorApproved
};
