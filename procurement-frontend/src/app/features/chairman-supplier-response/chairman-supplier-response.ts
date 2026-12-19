import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ChairmanEnquiryService } from '../../core/services/chairman-enquiry';
import {
  ChairmanFinalRateService,
  ChairmanFinalRate
} from '../../core/services/chairman-final-rate';
import {
  ChairmanSupplierTermsService,
  SupplierTermRow
} from '../../core/services/chairman-supplier-terms.service';
import {
  ChairmanSupplierDiscountService,
  SupplierDiscount,
  DiscountLevel,
  DiscountType
} from '../../core/services/chairman-supplier-discount.service';

/* =========================================================
   INTERFACES
   ========================================================= */

interface EnquiryItem {
  enquiry_item_id: number;
  enquiry_id: number;
  serial_number: number;
  item_code: string | null;
  item_name: string;
  unit: string | null;
  enquiry_quantity: string | number;
}

interface SupplierResponseItem {
  response_item_id?: number;
  enquiry_item_id?: number;
  quoted_quantity?: number | string | null;
  quoted_rate?: number | string | null;
  quoted_amount?: number | string | null;
  quoted_quantity_encrypted?: boolean;
  quoted_rate_encrypted?: boolean;
  response_encrypted?: boolean;
  remarks?: string;
  created_at?: string;
  updated_at?: string;
}

interface SupplierEnquiry {
  enquiry_supplier_id: number;
  enquiry_id: number;
  supplier_id: number;
  enquiry_number: string;
  division: string | null;
  enquiry_date: string | null;
  valid_up_to: string | null;
  pdf_file_name: string;
  enquiry_status: string;
  supplier_code: string;
  supplier_name: string;
  shared_at: string | null;
  response_status: string;
  submitted_at: string | null;
}

interface SupplierResponseData {
  response_id?: number;
  responseId?: number;
  status: string;
  submitted_at?: string | null;
  submittedAt?: string | null;
  locked_at?: string | null;
  lockedAt?: string | null;
  items: SupplierResponseItem[];
}

interface FinalRateRow {
  item: EnquiryItem;

  /* Supplier quotation */
  supplierQuantity: number | null;
  supplierRate: number | null;
  supplierAmount: number;

  /* Chairman final negotiation */
  finalRate: number | null;

  /* Always equal to supplier quantity. */
  finalQuantity: number | null;
  finalAmount: number;

  /* Supplier Amount - Final Amount (= the discount given on this item) */
  differenceAmount: number;

  /* Existing final-rate record ID */
  finalRateId: number | null;

  /* Item-wise discount entry (Rate-wise / Item Amount-wise levels) */
  discountMode: DiscountType;
  discountInput: number | null;

  /* UI state */
  saving: boolean;
  error: string;
}

/* =========================================================
   COMPONENT
   ========================================================= */

@Component({
  selector: 'app-chairman-supplier-response',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chairman-supplier-response.html',
  styleUrl: './chairman-supplier-response.scss'
})
export class ChairmanSupplierResponse implements OnInit {

  /* =======================================================
     SERVICES
     ======================================================= */

