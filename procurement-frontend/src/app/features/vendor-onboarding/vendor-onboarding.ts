import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import Swal from 'sweetalert2';
import {
  VendorOnboardingService,
  VendorRegistrationSummary,
  VendorProfile,
  VendorDocument,
  CreateVendorAccountResponse,
  AdminAlertSummary,
  DOCUMENT_TYPE_OPTIONS
} from '../../core/services/vendor-onboarding.service';

@Component({
  selector: 'app-vendor-onboarding',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  templateUrl: './vendor-onboarding.html',
  styleUrl: './vendor-onboarding.scss'
})
export class VendorOnboardingComponent implements OnInit {
  private readonly vendorService = inject(VendorOnboardingService);
  private readonly route = inject(ActivatedRoute);

  registrations: VendorRegistrationSummary[] = [];
  alertMeta: AdminAlertSummary = { pendingReopenRequests: 0, pendingApprovals: 0 };
  loading = false;
  errorMessage = '';

  statusFilter = 'ALL';
  searchTerm = '';

  // Create Vendor Account Modal
  showCreateModal = false;
  creating = false;
  createError = '';
  createdAccount: CreateVendorAccountResponse | null = null;
  copiedCredentials = false;
  createForm = {
    vendorName: '',
    contactFirstName: '',
    contactMiddleName: '',
    contactLastName: '',
    mobile1: '',
    email1: ''
  };

  // Review Detail Drawer / View
  selectedProfile: VendorProfile | null = null;
  detailLoading = false;
  detailError = '';
  actionBusy = false;
  decisionMode: 'approve' | 'reject' = 'approve';
  showHistory = false;
  showFullOfficeFields = false;

  readonly quickRejectReasons = [
    'Uploaded KYC documents are unclear or unreadable',
    'PAN / GSTIN details do not match uploaded documents',
    'Bank account proof / cancelled cheque is missing or mismatched',
    'Communication or Works address is incomplete'
  ];

  // Office Use Details (strictly original PDF fields)
  officeForm = {
    visitDetails: '',
    visitDate: '',
    visitingOfficerName: '',
    visitingOfficerSignature: '',
    adminRemarks: '',
    approvalDate: ''
  };

