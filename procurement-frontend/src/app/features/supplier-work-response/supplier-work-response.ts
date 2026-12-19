import {
  Component,
  OnInit,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import Swal from 'sweetalert2';

import {
  SupplierWorkResponseService,
  SupplierWorkEnquiryRow,
  SupplierWorkEnquiryDetails
} from '../../core/services/supplier-work-response';


/* =========================================================
   SUPPLIER - WORK ENQUIRY QUOTATION

   One TOTAL amount + "This Quoted Rate Is Valid Until".
   Flow: fill form -> Submit Final Quotation -> enter password
         -> Submit -> SweetAlert2 "Are You Sure?" -> API.
   Nothing is saved unless the supplier confirms.
========================================================= */

@Component({
  selector: 'app-supplier-work-response',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './supplier-work-response.html',
  styleUrl: './supplier-work-response.scss'
})
export class SupplierWorkResponse
  implements OnInit {

  private readonly service =
    inject(SupplierWorkResponseService);


  /* ---------------- list ---------------- */

  enquiries: SupplierWorkEnquiryRow[] = [];

  loading = false;

  errorMessage = '';

  searchTerm = '';


  /* ---------------- detail ---------------- */

  details: SupplierWorkEnquiryDetails | null = null;

  detailLoading = false;

  /** ISO date from the server (the submission date). */
  today = '';

  totalAmount = '';

  rateValidUntil = '';

  remarks = '';

  formError = '';

  savingDraft = false;


  /* ---------------- final submit ---------------- */

  showPasswordModal = false;

  submitPassword = '';

  submitPasswordError = '';

  /** true while the confirm popup or the API call is running. */
  submitting = false;


  ngOnInit(): void {
    this.loadEnquiries();
  }


  /* =========================================================
     LIST
  ========================================================= */

  loadEnquiries(): void {

    this.loading = true;
    this.errorMessage = '';

    this.service.getMyEnquiries().subscribe({

      next: (response) => {

        this.enquiries =
          response.success
            ? (response.data || [])
            : [];

        if (!response.success) {
          this.errorMessage =
            response.message ||
            'Unable to load work enquiries';
        }

        this.loading = false;
      },

      error: (error) => {

        this.errorMessage =
          error?.error?.message ||
          'Unable to load work enquiries';

        this.loading = false;
      }
    });
  }

  get filteredEnquiries(): SupplierWorkEnquiryRow[] {

    const search =
      this.searchTerm.trim().toLowerCase();

    if (!search) {
      return this.enquiries;
    }

    return this.enquiries.filter(row =>
      (row.enquiry_number || '')
        .toLowerCase().includes(search) ||
      (row.division || '')
        .toLowerCase().includes(search)
    );
  }


  /* =========================================================
     DETAIL
  ========================================================= */

  openEnquiry(
    row: SupplierWorkEnquiryRow
  ): void {

    this.detailLoading = true;
    this.formError = '';
    this.errorMessage = '';

    this.service
      .getEnquiry(row.work_enquiry_id)
      .subscribe({

        next: (response) => {

          if (response.success) {
            this.applyDetails(response.data);
          } else {
            this.errorMessage =
              response.message ||
              'Unable to load work enquiry';
          }

          this.detailLoading = false;
        },

        error: (error) => {

          this.errorMessage =
            error?.error?.message ||
            'Unable to load work enquiry';

          this.detailLoading = false;
        }
      });
  }

  private applyDetails(
    data: SupplierWorkEnquiryDetails
  ): void {

    this.details = data;
    this.today = data.today;

    // saved draft values (validity date survives edits/reloads)
    this.totalAmount =
      data.response?.totalAmount || '';

    this.rateValidUntil =
      data.response?.rateValidUntil || '';

    this.remarks =
      data.response?.remarks || '';
  }

  backToList(): void {

    this.details = null;
    this.formError = '';
    this.closePasswordModal();
    this.loadEnquiries();
  }


  /* =========================================================
     STATE HELPERS
  ========================================================= */

  get isLocked(): boolean {

    const status =
      this.details?.response?.status ||
      this.details?.enquiry.response_status;

    return status === 'LOCKED' || status === 'SUBMITTED';
  }

  get deadlineExpired(): boolean {

    return Number(
      this.details?.enquiry
        .response_deadline_expired
    ) === 1;
  }

  get canEdit(): boolean {
    return !this.isLocked && !this.deadlineExpired;
  }

  statusLabel(status: string | null | undefined): string {

    switch (status) {
      case 'LOCKED':
      case 'SUBMITTED':
        return 'Submitted';
      case 'DRAFT':
        return 'Draft Saved';
      default:
        return 'Not Submitted';
    }
  }

  statusClass(status: string | null | undefined): string {

    switch (status) {
      case 'LOCKED':
      case 'SUBMITTED':
        return 'badge-submitted';
      case 'DRAFT':
        return 'badge-draft';
      default:
        return 'badge-pending';
    }
  }

  formatDate(
    value: string | null | undefined
  ): string {

    if (!value) {
      return '-';
    }

    // plain YYYY-MM-DD: format without timezone shifting
    const match =
      /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

    const date = match
      ? new Date(
          Number(match[1]),
          Number(match[2]) - 1,
          Number(match[3])
        )
      : new Date(value);

    if (Number.isNaN(date.getTime())) {
      return '-';
    }

    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  formatMoney(
    value: string | number | null | undefined
  ): string {

    if (value === null || value === undefined || value === '') {
      return '-';
    }

    return Number(value).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }


  /* =========================================================
     VALIDATION  (the backend validates again; never trusted)
  ========================================================= */

  private validateAmount(): string | null {

    const text = String(this.totalAmount ?? '').trim();

    if (!text) {
      return 'Please enter the total quoted amount.';
    }

    if (!/^\d+(\.\d{1,2})?$/.test(text)) {
      return 'Total amount must be a number with at most 2 decimal places.';
    }

    if (Number(text) <= 0) {
      return 'Total amount must be greater than zero.';
    }

    return null;
  }

  private validateValidity(): string | null {

    if (!this.rateValidUntil) {
      return 'Please select the date until which your quoted rate is valid.';
    }

    if (this.rateValidUntil < this.today) {
      return 'The rate validity date cannot be earlier than today (the submission date).';
    }

    return null;
  }


  /* =========================================================
     SAVE DRAFT
  ========================================================= */

  saveDraft(): void {

    if (
      !this.details ||
      !this.canEdit ||
      this.savingDraft ||
      this.submitting
    ) {
      return;
    }

    this.formError = '';

    const hasAmount =
      String(this.totalAmount ?? '').trim() !== '';

    const hasDate = !!this.rateValidUntil;

    if (!hasAmount && !hasDate) {
      this.formError =
        'Enter the total amount or the rate validity date to save a draft.';
      return;
    }

    if (hasAmount) {
      const amountError = this.validateAmount();
      if (amountError) {
        this.formError = amountError;
        return;
      }
    }

    if (hasDate) {
      const dateError = this.validateValidity();
      if (dateError) {
        this.formError = dateError;
        return;
      }
    }

    this.savingDraft = true;

    const payload: any = {
      remarks: this.remarks
    };

    if (hasAmount) {
      payload.totalAmount =
        String(this.totalAmount).trim();
    }

    if (hasDate) {
      payload.rateValidUntil = this.rateValidUntil;
    }

    this.service
      .saveDraft(this.details.enquiry.work_enquiry_id, payload)
      .subscribe({

        next: (response) => {

          this.savingDraft = false;

          if (response.success) {

            Swal.fire({
              icon: 'success',
              title: 'Draft Saved',
              text: 'Your quotation draft has been saved successfully.',
              confirmButtonText: 'OK',
              confirmButtonColor: '#7c3aed',
              heightAuto: false
            });

            this.reloadCurrent();

          } else {
            this.formError =
              response.message ||
              'Unable to save draft.';
          }
        },

        error: (error) => {

          this.savingDraft = false;

          this.formError =
            error?.error?.message ||
            'Unable to save draft.';
        }
      });
  }

  private reloadCurrent(): void {

    if (!this.details) {
      return;
    }

    this.service
      .getEnquiry(this.details.enquiry.work_enquiry_id)
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.applyDetails(response.data);
          }
        }
      });
  }


  /* =========================================================
     FINAL SUBMIT - step 1: validate, then ask for password
  ========================================================= */

  openSubmitConfirmation(): void {

    if (
      !this.details ||
      !this.canEdit ||
      this.submitting ||
      this.savingDraft
    ) {
      return;
    }

    this.formError =
      this.validateAmount() ||
      this.validateValidity() ||
      '';

    if (this.formError) {
      return;
    }

    this.submitPassword = '';
    this.submitPasswordError = '';
    this.showPasswordModal = true;
  }

  closePasswordModal(): void {

    if (this.submitting) {
      return;
    }

    this.showPasswordModal = false;
    this.submitPassword = '';
    this.submitPasswordError = '';
  }


  /* =========================================================
     FINAL SUBMIT - step 2: password entered, click Submit
     -> SweetAlert2 "Are You Sure?" -> only then the API call
  ========================================================= */

  async submitFinalQuotation(): Promise<void> {

    // duplicate-submission guard (covers double click + enter key)
    if (this.submitting || !this.details) {
      return;
    }

    if (!this.submitPassword.trim()) {
      this.submitPasswordError =
        'Please enter your password to submit.';
      return;
    }

    this.submitPasswordError = '';
    this.submitting = true;

    const result = await Swal.fire({
      icon: 'warning',
      title: 'Are You Sure?',
      text:
        'Are you sure you want to submit your final quotation? ' +
        'Please verify all details before proceeding.',
      showCancelButton: true,
      confirmButtonText: 'Yes, Submit',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#7c3aed',
      cancelButtonColor: '#6b7280',
      reverseButtons: true,
      focusCancel: true,
      allowOutsideClick: false,
      heightAuto: false
    });

    if (!result.isConfirmed) {

      // Cancel: nothing is sent or saved. Back to the form.
      this.submitting = false;
      this.showPasswordModal = false;
      this.submitPassword = '';
      this.submitPasswordError = '';
      return;
    }

    this.service
      .submit(
        this.details.enquiry.work_enquiry_id,
        {
          totalAmount: String(this.totalAmount).trim(),
          rateValidUntil: this.rateValidUntil,
          remarks: this.remarks,
          password: this.submitPassword
        }
      )
      .subscribe({

        next: (response) => {

          this.submitting = false;

          if (response.success) {

            this.showPasswordModal = false;
            this.submitPassword = '';

            Swal.fire({
              icon: 'success',
              title: 'Quotation Submitted',
              text:
                response.message ||
                'Your final quotation has been submitted successfully.',
              confirmButtonText: 'OK',
              confirmButtonColor: '#7c3aed',
              heightAuto: false
            });

            this.reloadCurrent();

          } else {
            this.handleSubmitFailure(response.message);
          }
        },

        error: (error) => {

          this.submitting = false;

          this.handleSubmitFailure(
            error?.error?.message
          );
        }
      });
  }

  private handleSubmitFailure(
    message: string | undefined
  ): void {

    const text =
      message ||
      'Unable to submit the quotation.';

    // wrong password keeps the password box open for a retry
    this.submitPassword = '';
    this.submitPasswordError = text;

    Swal.fire({
      icon: 'error',
      title: 'Submission Failed',
      text,
      confirmButtonText: 'OK',
      confirmButtonColor: '#7c3aed',
      heightAuto: false
    });
  }
}