  private readonly chairmanEnquiryService = inject(ChairmanEnquiryService);
  private readonly chairmanFinalRateService = inject(ChairmanFinalRateService);
  private readonly chairmanSupplierTermsService = inject(ChairmanSupplierTermsService);
  private readonly chairmanSupplierDiscountService = inject(ChairmanSupplierDiscountService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  /* =======================================================
     DISCOUNT STATE

     TOTAL_AMOUNT_WISE (default) = the existing flow: the chairman
       types a final rate per item, then one discount on the total.
     RATE_WISE        = discount typed per item, on the supplier rate.
     ITEM_AMOUNT_WISE = discount typed per item, on the item amount.

     Rate-wise and item amount-wise discounts are turned into the
     item's final rate and saved through the existing final-rate API.
     Only the total-wise discount uses the supplier-discount API.
     ======================================================= */

  discountLevel: DiscountLevel = 'TOTAL_AMOUNT_WISE';

  /* Total-wise discount editor */
  discountType: DiscountType = 'PERCENTAGE';
  discountValue = 0;

  discountLoading = false;
  discountSaving = false;
  discountError = '';
  discountSuccess = '';
  savedDiscount: SupplierDiscount | null = null;

  /* =======================================================
     IDS
     ======================================================= */

  enquiryId = 0;
  enquirySupplierId = 0;
  supplierId = 0;

  /* =======================================================
     DATA
     ======================================================= */

  enquiry: SupplierEnquiry | null = null;
  items: EnquiryItem[] = [];
  supplierResponse: SupplierResponseData | null = null;
  finalRates: ChairmanFinalRate[] = [];
  rows: FinalRateRow[] = [];

  /* =======================================================
     GENERAL STATE
     ======================================================= */

  loading = false;
  finalRatesLoading = false;
  saving = false;
  errorMessage = '';
  finalRatesError = '';

  /* =======================================================
     DECRYPTION STATE
     ======================================================= */

  decrypted = false;
  decrypting = false;

  /* =======================================================
     SUPPLIER TERMS STATE
     ======================================================= */

  supplierTerms: SupplierTermRow[] = this.getDefaultSupplierTerms();

  /*
   * Existing DB record ID.
   * null = no terms record exists yet
   */
  supplierTermsId: number | null = null;

  /** CREATE-ONLY Terms: existing DB record means permanently locked. */
  supplierTermsLocked = false;

  termsLoading = false;
  termsSaving = false;
  termsError = '';
  termsSuccess = '';

  /* =======================================================
     INIT
     ======================================================= */

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const enquiryId = Number(params.get('id'));
      const supplierId = Number(params.get('supplierId'));

      if (!enquiryId || !supplierId) {
        this.errorMessage = 'Invalid enquiry or supplier ID';
        return;
      }

      this.enquiryId = enquiryId;
      this.enquirySupplierId = supplierId;

      this.loadSupplierResponse();
    });
  }

  /* =======================================================
     LOAD SUPPLIER RESPONSE
     ======================================================= */

  loadSupplierResponse(): void {
    this.loading = true;
    this.errorMessage = '';
    this.decrypted = false;

    this.chairmanEnquiryService
      .getSupplierResponse(this.enquiryId, this.enquirySupplierId)
      .subscribe({
        next: (response: any) => {
          if (!response?.success) {
            this.errorMessage =
              response?.message || 'Unable to load supplier response';
            this.loading = false;
            return;
          }

          const data = response?.data || {};
          const supplier = data?.supplier || null;

          this.enquiry = data?.enquiry
            ? {
                ...data.enquiry,
                supplier_id: Number(
                  supplier?.supplier_id || data?.enquiry?.supplier_id || 0
                ),
                supplier_code:
                  supplier?.supplier_code || data?.enquiry?.supplier_code || '',
                supplier_name:
                  supplier?.supplier_name || data?.enquiry?.supplier_name || '',
                shared_at:
                  supplier?.shared_at || data?.enquiry?.shared_at || null,
                response_status: data?.enquiry?.response_status || '',
                submitted_at: data?.enquiry?.submitted_at || null
              }
            : null;

          this.supplierId = Number(
            supplier?.supplier_id || data?.enquiry?.supplier_id || 0
          );

          this.items = Array.isArray(data?.items)
            ? data.items
            : Array.isArray(data?.enquiry?.items)
              ? data.enquiry.items
              : [];

          this.supplierResponse = data?.response || null;

          /* Resolve supplier master information. */
          this.resolveSupplierDetails();
        },

        error: (error) => {
          console.error('Supplier response API error:', error);

          this.errorMessage =
            error?.error?.message ||
            error?.message ||
            'Unable to load supplier response';

          this.loading = false;
        }
      });
  }

  /* =======================================================
     RESOLVE SUPPLIER DETAILS
     ======================================================= */

  resolveSupplierDetails(): void {
    if (!this.enquiryId || !this.enquirySupplierId) {
      this.loadFinalRates();
      return;
    }

    this.chairmanEnquiryService
      .getEnquirySuppliers(this.enquiryId)
      .subscribe({
        next: (response: any) => {
          if (response?.success && Array.isArray(response.data)) {
            const supplier = response.data.find(
              (item: any) =>
                Number(item.enquiry_supplier_id) ===
                Number(this.enquirySupplierId)
            );

            if (supplier) {
              this.supplierId = Number(supplier.supplier_id);

              this.enquiry = {
                ...(this.enquiry || ({} as SupplierEnquiry)),
                supplier_id: this.supplierId,
                supplier_code: supplier.supplier_code || '',
                supplier_name: supplier.supplier_name || '',
                shared_at: supplier.shared_at || null,
                response_status: supplier.response_status || '',
                submitted_at: supplier.submitted_at || null
              };
            }
          }

          this.loadFinalRates();
        },

        error: (error) => {
          console.error('Supplier details resolve error:', error);

          /* Do not block the page if the secondary lookup fails. */
          this.loadFinalRates();
        }
      });
  }

  /* =======================================================
     DECRYPT SUPPLIER RESPONSE
     ======================================================= */

  decryptSupplierResponse(): void {
    if (this.decrypted || this.decrypting) {
      return;
    }

    if (!this.enquiryId || !this.enquirySupplierId) {
      this.errorMessage = 'Invalid enquiry or supplier information';
      return;
    }

    this.decrypting = true;
    this.errorMessage = '';

    this.chairmanEnquiryService
      .decryptSupplierResponse(this.enquiryId, this.enquirySupplierId)
      .subscribe({
        next: (response: any) => {
          if (!response?.success) {
            this.errorMessage =
              response?.message || 'Unable to decrypt supplier response';
            this.decrypting = false;
            return;
          }

          const data = response?.data || {};

          this.supplierResponse = data?.response || null;

          if (data?.enquiry) {
            const supplier = data?.supplier || null;

            this.enquiry = {
              ...data.enquiry,
              supplier_id: Number(
                supplier?.supplier_id ||
                  data?.enquiry?.supplier_id ||
                  this.supplierId ||
                  0
              ),
              supplier_code:
                supplier?.supplier_code ||
                data?.enquiry?.supplier_code ||
                this.enquiry?.supplier_code ||
                '',
              supplier_name:
                supplier?.supplier_name ||
                data?.enquiry?.supplier_name ||
                this.enquiry?.supplier_name ||
                '',
              shared_at:
                supplier?.shared_at ||
                data?.enquiry?.shared_at ||
                this.enquiry?.shared_at ||
                null,
              submitted_at:
                data?.enquiry?.submitted_at ||
                this.enquiry?.submitted_at ||
                null
            };
          }

          if (data?.supplier?.supplier_id) {
            this.supplierId = Number(data.supplier.supplier_id);
          }

          /* Decrypted supplier response items. */
          if (Array.isArray(data?.items) && data.items.length > 0) {
            const has = (item: any, key: string) =>
              Object.prototype.hasOwnProperty.call(item, key);

            const hasSupplierQuoteFields = data.items.some(
              (item: any) =>
                item &&
                (has(item, 'quoted_quantity') ||
                  has(item, 'quoted_rate') ||
                  has(item, 'quoted_amount') ||
                  has(item, 'response_quantity') ||
                  has(item, 'rate'))
            );

            if (hasSupplierQuoteFields) {
              this.supplierResponse = {
                ...(this.supplierResponse || { status: '', items: [] }),
                items: data.items
              };
            } else {
              this.items = data.items;
            }
          }

          this.decrypted = true;

          /* Rebuild rows using the decrypted supplier quotation. */
          this.buildRows();

          this.decrypting = false;
        },

        error: (error) => {
          console.error('Supplier response decrypt error:', error);

          this.errorMessage =
            error?.error?.message ||
            error?.message ||
            'Unable to decrypt supplier response';

          this.decrypting = false;
          this.decrypted = false;
        }
      });
  }

  /* =======================================================
     LOAD FINAL RATES
     ======================================================= */

  loadFinalRates(): void {
    this.finalRatesLoading = true;
    this.finalRatesError = '';

    const meetingId = this.getMeetingId();
    const supplierId = this.supplierId || 0;

    if (!meetingId || !supplierId) {
      this.finalRates = [];
      this.buildRows();
      this.finalRatesLoading = false;
      this.loading = false;

      this.loadMeetingScopedData();
      return;
    }

    this.chairmanFinalRateService
      .getFinalRatesBySupplier(meetingId, this.enquiryId, supplierId)
      .subscribe({
        next: (response: any) => {
          if (response?.success) {
            this.finalRates = response.data || [];

            // Restore the saved discount level from the database before building
            // rows. Otherwise the component falls back to TOTAL_AMOUNT_WISE on
            // every page refresh and displays the wrong mode for saved RATE_WISE rows.
            const savedLevels = [...new Set(
              this.finalRates
                .map((rate: any) => String(rate?.discount_level || '').toUpperCase())
                .filter((level: string) =>
                  ['RATE_WISE', 'ITEM_AMOUNT_WISE', 'TOTAL_AMOUNT_WISE'].includes(level)
                )
            )];
            if (savedLevels.length > 0) {
              this.discountLevel = savedLevels[0] as DiscountLevel;
              if (savedLevels.length > 1) {
                this.finalRatesError =
                  'Saved final rates contain mixed discount levels. Please review existing records before saving more rates.';
              }
            }

            this.buildRows();
          } else {
            this.finalRatesError =
              response?.message || 'Unable to load final rates';
            this.finalRates = [];
            this.buildRows();
          }

          this.finalRatesLoading = false;
          this.loading = false;

          /* Terms and discount load independently of the final rates. */
          this.loadMeetingScopedData();
        },

        error: (error) => {
          console.error('Final rates loading error:', error);

          this.finalRates = [];
          this.buildRows();

          this.finalRatesLoading = false;
          this.loading = false;

          this.loadMeetingScopedData();
        }
      });
  }

  /** Supplier-level data that needs meeting + enquiry + supplier. */
  private loadMeetingScopedData(): void {
    this.loadSupplierTerms();
    this.loadSupplierDiscount();
  }

  /* =======================================================
     GET MEETING ID
     ======================================================= */

  getMeetingId(): number {
    const meetingId = Number(
      this.route.snapshot.queryParamMap.get('meetingId')
    );

    return meetingId || 0;
  }

  /* =======================================================
     BUILD NEGOTIATION ROWS
     ======================================================= */

  buildRows(): void {
    const responseItems: SupplierResponseItem[] = Array.isArray(
      this.supplierResponse?.items
    )
      ? this.supplierResponse!.items
      : [];

    /* Keep drafts the chairman already typed when rows are rebuilt. */
    const previousRows = this.rows;

    this.rows = this.items.map(item => {
      const responseItem = responseItems.find(
        response =>
          Number(response?.enquiry_item_id) === Number(item.enquiry_item_id)
      );

      const existingFinalRate = this.finalRates.find(
        rate => Number(rate.enquiry_item_id) === Number(item.enquiry_item_id)
      );

      const previous = previousRows.find(
        row => row.item.enquiry_item_id === item.enquiry_item_id
      );

      /* SUPPLIER QUANTITY */
      let supplierQuantity: number | null = null;

      if (
        this.decrypted &&
        responseItem &&
        responseItem.quoted_quantity !== null &&
        responseItem.quoted_quantity !== undefined &&
        responseItem.quoted_quantity !== ''
      ) {
        const value = Number(responseItem.quoted_quantity);

        if (Number.isFinite(value)) {
          supplierQuantity = value;
        }
      }

      /* SUPPLIER RATE */
      let supplierRate: number | null = null;

      if (
        this.decrypted &&
        responseItem &&
        responseItem.quoted_rate !== null &&
        responseItem.quoted_rate !== undefined &&
        responseItem.quoted_rate !== ''
      ) {
        const value = Number(responseItem.quoted_rate);

        if (Number.isFinite(value)) {
          supplierRate = value;
        }
      }

      /* SUPPLIER AMOUNT: QA = QQ × QR */
      let supplierAmount = 0;

      if (supplierQuantity !== null && supplierRate !== null) {
        supplierAmount = supplierQuantity * supplierRate;
      }

      /* FINAL QUANTITY: FQ = SUPPLIER QUANTITY */
      const finalQuantity = supplierQuantity;

      /* FINAL RATE: Total Amount Wise uses supplier rate as the unchanged item rate. */
      let finalRate: number | null = null;

      if (existingFinalRate?.final_rate !== null && existingFinalRate?.final_rate !== undefined) {
        const value = Number(existingFinalRate.final_rate);
        if (Number.isFinite(value)) finalRate = value;
      } else if (this.discountLevel === 'TOTAL_AMOUNT_WISE' && supplierRate !== null) {
        finalRate = supplierRate;
      }

      /* FINAL AMOUNT: FA = FQ × FR */
      // Total amount-wise starts from the supplier's unchanged quote. The backend
      // persists the authoritative final amount; do not calculate a discounted rate here.
      const finalAmount = this.discountLevel === 'TOTAL_AMOUNT_WISE'
        ? supplierAmount
        : (finalQuantity !== null && finalRate !== null ? finalQuantity * finalRate : 0);

      /* DIFFERENCE: DA = QA - FA */
      const differenceAmount = this.discountLevel === 'TOTAL_AMOUNT_WISE'
        ? 0
        : supplierAmount - finalAmount;

      return {
        item,
        supplierQuantity,
        supplierRate,
        supplierAmount,
        finalRate,
        finalQuantity,
        finalAmount,
        differenceAmount,
        finalRateId: existingFinalRate ? existingFinalRate.final_rate_id : null,
        discountMode: previous?.discountMode ?? 'PERCENTAGE',
        discountInput: previous?.discountInput ?? null,
        saving: false,
        error: ''
      };
    });

    /* Re-apply typed discounts now that supplier values are known. */
    this.rows.forEach(row => {
      if (!row.finalRateId && row.discountInput !== null) {
        this.applyItemDiscount(row);
      }
    });
  }

  /* =======================================================
     FINAL RATE CHANGE (direct entry — Total amount-wise level)
     ======================================================= */

  onFinalRateChange(row: FinalRateRow): void {
    if (row.finalRateId) {
      return;
    }

    /* Final quantity always equals supplier quantity. */
    row.finalQuantity = row.supplierQuantity;

    this.calculateRow(row);
  }

  /* =======================================================
     CALCULATE ROW
     ======================================================= */

  calculateRow(row: FinalRateRow): void {
    row.finalQuantity = row.supplierQuantity;

    const rate = Number(row.finalRate);

    const quantity =
      row.supplierQuantity !== null ? Number(row.supplierQuantity) : NaN;

    if (!Number.isFinite(rate) || rate < 0) {
      row.finalAmount = 0;
      row.differenceAmount = row.supplierAmount;
      return;
    }

    if (!Number.isFinite(quantity) || quantity < 0) {
      row.finalAmount = 0;
      row.differenceAmount = row.supplierAmount;
      return;
    }

    row.finalAmount = rate * quantity;
    row.differenceAmount = row.supplierAmount - row.finalAmount;
  }

  /* =======================================================
     ITEM-WISE DISCOUNT (Rate-wise / Item Amount-wise)
     ======================================================= */

  /** Rounded the same way the backend stores it (3 decimals). */
  private round3(value: number): number {
    return Math.round((value + Number.EPSILON) * 1000) / 1000;
  }

  get itemWiseDiscountActive(): boolean {
    return this.discountLevel !== 'TOTAL_AMOUNT_WISE';
  }

  setRowDiscountMode(row: FinalRateRow, mode: DiscountType): void {
    if (row.finalRateId || row.saving || row.discountMode === mode) {
      return;
    }

    row.discountMode = mode;
    this.applyItemDiscount(row);
  }

  onDiscountInput(row: FinalRateRow, value: number | string | null): void {
    if (row.finalRateId) {
      return;
    }

    row.discountInput =
      value === null || value === undefined || value === ''
        ? null
        : Number(value);

    this.applyItemDiscount(row);
  }

  /**
   * Turns the typed discount into this item's final rate.
   *
   * RATE_WISE        final rate = supplier rate - discount
   * ITEM_AMOUNT_WISE final rate = (supplier amount - discount) / qty
   *
   * The discount is either a fixed ₹ value or a % of the base.
   */
  applyItemDiscount(row: FinalRateRow): void {
    if (row.finalRateId || !this.itemWiseDiscountActive) {
      return;
    }

    row.error = '';

    const clear = (message = '') => {
      row.finalRate = null;
      row.error = message;
      this.calculateRow(row);
    };

    if (row.discountInput === null || Number.isNaN(row.discountInput)) {
      clear();
      return;
    }

    if (!this.decrypted || row.supplierRate === null) {
      clear('Decrypt the supplier response first');
      return;
    }

    const value = Number(row.discountInput);

    if (!Number.isFinite(value) || value < 0) {
      clear('Enter a valid discount');
      return;
    }

    if (row.discountMode === 'PERCENTAGE' && value > 100) {
      clear('Percentage must be between 0 and 100');
      return;
    }

    const quantity = Number(row.supplierQuantity);
    const byRate = this.discountLevel === 'RATE_WISE';
    const base = byRate ? Number(row.supplierRate) : row.supplierAmount;

    const discount =
      row.discountMode === 'PERCENTAGE' ? (base * value) / 100 : value;

    if (discount > base + 1e-9) {
      clear(
        byRate
          ? 'Discount cannot be more than the rate'
          : 'Discount cannot be more than the item amount'
      );
      return;
    }

    if (byRate) {
      row.finalRate = this.round3(Math.max(0, base - discount));
    } else {
      if (!Number.isFinite(quantity) || quantity <= 0) {
        clear('Supplier quantity is missing or invalid');
        return;
      }

      row.finalRate = this.round3(Math.max(0, base - discount) / quantity);
    }

    this.calculateRow(row);
  }

  /** Switch level. Typed (unsaved) discounts are cleared. */
  onDiscountLevelChange(level: DiscountLevel): void {
    if (this.levelLocked) {
      return;
    }

    this.discountLevel = level;
    this.discountError = '';
    this.discountSuccess = '';

    this.rows.forEach(row => {
      if (!row.finalRateId) {
        row.discountInput = null;
        // This is a server-owned value for TOTAL_AMOUNT_WISE, not a client calculation.
        row.finalRate = level === 'TOTAL_AMOUNT_WISE' ? row.supplierRate : null;
        row.error = '';
        if (level === 'TOTAL_AMOUNT_WISE') {
          row.finalQuantity = row.supplierQuantity;
          row.finalAmount = row.supplierAmount;
          row.differenceAmount = 0;
        } else {
          this.calculateRow(row);
        }
      }
    });
  }

  /**
   * One level per supplier: once any final rate or a total discount is
   * saved, the level can no longer be changed.
   */
  get levelLocked(): boolean {
    return this.rows.some(row => !!row.finalRateId) || !!this.savedDiscount;
  }

  get discountLevelHelp(): string {
    switch (this.discountLevel) {
      case 'RATE_WISE':
        return 'Enter a discount on the supplier rate of each item.';
      case 'ITEM_AMOUNT_WISE':
        return 'Enter a discount on the amount of each item.';
      default:
        return 'Supplier rates and quantities are used automatically. Discount applies only to the total.';
    }
  }

  /* =======================================================
     SAVE FINAL RATE
     ======================================================= */

  saveFinalRate(row: FinalRateRow): void {
    if (row.finalRateId) {
      row.error = 'Final rate is already saved and locked';
      row.saving = false;
      return;
    }

    row.error = '';
    row.saving = true;

    const finalRate = Number(row.finalRate);
    const finalQuantity = Number(row.supplierQuantity);

    /* Supplier response must be decrypted first. */
    if (!this.decrypted) {
      row.error =
        'Please decrypt the supplier response before entering final rate';
      row.saving = false;
      return;
    }

    if (!Number.isFinite(finalRate) || finalRate < 0) {
      row.error = this.itemWiseDiscountActive
        ? 'Please enter a valid discount'
        : 'Please enter a valid final rate';
      row.saving = false;
      return;
    }

    if (!Number.isFinite(finalQuantity) || finalQuantity <= 0) {
      row.error = 'Supplier quantity is missing or invalid';
      row.saving = false;
      return;
    }

    const meetingId = this.getMeetingId();

    if (!meetingId) {
      row.error = 'Meeting information is missing';
      row.saving = false;
      return;
    }

    const supplierId = this.supplierId || 0;

    if (!supplierId) {
      row.error = 'Supplier information is missing';
      row.saving = false;
      return;
    }

    this.chairmanFinalRateService
      .createFinalRate({
        meetingId,
        enquiryId: this.enquiryId,
        supplierId,
        enquiryItemId: row.item.enquiry_item_id,
        finalRate,
        finalQuantity,
        discountLevel: this.discountLevel,
        itemDiscountType: this.itemWiseDiscountActive ? row.discountMode : null,
        itemDiscountValue: this.itemWiseDiscountActive ? row.discountInput : null
      })
      .subscribe({
        next: (response: any) => {
          if (response?.success) {
            this.updateRowFromResponse(row, response.data);
          } else {
            row.error = response?.message || 'Unable to save final rate';
          }

          row.saving = false;
        },

        error: (error) => {
          console.error('Create final rate error:', error);

          row.error = error?.error?.message || 'Unable to save final rate';
          row.saving = false;
        }
      });
  }

  /* =======================================================
     UPDATE ROW FROM API RESPONSE
     ======================================================= */

  updateRowFromResponse(
    row: FinalRateRow,
    response: ChairmanFinalRate
  ): void {
    row.finalRateId = response.final_rate_id;
    row.finalRate = Number(response.final_rate);

    /* Always current supplier quantity. */
    row.finalQuantity = row.supplierQuantity;

    if (row.finalRate !== null && row.finalQuantity !== null) {
      row.finalAmount = row.finalRate * row.finalQuantity;
    } else {
      row.finalAmount = 0;
    }

    row.differenceAmount = row.supplierAmount - row.finalAmount;
    row.error = '';
    row.saving = false;
  }

  /* =======================================================
     TOTAL-WISE DISCOUNT (existing supplier-discount API)
     ======================================================= */

  loadSupplierDiscount(): void {
    const meetingId = this.getMeetingId();

    if (!meetingId || !this.enquiryId || !this.supplierId) return;

    this.discountLoading = true;
    this.discountError = '';

    this.chairmanSupplierDiscountService
      .getDiscount(meetingId, this.enquiryId, this.supplierId)
      .subscribe({
        next: response => {
          const saved = response?.data ?? null;

          /*
           * Item-wise discounts are stored as final rates. Only a
           * total-wise discount is read from this record. An older
           * rate-wise / item-amount-wise record is ignored.
           */
          if (saved) {
            this.savedDiscount = saved;

            // A supplier-level discount is only valid for TOTAL_AMOUNT_WISE.
            // Do not let a stale discount record silently replace an item-wise
            // level already persisted in chairman_final_rates.
            const savedRateLevel = this.finalRates
              .map((rate: any) => String(rate?.discount_level || '').toUpperCase())
              .find((level: string) =>
                ['RATE_WISE', 'ITEM_AMOUNT_WISE', 'TOTAL_AMOUNT_WISE'].includes(level)
              );
            if (savedRateLevel && savedRateLevel !== 'TOTAL_AMOUNT_WISE') {
              this.discountError =
                'Existing item-wise discount is already saved. Total amount-wise discount is not allowed for this supplier.';
              this.savedDiscount = null;
              this.discountLevel = savedRateLevel as DiscountLevel;
            } else {
              this.discountLevel = 'TOTAL_AMOUNT_WISE';
              this.discountType = saved.discount_type;
              this.discountValue = Number(saved.discount_value);
            }
          } else {
            this.savedDiscount = null;
          }

          this.discountLoading = false;
        },

        error: error => {
          console.error('Load discount error:', error);

          this.discountError =
            error?.error?.message || 'Unable to load discount.';

          this.discountLoading = false;
        }
      });
  }

  setTotalDiscountType(type: DiscountType): void {
    if (this.discountSaving || this.discountType === type) return;

    this.discountType = type;
    this.discountSuccess = '';
  }

  saveSupplierDiscount(): void {
    const meetingId = this.getMeetingId();

    const persistedLevel = this.finalRates
      .map((rate: any) => String(rate?.discount_level || '').toUpperCase())
      .find((level: string) =>
        ['RATE_WISE', 'ITEM_AMOUNT_WISE', 'TOTAL_AMOUNT_WISE'].includes(level)
      );
    if (persistedLevel && persistedLevel !== 'TOTAL_AMOUNT_WISE') {
      this.discountError =
        'An item-wise discount is already saved. You cannot add a total amount-wise discount.';
      return;
    }

    if (!meetingId || !this.enquiryId || !this.supplierId) {
      this.discountError =
        'Meeting, enquiry or supplier information is missing.';
      return;
    }

    const value = Number(this.discountValue);

    if (
      !Number.isFinite(value) ||
      value < 0 ||
      (this.discountType === 'PERCENTAGE' && value > 100)
    ) {
      this.discountError =
        'Enter a valid discount value (percentage must be 0–100).';
      return;
    }

    this.discountSaving = true;
    this.discountError = '';
    this.discountSuccess = '';

    // For total-wise discount, first persist each supplier-rate-derived final rate
    // so the backend can calculate and persist the gross/discount/net totals.
    const missingRows = this.rows.filter(row => !row.finalRateId);
    const saveRows = (index: number): void => {
      if (index >= missingRows.length) {
        this.persistTotalDiscount(meetingId, value);
        return;
      }
      const row = missingRows[index];
      if (row.supplierRate === null || row.supplierQuantity === null) {
        this.discountError = 'Supplier rate/quantity is missing for one or more items.';
        this.discountSaving = false;
        return;
      }
      this.chairmanFinalRateService.createFinalRate({
        meetingId,
        enquiryId: this.enquiryId,
        supplierId: this.supplierId,
        enquiryItemId: row.item.enquiry_item_id,
        finalRate: row.supplierRate,
        finalQuantity: row.supplierQuantity,
        discountLevel: 'TOTAL_AMOUNT_WISE'
      }).subscribe({
        next: (response: any) => {
          if (!response?.success) {
            this.discountError = response?.message || 'Unable to save item final rate.';
            this.discountSaving = false;
            return;
          }
          this.updateRowFromResponse(row, response.data);
          saveRows(index + 1);
        },
        error: (error: any) => {
          this.discountError = error?.error?.message || 'Unable to save item final rate.';
          this.discountSaving = false;
        }
      });
    };
    saveRows(0);
  }

  private persistTotalDiscount(meetingId: number, value: number): void {
    this.chairmanSupplierDiscountService
      .saveDiscount(
        meetingId,
        this.enquiryId,
        this.supplierId,
        'TOTAL_AMOUNT_WISE',
        this.discountType,
        value
      )
      .subscribe({
        next: response => {
          if (!response?.success) {
            this.discountError =
              response?.message || 'Unable to save discount.';
          } else {
            this.savedDiscount = response.data;
            this.discountLevel = 'TOTAL_AMOUNT_WISE';
            this.discountType = response.data.discount_type;
            this.discountValue = Number(response.data.discount_value);
            this.discountSuccess = 'Discount saved and locked successfully.';
          }

          this.discountSaving = false;
        },

        error: error => {
          this.discountError =
            error?.error?.message || 'Unable to save discount.';

          this.discountSaving = false;
        }
      });
  }

  /** Discount for the total-wise editor (never more than the base). */
  private discountFor(base: number): number {
    const value = Number(this.discountValue);

    if (
      !Number.isFinite(base) ||
      base <= 0 ||
      !Number.isFinite(value) ||
      value <= 0
    ) {
      return 0;
    }

    return Math.min(
      base,
      this.discountType === 'PERCENTAGE' ? (base * value) / 100 : value
    );
  }

  /* =======================================================
     TOTALS
     ======================================================= */

  /**
   * Total-wise : sum of the final amounts the chairman negotiated.
   * Item-wise  : sum of the supplier amounts (discounts come off it).
   */
  getGrossTotal(): number {
    if (!this.itemWiseDiscountActive && this.savedDiscount?.gross_total !== null && this.savedDiscount?.gross_total !== undefined) {
      return Number(this.savedDiscount.gross_total);
    }
    return this.rows.reduce(
      (sum, row) =>
        sum +
        Number(
          this.itemWiseDiscountActive ? row.supplierAmount : row.finalAmount
        ),
      0
    );
  }

  getTotalDiscountAmount(): number {
    if (!this.itemWiseDiscountActive) {
      if (this.savedDiscount?.discount_amount !== null && this.savedDiscount?.discount_amount !== undefined) {
        return Number(this.savedDiscount.discount_amount);
      }
      return this.round3(this.discountFor(this.getGrossTotal()));
    }

    /* Only items that already have a discount count. */
    return this.round3(
      this.rows.reduce(
        (sum, row) =>
          sum +
          (row.finalRate !== null && row.finalRate !== undefined
            ? Number(row.supplierAmount) - Number(row.finalAmount)
            : 0),
        0
      )
    );
  }

  getNetTotal(): number {
    if (!this.itemWiseDiscountActive && this.savedDiscount?.net_total !== null && this.savedDiscount?.net_total !== undefined) {
      return Number(this.savedDiscount.net_total);
    }
    return Math.max(
      0,
      this.round3(this.getGrossTotal() - this.getTotalDiscountAmount())
    );
  }

  /* =======================================================
     SUPPLIER TERMS — DEFAULT TERMS
     ======================================================= */

  getDefaultSupplierTerms(): SupplierTermRow[] {
    return [
      { term: 'Delivery', value: '' },
      { term: 'Packing & Forwarding', value: '' },
      { term: 'Payment', value: '' },
      { term: 'Taxes and Duties', value: '' },
      { term: 'Transport', value: '' }
    ];
  }

  /* =======================================================
     LOAD SUPPLIER TERMS
     ======================================================= */

  loadSupplierTerms(): void {
    if (
      !this.meetingIdAvailable() ||
      !this.enquiryId ||
      !this.supplierId
    ) {
      return;
    }

    const meetingId = this.getMeetingId();

    if (!meetingId) {
      return;
    }

    this.termsLoading = true;
    this.termsError = '';
    this.termsSuccess = '';

    this.chairmanSupplierTermsService
      .getTermsBySupplier(
        meetingId,
        Number(this.enquiryId),
        Number(this.supplierId)
      )
      .subscribe({
        next: (response: any) => {
          /* Existing Terms found. */
          if (response?.success && response?.data) {
            const data = response.data;

            this.supplierTermsId = Number(data.id);
            this.supplierTermsLocked = true;

            if (Array.isArray(data.terms_conditions)) {
              this.supplierTerms = data.terms_conditions.map((term: any) => ({
                id: term.id,
                term: term.term || '',
                value: term.value || ''
              }));
            } else {
              this.supplierTerms = this.getDefaultSupplierTerms();
            }
          } else {
            /* No existing terms. */
            this.supplierTermsId = null;
            this.supplierTermsLocked = false;
            this.supplierTerms = this.getDefaultSupplierTerms();
          }

          this.termsLoading = false;
        },

        error: (error: any) => {
          console.error('Load supplier terms error:', error);

          /* 404 means no Terms record yet. */
          if (error?.status === 404) {
            this.supplierTermsId = null;
            this.supplierTermsLocked = false;
            this.supplierTerms = this.getDefaultSupplierTerms();
            this.termsError = '';
          } else {
            this.termsError =
              error?.error?.message ||
              error?.message ||
              'Unable to load supplier terms.';
          }

          this.termsLoading = false;
        }
      });
  }

  /* =======================================================
     CHECK MEETING ID
     ======================================================= */

  private meetingIdAvailable(): boolean {
    return this.getMeetingId() > 0;
  }

  /* =======================================================
     ADD / REMOVE SUPPLIER TERM
     ======================================================= */

  addSupplierTerm(): void {
    if (this.supplierTermsLocked) {
      return;
    }

    this.supplierTerms.push({ term: '', value: '' });
  }

  removeSupplierTerm(index: number): void {
    if (this.supplierTermsLocked) {
      return;
    }

    /* Standard five terms cannot be removed. */
    if (index < 5) {
      return;
    }

    this.supplierTerms.splice(index, 1);
  }

  /* =======================================================
     SAVE SUPPLIER TERMS
     ======================================================= */

  saveSupplierTerms(): void {
    if (this.supplierTermsLocked || this.supplierTermsId) {
      this.supplierTermsLocked = true;
      this.termsError = '';
      this.termsSuccess = 'Terms & Conditions are already saved and locked.';
      return;
    }

    const meetingId = this.getMeetingId();

    if (!meetingId || !this.enquiryId || !this.supplierId) {
      this.termsError = 'Meeting, enquiry or supplier information is missing.';
      return;
    }

    const terms = this.supplierTerms
      .filter(
        term =>
          String(term.term || '').trim() !== '' &&
          String(term.value || '').trim() !== ''
      )
      .map(term => ({
        term: String(term.term || '').trim(),
        value: String(term.value || '').trim()
      }));

    if (!terms.length) {
      this.termsError = 'Please enter at least one Terms & Conditions value.';
      return;
    }

    this.termsSaving = true;
    this.termsError = '';
    this.termsSuccess = '';

    this.chairmanSupplierTermsService
      .createTerms({
        meetingId: Number(meetingId),
        enquiryId: Number(this.enquiryId),
        supplierId: Number(this.supplierId),
        termsConditions: terms as SupplierTermRow[]
      })
      .subscribe({
        next: (response: any) => {
          this.termsSaving = false;

          if (response?.success === false) {
            const message =
              response?.message || 'Unable to save Terms & Conditions.';

            if (String(message).toLowerCase().includes('already exist')) {
              this.supplierTermsLocked = true;

              if (response?.data?.id) {
                this.supplierTermsId = Number(response.data.id);
              }

              this.termsSuccess =
                'Terms & Conditions are already saved and locked.';
            } else {
              this.termsError = message;
            }

            return;
          }

          if (response?.data?.id) {
            this.supplierTermsId = Number(response.data.id);
          }

          this.supplierTermsLocked = true;
          this.termsSuccess =
            'Terms & Conditions saved successfully and locked.';
        },

        error: (error: any) => {
          console.error('Create supplier terms error:', error);

          this.termsSaving = false;

          const message =
            error?.error?.message ||
            error?.message ||
            'Unable to save Terms & Conditions.';

          if (String(message).toLowerCase().includes('already exist')) {
            this.supplierTermsLocked = true;

            if (error?.error?.data?.id) {
              this.supplierTermsId = Number(error.error.data.id);
            }

            this.termsError = '';
            this.termsSuccess =
              'Terms & Conditions are already saved and locked.';

            return;
          }

          this.termsError = message;
        }
      });
  }

  /* =======================================================
     DELETE SUPPLIER TERMS
     ======================================================= */

  deleteSupplierTerms(): void {
    this.supplierTermsLocked = true;
    this.termsError = 'Saved Terms & Conditions cannot be deleted or modified.';
  }

  /* =======================================================
     BACK
     ======================================================= */

  goBack(): void {
    const meetingId = this.getMeetingId();

    this.router.navigate(['/chairman/enquiries', this.enquiryId], {
      queryParams: meetingId ? { meetingId } : {}
    });
  }

  /* =======================================================
     REFRESH
     ======================================================= */

  refresh(): void {
    this.loadSupplierResponse();
  }

  /* =======================================================
     FORMATTERS
     ======================================================= */

  formatDate(date: string | null): string {
    if (!date) {
      return '-';
    }

    return new Date(date).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  formatDateTime(date: string | null): string {
    if (!date) {
      return '-';
    }

    return new Date(date).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  formatNumber(value: number | string | null): string {
    if (value === null || value === undefined || value === '') {
      return '-';
    }

    const numberValue = Number(value);

    if (!Number.isFinite(numberValue)) {
      return '-';
    }

    return numberValue.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 3
    });
  }

  /* =======================================================
     DIFFERENCE CLASS
     ======================================================= */

  getDifferenceClass(value: number): string {
    if (value > 0) {
      return 'difference-positive';
    }

    if (value < 0) {
      return 'difference-negative';
    }

    return 'difference-zero';
  }
}