  rejectionReason = '';
  reopenReason = '';
  reopenReviewNote = '';

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const f = params.get('filter');
      if (f && ['ALL', 'PENDING_APPROVAL', 'REOPEN_REQUESTED', 'REOPENED', 'REJECTED', 'DRAFT', 'APPROVED'].includes(f)) {
        this.statusFilter = f;
        this.selectedProfile = null;
      }
      this.loadRegistrations();
    });
  }

  loadRegistrations(): void {
    this.loading = true;
    this.errorMessage = '';

    const approvalFilter = this.statusFilter === 'REOPEN_REQUESTED' ? 'ALL' : this.statusFilter;
    const reopenReqFilter = this.statusFilter === 'REOPEN_REQUESTED' ? 'PENDING' : 'ALL';

    this.vendorService.listRegistrations(approvalFilter, this.searchTerm, reopenReqFilter).subscribe({
      next: (res) => {
        this.loading = false;
        this.registrations = res.success ? (res.data || []) : [];
        if (res.meta) {
          this.alertMeta = res.meta;
        }
        this.vendorService.notifyAdminAlertsChanged();
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err?.error?.message || 'Unable to load vendor registrations.';
      }
    });
  }

  setFilter(status: string): void {
    this.statusFilter = status;
    this.loadRegistrations();
  }

  openCreateModal(): void {
    this.showCreateModal = true;
    this.createError = '';
    this.createdAccount = null;
    this.copiedCredentials = false;
    this.createForm = {
      vendorName: '',
      contactFirstName: '',
      contactMiddleName: '',
      contactLastName: '',
      mobile1: '',
      email1: ''
    };
  }

  closeCreateModal(): void {
    if (this.creating) return;
    this.showCreateModal = false;
  }

  createVendorAccount(): void {
    this.createError = '';

    if (!this.createForm.vendorName.trim()) {
      this.createError = 'Vendor name is required.';
      return;
    }

    if (!this.createForm.email1.trim()) {
      this.createError = 'Primary email is required.';
      return;
    }

    this.creating = true;

    this.vendorService.createVendorAccount({
      vendorName: this.createForm.vendorName.trim(),
      contactFirstName: this.createForm.contactFirstName.trim(),
      contactMiddleName: this.createForm.contactMiddleName.trim(),
      contactLastName: this.createForm.contactLastName.trim(),
      mobile1: this.createForm.mobile1.trim(),
      email1: this.createForm.email1.trim()
    }).subscribe({
      next: (res) => {
        this.creating = false;
        if (res.success && res.data) {
          this.createdAccount = res.data;
          this.loadRegistrations();
        } else {
          this.createError = res.message || 'Failed to create vendor account.';
        }
      },
      error: (err) => {
        this.creating = false;
        this.createError = err?.error?.message || 'Failed to create vendor account.';
      }
    });
  }

  copyCreatedCredentials(): void {
    if (!this.createdAccount) return;
    const text = [
      `Vendor Code: ${this.createdAccount.vendorCode}`,
      `Username: ${this.createdAccount.username}`,
      `Temporary Password: ${this.createdAccount.temporaryPassword}`
    ].join('\n');

    navigator.clipboard?.writeText(text).then(() => {
      this.copiedCredentials = true;
    });
  }

  openReview(supplierId: number): void {
    this.detailLoading = true;
    this.detailError = '';
    this.selectedProfile = null;
    this.rejectionReason = '';
    this.reopenReason = '';
    this.reopenReviewNote = '';

    this.vendorService.getRegistrationDetails(supplierId).subscribe({
      next: (res) => {
        this.detailLoading = false;
        if (res.success && res.data) {
          this.selectedProfile = res.data;
          this.decisionMode = 'approve';
          this.showHistory = false;
          this.showFullOfficeFields = !res.data.recentChanges?.isPreviouslyApprovedUpdate;
          const today = new Date().toISOString().slice(0, 10);
          this.officeForm = {
            visitDetails: res.data.officeUse?.visitDetails || '',
            visitDate: res.data.officeUse?.visitDate || '',
            visitingOfficerName: res.data.officeUse?.visitingOfficerName || '',
            visitingOfficerSignature: res.data.officeUse?.visitingOfficerSignature || '',
            adminRemarks: res.data.recentChanges?.isPreviouslyApprovedUpdate ? '' : (res.data.officeUse?.adminRemarks || ''),
            approvalDate: today
          };
        }
      },
      error: (err) => {
        this.detailLoading = false;
        this.detailError = err?.error?.message || 'Unable to load registration details.';
      }
    });
  }

  closeReview(): void {
    if (this.actionBusy) return;
    this.selectedProfile = null;
    this.detailError = '';
  }

  async approveSelected(): Promise<void> {
    if (!this.selectedProfile || this.actionBusy) return;

    this.detailError = '';

    const isQuickUpdateApprove = Boolean(this.selectedProfile.recentChanges?.isPreviouslyApprovedUpdate);

    if (!isQuickUpdateApprove || this.showFullOfficeFields) {
      if (
        !this.officeForm.visitDetails.trim() ||
        !this.officeForm.visitDate ||
        !this.officeForm.visitingOfficerName.trim() ||
        !this.officeForm.visitingOfficerSignature.trim() ||
        !this.officeForm.adminRemarks.trim() ||
        !this.officeForm.approvalDate
      ) {
        this.detailError = 'Please complete all Office Use fields before approving.';
        return;
      }
    } else if (!this.officeForm.adminRemarks.trim()) {
      this.detailError = 'Please enter verification remarks for the updated changes.';
      return;
    }

    const displayCode = this.selectedProfile.vendorCode || this.selectedProfile.registrationCode || 'Vendor';
    const confirm = await Swal.fire({
      icon: 'question',
      title: isQuickUpdateApprove ? `Approve Updated Details for ${displayCode}?` : `Approve ${displayCode}?`,
      text: isQuickUpdateApprove
        ? 'This approves the vendor\'s updated details and restores PE/WE quotation access.'
        : this.selectedProfile.vendorCode
          ? 'This will activate the vendor in Suppliers and grant access to PE/WE quotations.'
          : 'This will assign a permanent Vendor Code (VND-XXXXX), activate the vendor in Suppliers, and grant access to PE/WE quotations.',
      showCancelButton: true,
      confirmButtonText: isQuickUpdateApprove ? 'Approve Updated Changes' : 'Approve Vendor',
      confirmButtonColor: '#15803d',
      heightAuto: false
    });

    if (!confirm.isConfirmed) return;

    this.actionBusy = true;

    this.vendorService.approveVendor(this.selectedProfile.supplierId, {
      ...this.officeForm,
      officeDecision: 'APPROVED'
    }).subscribe({
      next: (res) => {
        this.actionBusy = false;
        if (res.success && res.data) {
          this.selectedProfile = res.data;
          this.loadRegistrations();
          Swal.fire({
            icon: 'success',
            title: 'Vendor Approved',
            text: `${res.data.vendorCode} is now approved and synchronized.`,
            confirmButtonColor: '#7e22ce',
            heightAuto: false
          });
        }
      },
      error: (err) => {
        this.actionBusy = false;
        this.detailError = err?.error?.message || 'Approval failed.';
      }
    });
  }

  async rejectSelected(): Promise<void> {
    if (!this.selectedProfile || this.actionBusy) return;

    this.detailError = '';
    if (!this.rejectionReason.trim()) {
      this.detailError = 'Rejection reason is mandatory.';
      return;
    }

    this.actionBusy = true;

    this.vendorService.rejectVendor(
      this.selectedProfile.supplierId,
      this.rejectionReason.trim(),
      {
        ...this.officeForm,
        officeDecision: 'NOT_APPROVED'
      }
    ).subscribe({
      next: (res) => {
        this.actionBusy = false;
        if (res.success && res.data) {
          this.selectedProfile = res.data;
          this.loadRegistrations();
          Swal.fire({
            icon: 'info',
            title: 'Vendor Rejected',
            text: `${res.data.vendorCode || res.data.registrationCode} has been rejected and notified to edit and resubmit.`,
            confirmButtonColor: '#7e22ce',
            heightAuto: false
          });
        }
      },
      error: (err) => {
        this.actionBusy = false;
        this.detailError = err?.error?.message || 'Rejection failed.';
      }
    });
  }

  async reopenSelected(): Promise<void> {
    if (!this.selectedProfile || this.actionBusy) return;

    this.detailError = '';
    if (!this.reopenReason.trim()) {
      this.detailError = 'Reopen reason is mandatory.';
      return;
    }

    const displayCode = this.selectedProfile.vendorCode || this.selectedProfile.registrationCode || 'Vendor';
    const confirm = await Swal.fire({
      icon: 'warning',
      title: `Reopen ${displayCode} for Update?`,
      text: 'Quotation access will be paused until the vendor resubmits and is re-approved.',
      showCancelButton: true,
      confirmButtonText: 'Reopen Profile',
      confirmButtonColor: '#b45309',
      heightAuto: false
    });

    if (!confirm.isConfirmed) return;

    this.actionBusy = true;

    this.vendorService.reopenVendor(this.selectedProfile.supplierId, this.reopenReason.trim()).subscribe({
      next: (res) => {
        this.actionBusy = false;
        if (res.success && res.data) {
          this.selectedProfile = res.data;
          this.reopenReason = '';
          this.loadRegistrations();
          Swal.fire({
            icon: 'success',
            title: 'Profile Reopened',
            text: `${res.data.vendorCode} is now reopened for vendor update.`,
            confirmButtonColor: '#7e22ce',
            heightAuto: false
          });
        }
      },
      error: (err) => {
        this.actionBusy = false;
        this.detailError = err?.error?.message || 'Failed to reopen profile.';
      }
    });
  }

  async approveReopenRequest(): Promise<void> {
    if (!this.selectedProfile || this.actionBusy) return;

    this.detailError = '';
    const displayCode = this.selectedProfile.vendorCode || this.selectedProfile.registrationCode || 'Vendor';
    const note = this.reopenReviewNote.trim() || this.selectedProfile.reopenRequestReason?.trim() || 'Reopen request approved';

    const confirm = await Swal.fire({
      icon: 'question',
      title: `Approve Reopen for ${displayCode}?`,
      text: 'The vendor profile will unlock so they can edit their details/documents and resubmit.',
      showCancelButton: true,
      confirmButtonText: 'Approve Reopen',
      confirmButtonColor: '#b45309',
      heightAuto: false
    });

    if (!confirm.isConfirmed) return;

    this.actionBusy = true;
    this.vendorService.reopenVendor(this.selectedProfile.supplierId, note).subscribe({
      next: (res) => {
        this.actionBusy = false;
        if (res.success && res.data) {
          this.selectedProfile = res.data;
          this.reopenReviewNote = '';
          this.loadRegistrations();
          Swal.fire({
            icon: 'success',
            title: 'Profile Reopened',
            text: `${displayCode} has been reopened for vendor edits.`,
            confirmButtonColor: '#7e22ce',
            heightAuto: false
          });
        }
      },
      error: (err) => {
        this.actionBusy = false;
        this.detailError = err?.error?.message || 'Failed to approve reopen request.';
      }
    });
  }

  async declineReopenRequest(): Promise<void> {
    if (!this.selectedProfile || this.actionBusy) return;

    this.detailError = '';
    const note = this.reopenReviewNote.trim();
    if (note.length < 3) {
      this.detailError = 'Please enter a review remark explaining why the reopen request is declined.';
      return;
    }

    this.actionBusy = true;
    this.vendorService.rejectReopenRequest(this.selectedProfile.supplierId, note).subscribe({
      next: (res) => {
        this.actionBusy = false;
        if (res.success && res.data) {
          this.selectedProfile = res.data;
          this.reopenReviewNote = '';
          this.loadRegistrations();
          Swal.fire({
            icon: 'info',
            title: 'Reopen Request Declined',
            text: 'The vendor has been notified of your remark.',
            confirmButtonColor: '#7e22ce',
            heightAuto: false
          });
        }
      },
      error: (err) => {
        this.actionBusy = false;
        this.detailError = err?.error?.message || 'Failed to decline reopen request.';
      }
    });
  }

  downloadDoc(doc: VendorDocument): void {
    this.vendorService.downloadDocumentForAdmin(doc.documentId).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener');
        setTimeout(() => window.URL.revokeObjectURL(url), 10000);
      },
      error: (err) => {
        this.detailError = err?.error?.message || 'Unable to download document.';
      }
    });
  }

  docLabel(type: string): string {
    return DOCUMENT_TYPE_OPTIONS.find((o) => o.type === type)?.label || type;
  }

  statusLabel(status: string, approvalType?: string): string {
    if (status === 'APPROVED' && approvalType === 'LEGACY') {
      return 'Approved (Legacy)';
    }
    return status.replace(/_/g, ' ');
  }

  get queueCounts(): {
    total: number;
    pending: number;
    approved: number;
    actionNeeded: number;
    reopenRequests: number;
    selfRegistered: number;
  } {
    const list = this.registrations || [];
    return {
      total: list.length,
      pending: list.filter((r) => r.approval_status === 'PENDING_APPROVAL').length,
      approved: list.filter((r) => r.approval_status === 'APPROVED').length,
      actionNeeded: list.filter((r) => r.approval_status === 'REJECTED' || r.approval_status === 'REOPENED').length,
      reopenRequests: list.filter((r) => r.reopen_request_status === 'PENDING').length,
      selfRegistered: list.filter((r) => r.registration_source === 'SELF_REGISTERED').length
    };
  }

  vendorInitials(name?: string | null): string {
    const words = String(name || 'V').trim().split(/\s+/).filter(Boolean);
    if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
    return `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase();
  }

  sourceLabel(source?: string | null): string {
    if (source === 'SELF_REGISTERED') return 'Self-Registered';
    if (source === 'LEGACY') return 'Legacy';
    return 'Admin-Initiated';
  }

  formatFileSize(bytes: number): string {
    if (!bytes) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  actionLabel(action: string): string {
    return action.replace(/_/g, ' ');
  }

  isPdfDoc(mimeType?: string): boolean {
    return String(mimeType || '').toLowerCase().includes('pdf');
  }

  scrollToSection(sectionId: string): void {
    if (typeof document === 'undefined') return;
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  useQuickRejectReason(reason: string): void {
    this.rejectionReason = reason;
  }

  isFieldChanged(...fields: string[]): boolean {
    const changes = this.selectedProfile?.recentChanges?.fieldChanges || [];
    return changes.some((c) => fields.includes(c.field));
  }

  getDocChangeType(documentType: string): string | null {
    const docChanges = this.selectedProfile?.recentChanges?.documentChanges || [];
    return docChanges.find((d) => d.documentType === documentType)?.changeType || null;
  }

  exportChangeLogsCsv(): void {
    if (!this.selectedProfile) return;
    const sid = this.selectedProfile.supplierId;
    const code = this.selectedProfile.vendorCode || this.selectedProfile.registrationCode || `SUP-${sid}`;
    this.vendorService.exportChangeLogsCsv(sid).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `vendor-change-log-${code}.csv`;
        a.click();
        setTimeout(() => window.URL.revokeObjectURL(url), 5000);
      },
      error: (err) => {
        this.detailError = err?.error?.message || 'Failed to export change log CSV.';
      }
    });
  }

  downloadCertificatePdf(): void {
    if (!this.selectedProfile || !['APPROVED', 'PENDING_APPROVAL'].includes(this.selectedProfile.approvalStatus)) return;
    this.vendorService.downloadVendorCertificatePdf(this.selectedProfile.supplierId).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener');
        setTimeout(() => window.URL.revokeObjectURL(url), 10000);
      },
      error: (err) => {
        this.detailError = err?.error?.message || 'Failed to generate certificate PDF.';
      }
    });
  }

  get kycChecklist(): { label: string; ok: boolean }[] {
    const p = this.selectedProfile;
    if (!p) return [];
    const docTypes = new Set((p.documents || []).map((d) => d.documentType));
    const hasMandatoryDocs =
      docTypes.has('PAN_CARD') &&
      docTypes.has('CANCELLED_CHEQUE') &&
      docTypes.has('INCORPORATION_CERTIFICATE') &&
      (p.gstRegistered !== true || docTypes.has('GST_CERTIFICATE')) &&
      (!p.isAuthorizedDealer || docTypes.has('AUTHORIZED_DEALER_CERTIFICATE'));

    return [
      { label: 'Organization & Addresses', ok: Boolean(p.vendorName && p.commAddress && p.worksAddress) },
      { label: 'PAN & GST Details', ok: Boolean(p.pan && (p.gstRegistered === false || p.gstNumber)) },
      { label: 'Bank Account & IFSC', ok: Boolean(p.bankName && p.bankAccountNumber && p.bankIfscCode) },
      { label: 'Mandatory KYC Documents', ok: hasMandatoryDocs },
      { label: 'Electronic Declaration', ok: Boolean(p.declarationAccepted) }
    ];
  }
}
