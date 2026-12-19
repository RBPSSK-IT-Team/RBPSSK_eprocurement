import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONSTANTS } from '../constants/api.constants';

export type VendorApprovalStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'REOPENED';

export type ReopenRequestStatus = 'NONE' | 'PENDING' | 'APPROVED' | 'REJECTED';

export type IndustryType = 'PRIVATE' | 'CO_OPERATIVE' | 'PUBLIC_LTD';

export type VendorDocumentType =
  | 'PAN_CARD'
  | 'GST_CERTIFICATE'
  | 'CANCELLED_CHEQUE'
  | 'AUTHORIZED_DEALER_CERTIFICATE'
  | 'INCORPORATION_CERTIFICATE'
  | 'ADDRESS_PROOF'
  | 'MSME_CERTIFICATE'
  | 'OTHER';

export const DOCUMENT_TYPE_OPTIONS: {
  type: VendorDocumentType;
  label: string;
  requiredRule: string;
}[] = [
  { type: 'PAN_CARD', label: 'PAN Card', requiredRule: 'Mandatory' },
  { type: 'CANCELLED_CHEQUE', label: 'Cancelled Cheque / Bank Proof', requiredRule: 'Mandatory' },
  {
    type: 'INCORPORATION_CERTIFICATE',
    label: 'Incorporation / Shop Act / Registration Certificate',
    requiredRule: 'Mandatory'
  },
  {
    type: 'GST_CERTIFICATE',
    label: 'GST Registration Certificate',
    requiredRule: 'Mandatory if GST Registered'
  },
  {
    type: 'AUTHORIZED_DEALER_CERTIFICATE',
    label: 'Authorized Dealer Certificate',
    requiredRule: 'Mandatory if Authorized Dealer'
  },
  { type: 'ADDRESS_PROOF', label: 'Address Proof', requiredRule: 'Optional' },
  { type: 'MSME_CERTIFICATE', label: 'MSME / Udyam Certificate', requiredRule: 'Optional' },
  { type: 'OTHER', label: 'Other Supporting Document', requiredRule: 'Optional' }
];

export interface VendorDocument {
  documentId: number;
  documentType: VendorDocumentType;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  uploadedAt: string;
  expiryDate?: string | null;
  expiryStatus?: 'EXPIRED' | 'EXPIRING_SOON' | 'VALID' | null;
  daysToExpiry?: number | null;
}

export interface VendorHistoryEntry {
  historyId: number;
  profileVersion: number;
  action: string;
  fromStatus: string | null;
  toStatus: string;
  reason: string | null;
  actedBy: number | null;
  actedByUsername: string | null;
  actedByName: string | null;
  actedByRole: string | null;
  actedAt: string;
}

export interface OfficeUseDetails {
  visitDetails: string | null;
  visitDate: string | null;
  visitingOfficerName: string | null;
  visitingOfficerSignature: string | null;
  adminRemarks: string | null;
  approvalDate: string | null;
  officeDecision: 'APPROVED' | 'NOT_APPROVED' | null;
}

export interface VendorFieldChange {
  field: string;
  label: string;
  previousValue: string;
  currentValue: string;
}

export interface VendorDocumentChange {
  documentType: string;
  changeType: 'ADDED' | 'REPLACED' | 'REMOVED';
  previousFileName: string | null;
  currentFileName: string | null;
}

export interface VendorProfileChanges {
  hasChanges: boolean;
  baselineAction: string;
  baselineFromStatus: string | null;
  baselineAt: string;
  baselineReason: string | null;
  isPreviouslyApprovedUpdate: boolean;
  fieldChanges: VendorFieldChange[];
  documentChanges: VendorDocumentChange[];
}

export interface VendorChangeLogEntry {
  changeId: number;
  historyId: number | null;
  profileVersion: number;
  changeSource: string;
  changeCategory: 'FIELD' | 'DOCUMENT';
  fieldName: string;
  fieldLabel: string;
  previousValue: string | null;
  newValue: string | null;
  changedBy: number | null;
  changedByUsername: string | null;
  changedByName: string | null;
  changedByRole: string | null;
  changedAt: string;
}

