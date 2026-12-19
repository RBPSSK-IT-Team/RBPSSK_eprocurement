import {
  Component,
  OnInit,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  ActivatedRoute,
  Router
} from '@angular/router';

import Swal from 'sweetalert2';

import {
  ChairmanWorkComparativeService,
  WorkComparativeData,
  WorkComparativeSupplier,
  DiscountType
} from '../../core/services/chairman-work-comparative';

import {
  ChairmanComparativeService
} from '../../core/services/chairman-comparative';


interface DiscountForm {
  type: DiscountType;
  value: string;
  saving: boolean;
  error: string;
}


/* =========================================================
   CHAIRMAN - WORK ENQUIRY COMPARATIVE

   * Supplier total quoted amount (gross)
   * Rate validity date + Valid / Expired
   * Discount on the TOTAL amount only: Fixed (₹) or Percentage (%)
   * Gross / Discount / Net come from the backend only
========================================================= */

@Component({
  selector: 'app-chairman-work-comparative',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './chairman-work-comparative.html',
  styleUrl: './chairman-work-comparative.scss'
})
export class ChairmanWorkComparative
  implements OnInit {

  private readonly route =
    inject(ActivatedRoute);

  private readonly router =
    inject(Router);

  private readonly workService =
    inject(ChairmanWorkComparativeService);

  private readonly comparativeService =
    inject(ChairmanComparativeService);


  workEnquiryId = 0;

  meetingId: number | null = null;

  fromSource: string | null = null;

  data: WorkComparativeData | null = null;

  loading = false;

  errorMessage = '';

  downloadingPdf = false;

  forms: Record<number, DiscountForm> = {};


  ngOnInit(): void {

    this.workEnquiryId =
      Number(this.route.snapshot.paramMap.get('workEnquiryId'));

    const meetingParam =
      this.route.snapshot.queryParamMap.get('meetingId');

    this.meetingId =
      meetingParam ? Number(meetingParam) : null;

    this.fromSource =
      this.route.snapshot.queryParamMap.get('from');

    if (!this.workEnquiryId) {
      this.errorMessage = 'Invalid work enquiry.';
      return;
    }

    this.load();
  }


  /* =========================================================
     LOAD
  ========================================================= */

  load(): void {

    this.loading = true;
    this.errorMessage = '';

    this.workService
      .getComparative(this.workEnquiryId, this.meetingId)
      .subscribe({

        next: (response) => {

          if (response.success) {

            this.data = response.data;
            this.meetingId = response.data.meetingId;

            // keep what the Chairman is typing across reloads
            response.data.suppliers.forEach(supplier => {
              if (!this.forms[supplier.supplierId]) {
                this.forms[supplier.supplierId] = {
                  type: 'PERCENTAGE',
                  value: '',
                  saving: false,
                  error: ''
                };
              }
            });

          } else {
            this.errorMessage =
              response.message ||
              'Unable to load the work comparative';
          }

          this.loading = false;
        },

        error: (error) => {

          this.errorMessage =
            error?.error?.message ||
            'Unable to load the work comparative';

          this.loading = false;
        }
      });
  }

  back(): void {

    if (this.fromSource === 'work-enquiries') {
      this.router.navigate(['/chairman/work-enquiries']);
    } else if (this.meetingId) {
      this.router.navigate(
        ['/chairman/meetings', this.meetingId]
      );
    } else {
      this.router.navigate(['/chairman/meetings']);
    }
  }


  /* =========================================================
     DISCOUNT
  ========================================================= */

  canApplyDiscount(
    supplier: WorkComparativeSupplier
  ): boolean {

    return supplier.hasSubmitted && !supplier.discountSaved;
  }

  private validateForm(
    form: DiscountForm
  ): string | null {

    const text = String(form.value ?? '').trim();

    if (!text) {
      return 'Enter the discount value.';
    }

    const pattern =
      form.type === 'FIXED'
        ? /^\d+(\.\d{1,2})?$/
        : /^\d+(\.\d{1,3})?$/;

    if (!pattern.test(text)) {
      return form.type === 'FIXED'
        ? 'Enter a valid amount (max 2 decimals).'
        : 'Enter a valid percentage (max 3 decimals).';
    }

    if (form.type === 'PERCENTAGE' && Number(text) > 100) {
      return 'Percentage cannot exceed 100.';
    }

    return null;
  }

  async applyDiscount(
    supplier: WorkComparativeSupplier
  ): Promise<void> {

    const form = this.forms[supplier.supplierId];

    if (
      !form ||
      form.saving ||
      !this.canApplyDiscount(supplier) ||
      !this.meetingId
    ) {
      return;
    }

    const validationError = this.validateForm(form);

    form.error = validationError || '';

    if (validationError) {
      return;
    }

    const label =
      form.type === 'FIXED'
        ? `₹ ${form.value}`
        : `${form.value}%`;

    const expiredNote =
      supplier.validityStatus === 'EXPIRED'
        ? ' Note: this supplier\'s quoted rate has EXPIRED.'
        : '';

    const result = await Swal.fire({
      icon: 'question',
      title: 'Apply Discount?',
      text:
        `Apply a ${label} discount on the total quoted amount of ` +
        `${supplier.supplierName}? A saved discount cannot be changed.` +
        expiredNote,
      showCancelButton: true,
      confirmButtonText: 'Yes, Apply',
      cancelButtonText: 'Cancel',
      confirmButtonColor: '#7c3aed',
      cancelButtonColor: '#6b7280',
      reverseButtons: true,
      heightAuto: false
    });

    if (!result.isConfirmed) {
      return;
    }

    form.saving = true;

    this.workService
      .applyDiscount(
        this.workEnquiryId,
        supplier.supplierId,
        {
          meetingId: this.meetingId,
          discountType: form.type,
          discountValue: String(form.value).trim()
        }
      )
      .subscribe({

        next: (response) => {

          form.saving = false;

          if (response.success) {

            Swal.fire({
              icon: 'success',
              title: 'Discount Saved',
              text: 'The discount has been applied.',
              confirmButtonText: 'OK',
              confirmButtonColor: '#7c3aed',
              heightAuto: false
            });

            // figures always come back from the backend
            this.load();

          } else {
            form.error =
              response.message || 'Unable to save the discount.';
          }
        },

        error: (error) => {

          form.saving = false;

          form.error =
            error?.error?.message ||
            'Unable to save the discount.';

          // someone else saved first: show the stored values
          if (error?.status === 409) {
            this.load();
          }
        }
      });
  }


  /* =========================================================
     MEETING PDF  (all enquiries of the meeting)
  ========================================================= */

  downloadMeetingPdf(): void {

    if (!this.meetingId || this.downloadingPdf) {
      return;
    }

    const meetingId = this.meetingId;

    this.downloadingPdf = true;

    this.comparativeService
      .exportMeetingPdf(meetingId)
      .subscribe({

        next: (blob: Blob) => {

          this.downloadingPdf = false;

          const url = window.URL.createObjectURL(blob);

          const anchor = document.createElement('a');

          anchor.href = url;
          anchor.download =
            `Meeting_${meetingId}_Comparative.pdf`;

          document.body.appendChild(anchor);
          anchor.click();
          document.body.removeChild(anchor);

          window.URL.revokeObjectURL(url);
        },

        error: () => {

          this.downloadingPdf = false;

          Swal.fire({
            icon: 'error',
            title: 'Download Failed',
            text: 'Unable to generate the meeting PDF.',
            confirmButtonColor: '#7c3aed',
            heightAuto: false
          });
        }
      });
  }


  /* =========================================================
     FORMAT
  ========================================================= */

  formatDate(
    value: string | null | undefined
  ): string {

    if (!value) {
      return '-';
    }

    const match =
      /^(\d{4})-(\d{2})-(\d{2})/.exec(value);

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
    value: string | null | undefined
  ): string {

    if (value === null || value === undefined || value === '') {
      return '-';
    }

    return '₹ ' + Number(value).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  discountTypeLabel(
    supplier: WorkComparativeSupplier
  ): string {

    return supplier.discountType === 'PERCENTAGE'
      ? 'Percentage (%)'
      : 'Fixed Amount (₹)';
  }

  discountValueLabel(
    supplier: WorkComparativeSupplier
  ): string {

    return supplier.discountType === 'PERCENTAGE'
      ? `${supplier.discountValue}%`
      : this.formatMoney(supplier.discountValue);
  }
}
