import { Component, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import Swal from 'sweetalert2';
import { Auth } from '../../core/services/auth';
import {
  VendorOnboardingService,
  VendorProfile,
  VendorDocument,
  VendorDocumentType,
  DOCUMENT_TYPE_OPTIONS,
  IndustryType
} from '../../core/services/vendor-onboarding.service';

@Component({
  selector: 'app-vendor-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe],
  templateUrl: './vendor-profile.html',
  styleUrl: './vendor-profile.scss'
})
export class VendorProfileComponent implements OnInit, OnDestroy {
  private readonly vendorService = inject(VendorOnboardingService);
  private readonly auth = inject(Auth);
  private readonly hostEl = inject(ElementRef<HTMLElement>);
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private hasLocalEdits = false;

  profile: VendorProfile | null = null;
  loading = false;
  savingDraft = false;
  submitting = false;
  uploadingType: VendorDocumentType | null = null;
  removingDocumentId: number | null = null;
  showReopenRequestBox = false;
  reopenRequestReason = '';
  requestingReopen = false;
  withdrawingReopen = false;
  downloadingCertificate = false;
  docExpiryDates: Record<string, string> = {};
  errorMessage = '';
  successMessage = '';
  docErrorMessage = '';
  docSuccessMessage = '';

  currentStep = 1;
  readonly wizardSteps = [
    { id: 1, title: 'Business & Address', subtitle: 'Company & plant details', icon: 'bi-building' },
    { id: 2, title: 'Contact & Hours', subtitle: 'Representative & phones', icon: 'bi-person-lines-fill' },
    { id: 3, title: 'Tax & Banking', subtitle: 'PAN, GSTIN & settlement', icon: 'bi-bank' },
    { id: 4, title: 'Categories & Docs', subtitle: 'Scope & KYC uploads', icon: 'bi-file-earmark-check' },
    { id: 5, title: 'Review & Submit', subtitle: 'Checklist & declaration', icon: 'bi-send-check' }
  ] as const;

  readonly documentOptions = DOCUMENT_TYPE_OPTIONS;

  form = {
    vendorName: '',
    industryType: '' as IndustryType | '',
    yearOfEstablishment: '' as string | number,

    commAddress: '',
    commAt: '',
    commPost: '',
    commTaluka: '',
    commDistrict: '',
    commState: '',
    commCountry: 'India',
    commPincode: '',

    worksSameAsComm: false,
    worksAddress: '',
    worksAt: '',
    worksPost: '',
    worksTaluka: '',
    worksDistrict: '',
    worksState: '',
    worksCountry: 'India',
    worksPincode: '',

    contactFirstName: '',
    contactMiddleName: '',
    contactLastName: '',
    dob: '',
    landline1: '',
    landline2: '',
    fax: '',
    mobile1: '',
    mobile2: '',
    website: '',
    email1: '',
    email2: '',

    gstRegistered: true as boolean | null,
    gstNumber: '',
    gstNotRegisteredReason: '',
    pan: '',
    weeklyOff: '',
    officeWorkingTime: '',

    bankName: '',
    bankBranch: '',
    bankAccountType: 'CURRENT',
    bankAccountNumber: '',
    bankIfscCode: '',
    bankBranchCode: '',
    bankSwiftCode: '',

    isMaterialSupplier: false,
    materialSupplierDetails: '',
    isServiceSupplier: false,
    serviceSupplierDetails: '',
    isManufacturer: false,
    manufacturerDetails: '',
    isAuthorizedDealer: false,
    authorizedDealerDetails: '',
    scopeOfSupply: '',
    scopeOfServices: '',

    authorizedSignatoryName: '',
    authorizedSignatoryDesignation: '',
    declarationAccepted: false
  };

  ngOnInit(): void {
    this.loadProfile();
  }

  ngOnDestroy(): void {
    if (this.persistTimer !== null) {
      clearTimeout(this.persistTimer);
      this.persistTimer = null;
    }
    if (this.hasLocalEdits && this.isEditable) {
      this.persistUnsavedDraft();
    }
  }

  get isEditable(): boolean {
    const status = this.profile?.approvalStatus;
    return status === 'DRAFT' || status === 'REJECTED' || status === 'REOPENED';
  }

  get isLockedPending(): boolean {
    return this.profile?.approvalStatus === 'PENDING_APPROVAL';
  }

  get isApproved(): boolean {
    return this.profile?.approvalStatus === 'APPROVED';
  }

  get canRequestReopen(): boolean {
    if (!this.profile) return false;
    return (
      (this.isLockedPending || this.isApproved) &&
      this.profile.reopenRequestStatus !== 'PENDING'
    );
  }

  get hasPendingReopenRequest(): boolean {
    return this.profile?.reopenRequestStatus === 'PENDING';
  }

  get expiringDocs(): VendorDocument[] {
    return (this.profile?.documents || []).filter(
      (d) => d.expiryStatus === 'EXPIRED' || d.expiryStatus === 'EXPIRING_SOON'
    );
  }

  async withdrawReopenRequest(): Promise<void> {
    if (!this.hasPendingReopenRequest || this.withdrawingReopen) return;

    const confirm = await Swal.fire({
      icon: 'question',
      title: 'Withdraw Reopen Request?',
      text: 'Your pending reopen request will be cancelled and your profile will remain in its current status.',
      showCancelButton: true,
      confirmButtonText: 'Yes, Withdraw',
      cancelButtonText: 'Keep Request',
      confirmButtonColor: '#7e22ce',
      heightAuto: false
    });

    if (!confirm.isConfirmed) return;

    this.errorMessage = '';
    this.successMessage = '';
    this.withdrawingReopen = true;

    this.vendorService.withdrawReopenRequest().subscribe({
      next: (res) => {
        this.withdrawingReopen = false;
        if (res.success && res.data) {
          this.profile = res.data;
          this.successMessage = 'Reopen request withdrawn.';
          Swal.fire({
            icon: 'info',
            title: 'Request Withdrawn',
            text: 'Your pending reopen request has been cancelled.',
            confirmButtonColor: '#7e22ce',
            heightAuto: false
          });
        }
      },
      error: (err) => {
        this.withdrawingReopen = false;
        this.errorMessage = err?.error?.message || 'Failed to withdraw reopen request.';
      }
    });
  }

  downloadCertificatePdf(): void {
    if (!this.isApproved || this.downloadingCertificate) return;
    this.errorMessage = '';
    this.downloadingCertificate = true;

    this.vendorService.downloadMyCertificatePdf().subscribe({
      next: (blob) => {
        this.downloadingCertificate = false;
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener');
        setTimeout(() => window.URL.revokeObjectURL(url), 10000);
      },
      error: (err) => {
        this.downloadingCertificate = false;
        this.errorMessage = err?.error?.message || 'Failed to download certificate PDF.';
      }
    });
  }

  openReopenRequestBox(): void {
    this.errorMessage = '';
    this.successMessage = '';
    this.reopenRequestReason = '';
    this.showReopenRequestBox = true;
  }

  cancelReopenRequest(): void {
    if (this.requestingReopen) return;
    this.showReopenRequestBox = false;
    this.reopenRequestReason = '';
  }

  async submitReopenRequest(): Promise<void> {
    if (!this.canRequestReopen || this.requestingReopen) return;
    const reason = this.reopenRequestReason.trim();
    if (reason.length < 5) {
      this.errorMessage = 'Please describe what information or document you need to update (minimum 5 characters).';
      return;
    }

    const nextStepMsg = this.isApproved
      ? '1. Your request will be sent to Purchase Admin (enquiry quotation access stays active while pending).\n2. Once Admin approves the reopen, your profile unlocks for editing and quotation access pauses until your updated details are re-approved.'
      : '1. Your request will be sent to Purchase Admin.\n2. Once Admin approves the reopen, your profile unlocks so you can edit your details/documents and resubmit.';

    const confirm = await Swal.fire({
      icon: 'info',
      title: 'Send Reopen Request to Admin?',
      text: nextStepMsg,
      showCancelButton: true,
      confirmButtonText: 'Yes, Send Request',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#7e22ce',
      heightAuto: false
    });

    if (!confirm.isConfirmed) return;

    this.errorMessage = '';
    this.successMessage = '';
    this.requestingReopen = true;

    this.vendorService.requestReopen(reason).subscribe({
      next: (res) => {
        this.requestingReopen = false;
        if (res.success && res.data) {
          this.profile = res.data;
          this.showReopenRequestBox = false;
          this.reopenRequestReason = '';
          this.successMessage = 'Reopen request submitted. Purchase Admin will review your request.';
          Swal.fire({
            icon: 'success',
            title: 'Reopen Request Sent',
            text: this.isApproved
              ? 'Purchase Admin has been notified. You can keep using your account normally; once Admin approves this reopen, your 5-step profile will unlock for updates.'
              : 'Purchase Admin has been notified. Once approved, your profile will unlock so you can edit and resubmit.',
            confirmButtonColor: '#7e22ce',
            heightAuto: false
          });
        }
      },
      error: (err) => {
        this.requestingReopen = false;
        this.errorMessage = err?.error?.message || 'Failed to submit reopen request.';
      }
    });
  }

  private showNextStepGuidancePopup(p: VendorProfile): void {
    if (typeof sessionStorage === 'undefined') return;
    const noticeKey = `vp_status_popup_${p.supplierId}_${p.approvalStatus}_v${p.profileVersion}_${p.reopenRequestStatus || 'NONE'}`;
    if (sessionStorage.getItem(noticeKey)) return;

    if (p.approvalStatus === 'REOPENED') {
      sessionStorage.setItem(noticeKey, '1');
      Swal.fire({
        icon: 'info',
        title: 'Profile Reopened for Editing',
        text: `Your profile is now unlocked for updates${p.reopenReason ? ` (${p.reopenReason})` : ''}. Update the required fields or documents and click "Submit for Approval". Enquiry quotation access stays paused until Admin approves your update.`,
        confirmButtonText: 'Start Editing',
        confirmButtonColor: '#7e22ce',
        heightAuto: false
      });
    } else if (p.reopenRequestStatus === 'REJECTED' && (p.approvalStatus === 'APPROVED' || p.approvalStatus === 'PENDING_APPROVAL')) {
      sessionStorage.setItem(noticeKey, '1');
      Swal.fire({
        icon: 'warning',
        title: 'Reopen Request Declined',
        text: `${p.reopenRequestReviewNote ? `Admin Remark: ${p.reopenRequestReviewNote}. ` : ''}Your profile remains in ${this.statusLabel(p.approvalStatus)} status.`,
        confirmButtonColor: '#7e22ce',
        heightAuto: false
      });
    } else if (p.approvalStatus === 'REJECTED') {
      sessionStorage.setItem(noticeKey, '1');
      Swal.fire({
        icon: 'warning',
        title: 'Profile Returned for Corrections',
        text: `${p.rejectionReason ? `Reason: ${p.rejectionReason}. ` : ''}Please correct the highlighted details/documents and resubmit for Admin approval.`,
        confirmButtonText: 'Review & Edit',
        confirmButtonColor: '#7e22ce',
        heightAuto: false
      });
    }
  }

  loadProfile(): void {
    this.loading = true;
    this.errorMessage = '';

    this.vendorService.getMyProfile().subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success && res.data) {
          this.profile = res.data;
          this.auth.updateStoredUser({
            approvalStatus: res.data.approvalStatus,
            approvalType: res.data.approvalType,
            registrationCode: res.data.registrationCode,
            registrationSource: res.data.registrationSource,
            vendorCode: res.data.vendorCode
          });
          this.patchForm(res.data);
          this.hasLocalEdits = false;
          if (this.isEditable) {
            this.restoreUnsavedDraft(res.data);
          } else {
            this.clearUnsavedDraft(res.data.supplierId);
          }
          this.showNextStepGuidancePopup(res.data);
        }
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err?.error?.message || 'Unable to load vendor profile.';
      }
    });
  }

  private patchForm(p: VendorProfile): void {
    const nextDocExpiry: Record<string, string> = {};
    for (const d of p.documents || []) {
      if (d.expiryDate) {
        nextDocExpiry[d.documentType] = d.expiryDate;
      }
    }
    this.docExpiryDates = nextDocExpiry;

    this.form = {
      vendorName: p.vendorName || '',
      industryType: p.industryType || '',
      yearOfEstablishment: p.yearOfEstablishment ?? '',

      commAddress: p.commAddress || '',
      commAt: p.commAt || '',
      commPost: p.commPost || '',
      commTaluka: p.commTaluka || '',
      commDistrict: p.commDistrict || '',
      commState: p.commState || '',
      commCountry: p.commCountry || 'India',
      commPincode: p.commPincode || '',

      worksSameAsComm: Boolean(p.worksSameAsComm),
      worksAddress: p.worksAddress || '',
      worksAt: p.worksAt || '',
      worksPost: p.worksPost || '',
      worksTaluka: p.worksTaluka || '',
      worksDistrict: p.worksDistrict || '',
      worksState: p.worksState || '',
      worksCountry: p.worksCountry || 'India',
      worksPincode: p.worksPincode || '',

      contactFirstName: p.contactFirstName || '',
      contactMiddleName: p.contactMiddleName || '',
      contactLastName: p.contactLastName || '',
      dob: p.dob || '',
      landline1: p.landline1 || '',
      landline2: p.landline2 || '',
      fax: p.fax || '',
      mobile1: p.mobile1 || '',
      mobile2: p.mobile2 || '',
      website: p.website || '',
      email1: p.email1 || '',
      email2: p.email2 || '',

      gstRegistered: p.gstRegistered === null ? true : Boolean(p.gstRegistered),
      gstNumber: p.gstNumber || '',
      gstNotRegisteredReason: p.gstNotRegisteredReason || '',
      pan: p.pan || '',
      weeklyOff: p.weeklyOff || '',
      officeWorkingTime: p.officeWorkingTime || '',

      bankName: p.bankName || '',
      bankBranch: p.bankBranch || '',
      bankAccountType: p.bankAccountType || 'CURRENT',
      bankAccountNumber: p.bankAccountNumber || '',
      bankIfscCode: p.bankIfscCode || '',
      bankBranchCode: p.bankBranchCode || '',
      bankSwiftCode: p.bankSwiftCode || '',

      isMaterialSupplier: Boolean(p.isMaterialSupplier),
      materialSupplierDetails: p.materialSupplierDetails || '',
      isServiceSupplier: Boolean(p.isServiceSupplier),
      serviceSupplierDetails: p.serviceSupplierDetails || '',
      isManufacturer: Boolean(p.isManufacturer),
      manufacturerDetails: p.manufacturerDetails || '',
      isAuthorizedDealer: Boolean(p.isAuthorizedDealer),
      authorizedDealerDetails: p.authorizedDealerDetails || '',
      scopeOfSupply: p.scopeOfSupply || '',
      scopeOfServices: p.scopeOfServices || '',

      authorizedSignatoryName: p.authorizedSignatoryName || '',
      authorizedSignatoryDesignation: p.authorizedSignatoryDesignation || '',
      declarationAccepted: Boolean(p.declarationAccepted)
    };
  }

  onWorksSameToggle(): void {
    if (this.form.worksSameAsComm) {
      this.syncWorksFromComm();
    }
    this.markLocalEdit();
  }

  onFormInteraction(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    if (target?.type === 'file' || !this.isEditable) {
      return;
    }
    this.markLocalEdit();
  }

  private markLocalEdit(): void {
    if (!this.isEditable || !this.profile) {
      return;
    }
    this.hasLocalEdits = true;
    if (this.persistTimer !== null) {
      clearTimeout(this.persistTimer);
    }
    // Defer one macrotask so [(ngModel)] finishes writing to this.form first.
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.persistUnsavedDraft();
    }, 0);
  }

  private getDraftStorageKey(p: VendorProfile): string {
    return `vp_unsaved_${p.supplierId}_v${p.profileVersion}_${p.approvalStatus}`;
  }

  private persistUnsavedDraft(): void {
    if (!this.profile || !this.isEditable || typeof sessionStorage === 'undefined') {
      return;
    }
    try {
      const key = this.getDraftStorageKey(this.profile);
      sessionStorage.setItem(key, JSON.stringify(this.form));
    } catch {
      // Ignore storage quota/availability errors without interrupting form editing.
    }
  }

  private restoreUnsavedDraft(p: VendorProfile): void {
    if (typeof sessionStorage === 'undefined') {
      return;
    }
    try {
      const raw = sessionStorage.getItem(this.getDraftStorageKey(p));
      if (!raw) {
        return;
      }
      const parsed = JSON.parse(raw) as Partial<VendorProfileComponent['form']>;
      if (parsed && typeof parsed === 'object') {
        const nextDocExpiry: Record<string, string> = {};
    for (const d of p.documents || []) {
      if (d.expiryDate) {
        nextDocExpiry[d.documentType] = d.expiryDate;
      }
    }
    this.docExpiryDates = nextDocExpiry;

    this.form = { ...this.form, ...parsed };
        this.hasLocalEdits = true;
      }
    } catch {
      this.clearUnsavedDraft(p.supplierId);
    }
  }

  private clearUnsavedDraft(supplierId?: number): void {
    if (typeof sessionStorage === 'undefined') {
      return;
    }
    const targetId = supplierId ?? this.profile?.supplierId;
    if (!targetId) {
      return;
    }
    try {
      const prefix = `vp_unsaved_${targetId}_`;
      const keysToRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key && key.startsWith(prefix)) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        sessionStorage.removeItem(key);
      }
    } catch {
      // Ignore storage errors cleanly.
    }
  }

  syncWorksFromComm(): void {
    if (!this.form.worksSameAsComm) {
      return;
    }
    this.form.worksAddress = this.form.commAddress;
    this.form.worksAt = this.form.commAt;
    this.form.worksPost = this.form.commPost;
    this.form.worksTaluka = this.form.commTaluka;
    this.form.worksDistrict = this.form.commDistrict;
    this.form.worksState = this.form.commState;
    this.form.worksCountry = this.form.commCountry;
    this.form.worksPincode = this.form.commPincode;
  }

  private buildPayload(): Record<string, unknown> {
    if (this.form.worksSameAsComm) {
      this.syncWorksFromComm();
    }
    return {
      ...this.form,
      industryType: this.form.industryType || null,
      yearOfEstablishment: this.form.yearOfEstablishment === '' ? null : Number(this.form.yearOfEstablishment)
    };
  }

  private isNonEmpty(val: unknown): boolean {
    if (val === null || val === undefined) return false;
    return String(val).trim().length > 0;
  }

  getStepProgress(stepId: number): { completed: number; total: number; percent: number; isComplete: boolean } {
    const f = this.form;
    const checks: boolean[] = [];

    if (stepId === 1) {
      checks.push(
        this.isNonEmpty(f.vendorName),
        this.isNonEmpty(f.industryType),
        this.isNonEmpty(f.yearOfEstablishment),
        this.isNonEmpty(f.commAddress),
        this.isNonEmpty(f.commAt),
        this.isNonEmpty(f.commPost),
        this.isNonEmpty(f.commTaluka),
        this.isNonEmpty(f.commDistrict),
        this.isNonEmpty(f.commState),
        this.isNonEmpty(f.commCountry),
        /^\d{6}$/.test(String(f.commPincode || '').trim())
      );

      if (f.worksSameAsComm) {
        checks.push(
          this.isNonEmpty(f.commAddress),
          this.isNonEmpty(f.commDistrict),
          /^\d{6}$/.test(String(f.commPincode || '').trim())
        );
      } else {
        checks.push(
          this.isNonEmpty(f.worksAddress),
          this.isNonEmpty(f.worksAt),
          this.isNonEmpty(f.worksPost),
          this.isNonEmpty(f.worksTaluka),
          this.isNonEmpty(f.worksDistrict),
          this.isNonEmpty(f.worksState),
          this.isNonEmpty(f.worksCountry),
          /^\d{6}$/.test(String(f.worksPincode || '').trim())
        );
      }
    } else if (stepId === 2) {
      checks.push(
        this.isNonEmpty(f.contactFirstName),
        this.isNonEmpty(f.contactLastName),
        this.isNonEmpty(f.dob),
        this.isNonEmpty(f.mobile1),
        this.isNonEmpty(f.email1)
      );
    } else if (stepId === 3) {
      checks.push(
        /^[A-Z]{5}[0-9]{4}[A-Z]$/i.test(String(f.pan || '').trim()),
        f.gstRegistered === true
          ? /^[0-9A-Z]{15}$/i.test(String(f.gstNumber || '').trim())
          : this.isNonEmpty(f.gstNotRegisteredReason),
        this.isNonEmpty(f.bankName),
        this.isNonEmpty(f.bankBranch),
        this.isNonEmpty(f.bankAccountType),
        this.isNonEmpty(f.bankAccountNumber),
        this.isNonEmpty(f.bankIfscCode)
      );
    } else if (stepId === 4) {
      const hasCat = f.isMaterialSupplier || f.isServiceSupplier || f.isManufacturer || f.isAuthorizedDealer;
      checks.push(hasCat);

      if (f.isMaterialSupplier || f.isManufacturer || f.isAuthorizedDealer) {
        checks.push(this.isNonEmpty(f.scopeOfSupply));
      }
      if (f.isServiceSupplier) {
        checks.push(this.isNonEmpty(f.scopeOfServices));
      }
      if (f.isAuthorizedDealer) {
        checks.push(this.isNonEmpty(f.authorizedDealerDetails));
      }

      for (const opt of this.documentOptions) {
        if (this.isDocRequired(opt.type)) {
          checks.push(Boolean(this.getDocByType(opt.type)));
        }
      }
    } else if (stepId === 5) {
      checks.push(
        this.isNonEmpty(f.authorizedSignatoryName),
        this.isNonEmpty(f.authorizedSignatoryDesignation),
        f.declarationAccepted === true
      );
    }

    const total = checks.length;
    const completed = checks.filter(Boolean).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 100;
    return { completed, total, percent, isComplete: total > 0 && completed === total };
  }

  get overallProgress(): { completed: number; total: number; percent: number } {
    let completed = 0;
    let total = 0;
    for (const s of this.wizardSteps) {
      const p = this.getStepProgress(s.id);
      completed += p.completed;
      total += p.total;
    }
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, percent };
  }

  goToStep(stepId: number): void {
    if (stepId < 1 || stepId > this.wizardSteps.length) return;
    this.currentStep = stepId;
    this.errorMessage = '';
    this.successMessage = '';
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  prevStep(): void {
    if (this.currentStep > 1) {
      this.goToStep(this.currentStep - 1);
    }
  }

  nextStepOnly(): void {
    if (this.currentStep < this.wizardSteps.length) {
      this.goToStep(this.currentStep + 1);
    }
  }

  saveDraft(advanceToNext = false): void {
    if (!this.isEditable || this.savingDraft || this.submitting) {
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';
    this.savingDraft = true;

    this.vendorService.saveDraft(this.buildPayload()).subscribe({
      next: (res) => {
        this.savingDraft = false;
        if (res.success && res.data) {
          this.profile = res.data;
          this.hasLocalEdits = false;
          this.clearUnsavedDraft(res.data.supplierId);
          this.patchForm(res.data);
          if (advanceToNext && this.currentStep < this.wizardSteps.length) {
            this.currentStep += 1;
            this.successMessage = 'Progress saved. Continue with the next step.';
            if (typeof window !== 'undefined') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          } else {
            this.successMessage = 'Draft saved successfully.';
          }
        }
      },
      error: (err) => {
        this.savingDraft = false;
        this.errorMessage = err?.error?.message || 'Failed to save draft.';
      }
    });
  }

  async submitForApproval(): Promise<void> {
    if (!this.isEditable || this.submitting || this.savingDraft) {
      return;
    }

    const wasReopenedOrRejected =
      this.profile?.approvalStatus === 'REOPENED' || this.profile?.approvalStatus === 'REJECTED';

    const confirm = await Swal.fire({
      icon: 'question',
      title: wasReopenedOrRejected ? 'Resubmit Updated Profile?' : 'Submit Profile for Approval?',
      text: wasReopenedOrRejected
        ? 'Once resubmitted, Purchase Admin will review your updated fields/documents and approve or re-enable your quotation access.'
        : 'Once submitted, your profile and documents will be locked while Purchase Admin reviews them.',
      showCancelButton: true,
      confirmButtonText: wasReopenedOrRejected ? 'Yes, Resubmit Updates' : 'Yes, Submit',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#7e22ce',
      heightAuto: false
    });

    if (!confirm.isConfirmed) {
      return;
    }

    this.errorMessage = '';
    this.successMessage = '';
    this.submitting = true;

    this.vendorService.submitProfile(this.buildPayload()).subscribe({
      next: (res) => {
        this.submitting = false;
        if (res.success && res.data) {
          this.profile = res.data;
          this.hasLocalEdits = false;
          this.clearUnsavedDraft(res.data.supplierId);
          this.auth.updateStoredUser({
            approvalStatus: res.data.approvalStatus,
            approvalType: res.data.approvalType
          });
          this.patchForm(res.data);
          Swal.fire({
            icon: 'success',
            title: wasReopenedOrRejected ? 'Updates Resubmitted' : 'Submitted for Approval',
            text: wasReopenedOrRejected
              ? 'Your updated details have been sent to Purchase Admin. They will review your changes and approve/reactivate your vendor profile.'
              : 'Your vendor registration profile is now pending approval.',
            confirmButtonColor: '#7e22ce',
            heightAuto: false
          });
        }
      },
      error: (err) => {
        this.submitting = false;
        this.errorMessage = err?.error?.message || 'Failed to submit vendor profile.';
      }
    });
  }

  getDocByType(type: VendorDocumentType): VendorDocument | undefined {
    return this.profile?.documents?.find((d) => d.documentType === type);
  }

  isDocRequired(type: VendorDocumentType): boolean {
    if (type === 'PAN_CARD' || type === 'CANCELLED_CHEQUE' || type === 'INCORPORATION_CERTIFICATE') {
      return true;
    }
    if (type === 'GST_CERTIFICATE') {
      return this.form.gstRegistered === true;
    }
    if (type === 'AUTHORIZED_DEALER_CERTIFICATE') {
      return this.form.isAuthorizedDealer === true;
    }
    return false;
  }

  onFileSelected(type: VendorDocumentType, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';

    if (!file || !this.isEditable) {
      return;
    }

    const scrollSnapshot = this.captureScrollPosition();
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      this.docSuccessMessage = '';
      this.docErrorMessage = 'Only PDF, JPG, and PNG files are allowed.';
      this.restoreScrollPosition(scrollSnapshot);
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.docSuccessMessage = '';
      this.docErrorMessage = 'Document size must not exceed 5 MB.';
      this.restoreScrollPosition(scrollSnapshot);
      return;
    }

    this.docErrorMessage = '';
    this.docSuccessMessage = '';
    this.uploadingType = type;

    const expiryDate = this.docExpiryDates[type] || null;
    this.vendorService.uploadDocument(type, file, expiryDate).subscribe({
      next: (res) => {
        const beforeUpdateScroll = this.captureScrollPosition();
        this.uploadingType = null;
        if (res.success && res.data && this.profile) {
          this.mergeUploadedDocument(type, res.data);
        }
        this.docSuccessMessage = `${file.name} uploaded successfully.`;
        this.restoreScrollPosition(beforeUpdateScroll);
      },
      error: (err) => {
        const beforeUpdateScroll = this.captureScrollPosition();
        this.uploadingType = null;
        this.docErrorMessage = err?.error?.message || 'Document upload failed.';
        this.restoreScrollPosition(beforeUpdateScroll);
      }
    });
  }

  removeDocument(doc: VendorDocument): void {
    if (!this.isEditable || this.removingDocumentId !== null) {
      return;
    }

    const scrollSnapshot = this.captureScrollPosition();
    this.docErrorMessage = '';
    this.docSuccessMessage = '';
    this.removingDocumentId = doc.documentId;
    this.restoreScrollPosition(scrollSnapshot);

    this.vendorService.deleteDocument(doc.documentId).subscribe({
      next: () => {
        const beforeUpdateScroll = this.captureScrollPosition();
        this.removingDocumentId = null;
        if (this.profile) {
          this.profile = {
            ...this.profile,
            documents: (this.profile.documents ?? []).filter((d) => d.documentId !== doc.documentId)
          };
        }
        this.docSuccessMessage = `${doc.originalFileName} removed.`;
        this.restoreScrollPosition(beforeUpdateScroll);
      },
      error: (err) => {
        const beforeUpdateScroll = this.captureScrollPosition();
        this.removingDocumentId = null;
        this.docErrorMessage = err?.error?.message || 'Failed to delete document.';
        this.restoreScrollPosition(beforeUpdateScroll);
      }
    });
  }

  private mergeUploadedDocument(type: VendorDocumentType, uploadedDoc: VendorDocument): void {
    if (!this.profile) {
      return;
    }
    const remainingDocs = (this.profile.documents ?? []).filter((d) => d.documentType !== type);
    this.profile = {
      ...this.profile,
      documents: [...remainingDocs, uploadedDoc]
    };
  }

  private captureScrollPosition(): {
    windowX: number;
    windowY: number;
    containers: Array<{ el: HTMLElement; top: number; left: number }>;
  } {
    const containers: Array<{ el: HTMLElement; top: number; left: number }> = [];
    let parent = this.hostEl?.nativeElement?.parentElement ?? null;
    while (parent) {
      if (parent.scrollTop > 0 || parent.scrollLeft > 0) {
        containers.push({ el: parent, top: parent.scrollTop, left: parent.scrollLeft });
      }
      parent = parent.parentElement;
    }
    return {
      windowX: typeof window !== 'undefined' ? window.scrollX || document.documentElement.scrollLeft || 0 : 0,
      windowY: typeof window !== 'undefined' ? window.scrollY || document.documentElement.scrollTop || 0 : 0,
      containers
    };
  }

  private restoreScrollPosition(snapshot: {
    windowX: number;
    windowY: number;
    containers: Array<{ el: HTMLElement; top: number; left: number }>;
  }): void {
    const apply = () => {
      for (const item of snapshot.containers) {
        item.el.scrollTop = item.top;
        item.el.scrollLeft = item.left;
      }
      if (typeof window !== 'undefined') {
        window.scrollTo(snapshot.windowX, snapshot.windowY);
      }
    };
    apply();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => apply());
    }
  }

  downloadDocument(doc: VendorDocument): void {
    this.docErrorMessage = '';
    this.vendorService.downloadMyDocument(doc.documentId).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener');
        setTimeout(() => window.URL.revokeObjectURL(url), 10000);
      },
      error: (err) => {
        this.docErrorMessage = err?.error?.message || 'Unable to download document.';
      }
    });
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  statusLabel(status?: string): string {
    switch (status) {
      case 'PENDING_APPROVAL':
        return 'Pending Approval (Locked)';
      case 'APPROVED':
        return this.profile?.approvalType === 'LEGACY' ? 'Approved (Legacy)' : 'Approved';
      case 'REJECTED':
        return 'Rejected — Action Required';
      case 'REOPENED':
        return 'Reopened for Update';
      default:
        return 'Draft';
    }
  }
}