export interface AdminAlertSummary {
  pendingReopenRequests: number;
  pendingApprovals: number;
  expiringDocuments?: number;
}

export interface VendorProfile {
  profileId: number;
  supplierId: number;
  registrationCode: string | null;
  vendorCode: string | null;
  displayCode?: string | null;
  username: string;
  approvalStatus: VendorApprovalStatus;
  approvalType: 'STANDARD' | 'LEGACY';
  registrationSource?: 'ADMIN_INVITED' | 'SELF_REGISTERED' | 'LEGACY';
  profileVersion: number;
  supplierIsActive: boolean;
  mustChangePassword: boolean;
  emailVerified?: boolean;

  vendorName: string;
  industryType: IndustryType | null;
  yearOfEstablishment: number | null;

  commAddress: string | null;
  commAt: string | null;
  commPost: string | null;
  commTaluka: string | null;
  commDistrict: string | null;
  commState: string | null;
  commCountry: string | null;
  commPincode: string | null;

  worksSameAsComm: boolean;
  worksAddress: string | null;
  worksAt: string | null;
  worksPost: string | null;
  worksTaluka: string | null;
  worksDistrict: string | null;
  worksState: string | null;
  worksCountry: string | null;
  worksPincode: string | null;

  contactFirstName: string | null;
  contactMiddleName: string | null;
  contactLastName: string | null;
  dob: string | null;
  landline1: string | null;
  landline2: string | null;
  fax: string | null;
  mobile1: string | null;
  mobile2: string | null;
  website: string | null;
  email1: string | null;
  email2: string | null;

  gstRegistered: boolean | null;
  gstNumber: string | null;
  gstNotRegisteredReason: string | null;
  pan: string | null;
  weeklyOff: string | null;
  officeWorkingTime: string | null;

  bankName: string | null;
  bankBranch: string | null;
  bankAccountType: string | null;
  bankAccountNumber: string | null;
  bankIfscCode: string | null;
  bankBranchCode: string | null;
  bankSwiftCode: string | null;

  isMaterialSupplier: boolean;
  materialSupplierDetails: string | null;
  isServiceSupplier: boolean;
  serviceSupplierDetails: string | null;
  isManufacturer: boolean;
  manufacturerDetails: string | null;
  isAuthorizedDealer: boolean;
  authorizedDealerDetails: string | null;
  scopeOfSupply: string | null;
  scopeOfServices: string | null;

  authorizedSignatoryName: string | null;
  authorizedSignatoryDesignation: string | null;
  declarationAccepted: boolean;
  declarationAcceptedAt: string | null;

  officeUse: OfficeUseDetails;

  submittedAt: string | null;
  approvedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  reopenedAt: string | null;
  reopenReason: string | null;
  reopenRequestStatus?: ReopenRequestStatus;
  reopenRequestedAt?: string | null;
  reopenRequestReason?: string | null;
  reopenRequestReviewedAt?: string | null;
  reopenRequestReviewNote?: string | null;
  createdAt: string;
  updatedAt: string;

  documents: VendorDocument[];
  history: VendorHistoryEntry[];
  recentChanges?: VendorProfileChanges | null;
  changeLogs?: VendorChangeLogEntry[];
}

export interface VendorRegistrationSummary {
  profile_id: number;
  supplier_id: number;
  registration_code: string | null;
  vendor_code: string | null;
  approval_status: VendorApprovalStatus;
  approval_type: 'STANDARD' | 'LEGACY';
  registration_source?: 'ADMIN_INVITED' | 'SELF_REGISTERED' | 'LEGACY';
  profile_version: number;
  vendor_name: string;
  industry_type: IndustryType | null;
  contact_first_name: string | null;
  contact_last_name: string | null;
  mobile_1: string | null;
  email_1: string | null;
  gst_registered: number | null;
  gst_number: string | null;
  submitted_at: string | null;
  approved_at: string | null;
  rejected_at: string | null;
  rejection_reason: string | null;
  reopened_at: string | null;
  reopen_reason: string | null;
  reopen_request_status?: ReopenRequestStatus;
  reopen_requested_at?: string | null;
  reopen_request_reason?: string | null;
  reopen_request_reviewed_at?: string | null;
  reopen_request_review_note?: string | null;
  updated_at: string;
  supplier_is_active: number;
  username: string;
  must_change_password: number;
  document_count: number;
  expiring_doc_count?: number;
}

export interface CreateVendorAccountRequest {
  vendorName: string;
  contactFirstName?: string;
  contactMiddleName?: string;
  contactLastName?: string;
  mobile1?: string;
  email1: string;
}

export interface CreateVendorAccountResponse {
  supplierId: number;
  vendorCode: string;
  username: string;
  temporaryPassword: string;
  mustChangePassword: boolean;
  approvalStatus: VendorApprovalStatus;
  emailSent: boolean;
  emailSkipped: boolean;
}

export interface PublicVendorRegisterRequest {
  vendorName: string;
  contactFirstName: string;
  contactMiddleName?: string;
  contactLastName?: string;
  mobile: string;
  email: string;
  password: string;
  captchaToken?: string;
}

export interface PublicOtpChallengeResponse {
  pendingId?: number;
  email: string;
  mobile?: string;
  expiresInMinutes: number;
  resendCooldownSeconds: number;
  emailSent: boolean;
  emailSkipped: boolean;
  devPreviewOtp?: string;
}

export interface PublicVerifyOtpResponse {
  token: string;
  user: any;
  registrationCode: string;
  supplierId: number;
}

export interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  meta?: AdminAlertSummary;
}

@Injectable({
  providedIn: 'root'
})
export class VendorOnboardingService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_CONSTANTS.BASE_URL}${API_CONSTANTS.VENDORS.BASE}`;

  // ---- Public Self-Registration APIs ----
  registerVendor(payload: PublicVendorRegisterRequest): Observable<ApiResponse<PublicOtpChallengeResponse>> {
    return this.http.post<ApiResponse<PublicOtpChallengeResponse>>(
      `${this.baseUrl}/public/register`,
      payload
    );
  }

  verifyRegistrationOtp(email: string, otp: string): Observable<ApiResponse<PublicVerifyOtpResponse>> {
    return this.http.post<ApiResponse<PublicVerifyOtpResponse>>(
      `${this.baseUrl}/public/verify-otp`,
      { email, otp }
    );
  }

  resendRegistrationOtp(email: string, captchaToken?: string): Observable<ApiResponse<PublicOtpChallengeResponse>> {
    return this.http.post<ApiResponse<PublicOtpChallengeResponse>>(
      `${this.baseUrl}/public/resend-otp`,
      { email, ...(captchaToken ? { captchaToken } : {}) }
    );
  }

  // ---- Admin APIs ----
  getAdminAlerts(): Observable<ApiResponse<AdminAlertSummary>> {
    return this.http.get<ApiResponse<AdminAlertSummary>>(
      `${this.baseUrl}/admin/notifications-summary`
    );
  }

  notifyAdminAlertsChanged(): void {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('pdf-vendor-alerts-refresh'));
    }
  }

  createVendorAccount(
    payload: CreateVendorAccountRequest
  ): Observable<ApiResponse<CreateVendorAccountResponse>> {
    return this.http.post<ApiResponse<CreateVendorAccountResponse>>(
      `${this.baseUrl}/admin/accounts`,
      payload
    );
  }

  listRegistrations(
    approvalStatus = 'ALL',
    search = '',
    reopenRequestStatus = 'ALL'
  ): Observable<ApiResponse<VendorRegistrationSummary[]>> {
    let params = new HttpParams();
    if (approvalStatus && approvalStatus !== 'ALL') {
      params = params.set('approvalStatus', approvalStatus);
    }
    if (reopenRequestStatus && reopenRequestStatus !== 'ALL') {
      params = params.set('reopenRequestStatus', reopenRequestStatus);
    }
    if (search.trim()) {
      params = params.set('search', search.trim());
    }

    return this.http.get<ApiResponse<VendorRegistrationSummary[]>>(
      `${this.baseUrl}/admin/registrations`,
      { params }
    );
  }

  getRegistrationDetails(supplierId: number): Observable<ApiResponse<VendorProfile>> {
    return this.http.get<ApiResponse<VendorProfile>>(
      `${this.baseUrl}/admin/registrations/${supplierId}`
    );
  }

  approveVendor(
    supplierId: number,
    officeUse: Partial<OfficeUseDetails>
  ): Observable<ApiResponse<VendorProfile>> {
    return this.http.post<ApiResponse<VendorProfile>>(
      `${this.baseUrl}/admin/registrations/${supplierId}/approve`,
      { officeUse }
    );
  }

  rejectVendor(
    supplierId: number,
    rejectionReason: string,
    officeUse?: Partial<OfficeUseDetails>
  ): Observable<ApiResponse<VendorProfile>> {
    return this.http.post<ApiResponse<VendorProfile>>(
      `${this.baseUrl}/admin/registrations/${supplierId}/reject`,
      { rejectionReason, officeUse }
    );
  }

  reopenVendor(
    supplierId: number,
    reopenReason: string
  ): Observable<ApiResponse<VendorProfile>> {
    return this.http.post<ApiResponse<VendorProfile>>(
      `${this.baseUrl}/admin/registrations/${supplierId}/reopen`,
      { reopenReason }
    );
  }

  rejectReopenRequest(
    supplierId: number,
    reviewNote: string
  ): Observable<ApiResponse<VendorProfile>> {
    return this.http.post<ApiResponse<VendorProfile>>(
      `${this.baseUrl}/admin/registrations/${supplierId}/reopen-request/reject`,
      { reviewNote }
    );
  }

  downloadDocumentForAdmin(documentId: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/admin/documents/${documentId}/download`, {
      responseType: 'blob'
    });
  }

  exportChangeLogsCsv(supplierId: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/admin/registrations/${supplierId}/change-logs/export`, {
      responseType: 'blob'
    });
  }

  downloadVendorCertificatePdf(supplierId: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/admin/registrations/${supplierId}/certificate/pdf`, {
      responseType: 'blob'
    });
  }

  // ---- Vendor Self-Service APIs ----
  getMyProfile(): Observable<ApiResponse<VendorProfile>> {
    return this.http.get<ApiResponse<VendorProfile>>(`${this.baseUrl}/me/profile`);
  }

  saveDraft(payload: Record<string, unknown>): Observable<ApiResponse<VendorProfile>> {
    return this.http.put<ApiResponse<VendorProfile>>(`${this.baseUrl}/me/profile/draft`, payload);
  }

  submitProfile(payload: Record<string, unknown>): Observable<ApiResponse<VendorProfile>> {
    return this.http.post<ApiResponse<VendorProfile>>(`${this.baseUrl}/me/profile/submit`, payload);
  }

  requestReopen(reason: string): Observable<ApiResponse<VendorProfile>> {
    return this.http.post<ApiResponse<VendorProfile>>(
      `${this.baseUrl}/me/profile/reopen-request`,
      { reason }
    );
  }

  withdrawReopenRequest(): Observable<ApiResponse<VendorProfile>> {
    return this.http.post<ApiResponse<VendorProfile>>(
      `${this.baseUrl}/me/profile/reopen-request/withdraw`,
      {}
    );
  }

  downloadMyCertificatePdf(): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/me/certificate/pdf`, {
      responseType: 'blob'
    });
  }

  uploadDocument(documentType: VendorDocumentType, file: File, expiryDate?: string | null): Observable<ApiResponse<VendorDocument>> {
    const formData = new FormData();
    formData.append('documentType', documentType);
    if (expiryDate) {
      formData.append('expiryDate', expiryDate);
    }
    formData.append('document', file);

    return this.http.post<ApiResponse<VendorDocument>>(`${this.baseUrl}/me/documents`, formData);
  }

  deleteDocument(documentId: number): Observable<ApiResponse<{ documentId: number; deleted: boolean }>> {
    return this.http.delete<ApiResponse<{ documentId: number; deleted: boolean }>>(
      `${this.baseUrl}/me/documents/${documentId}`
    );
  }

  downloadMyDocument(documentId: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/me/documents/${documentId}/download`, {
      responseType: 'blob'
    });
  }
}
