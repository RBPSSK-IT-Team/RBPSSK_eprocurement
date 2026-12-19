import {
  Component,
  OnInit,
  inject
} from '@angular/core';

import {
  CommonModule
} from '@angular/common';

import {
  ActivatedRoute,
  Router
} from '@angular/router';

import {
  ChairmanComparativeService,
  ComparativeResponse,
  ComparativeSupplier,
  ComparativeItem,
  ComparativeItemSupplier,
  ComparativeData,
  ComparativeFinalRate
} from '../../core/services/chairman-comparative';


@Component({
  selector: 'app-chairman-comparative',

  standalone: true,

  imports: [
    CommonModule
  ],

  templateUrl:
    './chairman-comparative.html',

  styleUrl:
    './chairman-comparative.scss'
})
export class ChairmanComparativeComponent
  implements OnInit {


  /* =====================================================
     SERVICES
  ====================================================== */

  private readonly service =
    inject(ChairmanComparativeService);

  private readonly route =
    inject(ActivatedRoute);

  private readonly router =
    inject(Router);


  /* =====================================================
     PARAMETERS
  ====================================================== */

  enquiryId = 0;

  meetingId: number | null = null;


  /* =====================================================
     STATE
  ====================================================== */

  loading = false;

  errorMessage = '';


  /*
   * API response.data
   */

  comparative:
    ComparativeData | null = null;


  /*
   * Currently expanded item
   */

  expandedItemId:
    number | null = null;


  /* =====================================================
     INITIALIZATION
  ====================================================== */

  ngOnInit(): void {

    /*
     * Get enquiryId from URL
     *
     * Example:
     *
     * /chairman/comparative/1
     */

    const id =
      Number(
        this.route.snapshot.paramMap.get(
          'enquiryId'
        )
      );


    /*
     * Get optional meetingId
     *
     * Example:
     *
     * /chairman/comparative/1?meetingId=2
     */

    const meeting =
      this.route.snapshot.queryParamMap.get(
        'meetingId'
      );


    this.enquiryId = id;


    this.meetingId =
      meeting &&
      Number.isFinite(Number(meeting))
        ? Number(meeting)
        : null;


    /*
     * Validate enquiry ID
     */

    if (!this.enquiryId) {

      this.errorMessage =
        'Invalid enquiry ID.';

      return;

    }


    /*
     * Load comparative
     */

    this.loadComparative();

  }


  /* =====================================================
     LOAD COMPARATIVE
  ====================================================== */

  loadComparative(): void {

    this.loading = true;

    this.errorMessage = '';


    this.service
      .getComparative(
        this.enquiryId,
        this.meetingId
      )
      .subscribe({

        next: (
          response: ComparativeResponse
        ) => {

          this.loading = false;


          if (
            response.success &&
            response.data
          ) {

            /*
             * Store response.data
             */

            this.comparative =
              response.data;


            /*
             * Backend can resolve meetingId automatically
             * from the enquiry when it is not supplied in
             * the URL. Store that resolved meetingId so
             * PDF export can use it.
             */

            const resolvedMeetingId =
              Number(
                response.data.meetingId
              );

            if (
              Number.isFinite(resolvedMeetingId) &&
              resolvedMeetingId > 0
            ) {

              this.meetingId =
                resolvedMeetingId;

            }


            /*
             * Reset expanded item
             */

            this.expandedItemId =
              null;


          } else {

            this.comparative = null;

            this.errorMessage =
              response.message ||
              'Unable to load comparative.';

          }

        },


        error: (error) => {

          this.loading = false;

          this.comparative = null;


          console.error(
            'Comparative API Error:',
            error
          );


          this.errorMessage =
            error?.error?.message ||
            'Unable to load comparative.';

        }

      });

  }


  /* =====================================================
     REFRESH
  ====================================================== */

  refresh(): void {

    this.loadComparative();

  }


  /* =====================================================
     BACK
  ====================================================== */

  goBack(): void {

    this.router.navigate([
      '/chairman/enquiries'
    ]);

  }


  /* =====================================================
     ITEM EXPANSION
  ====================================================== */

  toggleItem(
    itemId: number
  ): void {

    this.expandedItemId =
      this.expandedItemId === itemId
        ? null
        : itemId;

  }


  isExpanded(
    itemId: number
  ): boolean {

    return (
      this.expandedItemId === itemId
    );

  }


  /* =====================================================
     SUPPLIERS
  ====================================================== */

  get suppliers():
    ComparativeSupplier[] {

    return (
      this.comparative?.suppliers ||
      []
    );

  }


  /* =====================================================
     ITEMS
  ====================================================== */

  get items():
    ComparativeItem[] {

    return (
      this.comparative?.itemComparison ||
      []
    );

  }


  /* =====================================================
     FINAL RATES
  ====================================================== */

  get finalRates():
    ComparativeFinalRate[] {

    return (
      this.comparative?.finalRates ||
      []
    );

  }


  /* =====================================================
     SUBMITTED SUPPLIER COUNT
  ====================================================== */

  get submittedSupplierCount(): number {

    return Number(
      this.comparative?.summary
        ?.submittedSuppliers || 0
    );

  }


  /* =====================================================
     TOTAL SUPPLIER COUNT
  ====================================================== */

  get totalSupplierCount(): number {

    return Number(
      this.comparative?.summary
        ?.totalAssignedSuppliers || 0
    );

  }


  /* =====================================================
     QUOTED TOTAL
  ====================================================== */

  getQuotedTotal(
    supplier: ComparativeSupplier
  ): number {

    return Number(
      supplier?.quotedTotal || 0
    );

  }


  /* =====================================================
     FINAL TOTAL
     
     Uses supplier.finalTotal if backend provides it.
     
     Otherwise calculates total from final-rate records.
  ====================================================== */

  getFinalTotal(
    supplier: ComparativeSupplier
  ): number | null {

    /*
     * Backend already supplied finalTotal
     */

    if (
      supplier?.finalTotal !== null &&
      supplier?.finalTotal !== undefined &&
      supplier?.finalTotal !== ''
    ) {

      const value =
        Number(
          supplier.finalTotal
        );


      if (
        Number.isFinite(value)
      ) {

        return value;

      }

    }


    /*
     * Fallback:
     * Calculate from final rates.
     */

    const supplierRates =
      this.finalRates.filter(
        rate =>
          this.getFinalRateSupplierId(rate) ===
          Number(supplier.supplierId)
      );


    if (!supplierRates.length) {

      return null;

    }


    const total =
      supplierRates.reduce(
        (
          sum,
          rate
        ) => {

          const amount =
            this.getFinalRateAmount(
              rate
            );


          return (
            sum +
            (amount ?? 0)
          );

        },
        0
      );


    return total;

  }


  /* =====================================================
     DIFFERENCE TOTAL
     
     Quoted Total - Final Total
  ====================================================== */

  getDifferenceTotal(
    supplier: ComparativeSupplier
  ): number | null {

    const quoted =
      this.getQuotedTotal(
        supplier
      );


    const final =
      this.getFinalTotal(
        supplier
      );


    if (final === null) {

      return null;

    }


    return quoted - final;

  }


  /* =====================================================
     ITEM → SUPPLIER DATA
  ====================================================== */

  getItemSupplier(
    item: ComparativeItem,
    supplierId: number
  ): ComparativeItemSupplier | null {

    if (
      !item?.suppliers
    ) {

      return null;

    }


    return (
      item.suppliers[
        String(supplierId)
      ] || null
    );

  }


  /* =====================================================
     FINAL RATE FOR ITEM + SUPPLIER
     
     This is the main method used by HTML
     for the Chairman Finalization box.
  ====================================================== */

  getFinalRate(
    supplierId: number,
    enquiryItemId: number
  ): ComparativeFinalRate | null {

    if (
      !this.finalRates.length
    ) {

      return null;

    }


    const found =
      this.finalRates.find(
        rate =>

          this.getFinalRateSupplierId(
            rate
          ) === Number(supplierId)

          &&

          this.getFinalRateItemId(
            rate
          ) === Number(enquiryItemId)
      );


    return found || null;

  }


  /* =====================================================
     FINAL RATE SUPPLIER ID
     
     Supports:
       supplierId
       supplier_id
  ====================================================== */

  private getFinalRateSupplierId(
    rate: any
  ): number {

    return Number(
      rate?.supplierId ??
      rate?.supplier_id ??
      0
    );

  }


  /* =====================================================
     FINAL RATE ITEM ID
     
     Supports:
       enquiryItemId
       enquiry_item_id
  ====================================================== */

  private getFinalRateItemId(
    rate: any
  ): number {

    return Number(
      rate?.enquiryItemId ??
      rate?.enquiry_item_id ??
      0
    );

  }


  /* =====================================================
     FINAL RATE VALUE
     
     Supports:
       finalRate
       final_rate
  ====================================================== */

  getFinalRateValue(
    rate: ComparativeFinalRate | null
  ): number | null {

    if (!rate) {

      return null;

    }


    const value =
      Number(
        (rate as any)?.finalRate ??
        (rate as any)?.final_rate
      );


    return Number.isFinite(value)
      ? value
      : null;

  }


  /* =====================================================
     FINAL QUANTITY VALUE
     
     Supports:
       finalQuantity
       final_quantity
  ====================================================== */

  getFinalQuantityValue(
    rate: ComparativeFinalRate | null
  ): number | null {

    if (!rate) {

      return null;

    }


    const value =
      Number(
        (rate as any)?.finalQuantity ??
        (rate as any)?.final_quantity
      );


    return Number.isFinite(value)
      ? value
      : null;

  }


  /* =====================================================
     FINAL AMOUNT VALUE
     
     Supports:
       finalAmount
       final_amount
  ====================================================== */

  getFinalRateAmount(
    rate: ComparativeFinalRate | null
  ): number | null {

    if (!rate) {

      return null;

    }


    const value =
      Number(
        (rate as any)?.finalAmount ??
        (rate as any)?.final_amount
      );


    return Number.isFinite(value)
      ? value
      : null;

  }


  /* =====================================================
     DIFFERENCE AMOUNT
     
     Supports:
       differenceAmount
       difference_amount
  ====================================================== */

  getFinalDifferenceAmount(
    rate: ComparativeFinalRate | null
  ): number | null {

    if (!rate) {

      return null;

    }


    const value =
      Number(
        (rate as any)?.differenceAmount ??
        (rate as any)?.difference_amount
      );


    return Number.isFinite(value)
      ? value
      : null;

  }


  /* =====================================================
     LOWEST RATE
  ====================================================== */

  getLowestRate(
    item: ComparativeItem
  ): number | null {

    const rates =
      this.suppliers

        .map(
          supplier => {

            const data =
              this.getItemSupplier(
                item,
                supplier.supplierId
              );


            return (
              data?.rate !== null &&
              data?.rate !== undefined &&
              data?.rate !== ''
            )
              ? Number(data.rate)
              : null;

          }
        )

        .filter(
          rate =>
            rate !== null &&
            Number.isFinite(rate)
        ) as number[];


    if (!rates.length) {

      return null;

    }


    return Math.min(...rates);

  }


  /* =====================================================
     LOWEST RATE CHECK
  ====================================================== */

  isLowestRate(
    item: ComparativeItem,
    supplierId: number
  ): boolean {

    const data =
      this.getItemSupplier(
        item,
        supplierId
      );


    if (!data) {

      return false;

    }


    const lowest =
      this.getLowestRate(
        item
      );


    return (
      lowest !== null &&
      Number(data.rate) === lowest
    );

  }


  /* =====================================================
     CURRENCY FORMAT
  ====================================================== */

  formatCurrency(
    value:
      string |
      number |
      null |
      undefined
  ): string {

    if (
      value === null ||
      value === undefined ||
      value === ''
    ) {

      return '—';

    }


    const number =
      Number(value);


    if (
      !Number.isFinite(number)
    ) {

      return '—';

    }


    return number.toLocaleString(
      'en-IN',
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }
    );

  }


  /* =====================================================
     NUMBER FORMAT
  ====================================================== */

  formatNumber(
    value:
      string |
      number |
      null |
      undefined
  ): string {

    if (
      value === null ||
      value === undefined ||
      value === ''
    ) {

      return '—';

    }


    const number =
      Number(value);


    if (
      !Number.isFinite(number)
    ) {

      return '—';

    }


    return number.toLocaleString(
      'en-IN',
      {
        minimumFractionDigits: 0,
        maximumFractionDigits: 3
      }
    );

  }


  /* =====================================================
     STATUS CLASS
  ====================================================== */

  getStatusClass(
    status:
      string |
      null |
      undefined
  ): string {

    switch (
      String(status || '')
        .toUpperCase()
    ) {

      case 'LOCKED':

        return 'status-locked';


      case 'SUBMITTED':

        return 'status-submitted';


      case 'DRAFT':

        return 'status-draft';


      default:

        return 'status-pending';

    }

  }


  /* =====================================================
     TRACK SUPPLIER
  ====================================================== */

  trackBySupplier(
    index: number,
    supplier: ComparativeSupplier
  ): number {

    return supplier.supplierId;

  }


  /* =====================================================
     TRACK ITEM
  ====================================================== */

  trackByItem(
    index: number,
    item: ComparativeItem
  ): number {

    return item.enquiryItemId;

  }


  /* =====================================================
     EXPORT PDF
  ====================================================== */

  exportPdf(): void {

    /*
     * Prefer the meetingId resolved by the backend.
     *
     * If it is not available, use the meetingId
     * received from the URL query parameter.
     */

    const resolvedMeetingId =
      Number(
        this.comparative?.meetingId ??
        this.meetingId
      );


    /*
     * Meeting ID is required for PDF generation.
     */

    if (
      !Number.isFinite(resolvedMeetingId) ||
      resolvedMeetingId <= 0
    ) {

      this.errorMessage =
        'Meeting information is not available for PDF generation.';

      return;

    }


    this.loading = true;

    this.errorMessage = '';


    /*
     * Generate PDF from backend.
     */

    this.service
      .exportMeetingPdf(
        resolvedMeetingId
      )
      .subscribe({

        next: (blob: Blob) => {

          this.loading = false;


          /*
           * Create temporary browser URL
           * and download the generated PDF.
           */

          const url =
            window.URL.createObjectURL(blob);


          const anchor =
            document.createElement('a');


          anchor.href = url;

          anchor.download =
            `Meeting_${resolvedMeetingId}_Comparative.pdf`;


          document.body.appendChild(
            anchor
          );

          anchor.click();

          document.body.removeChild(
            anchor
          );


          /*
           * Release temporary object URL
           * after browser has started download.
           */

          window.setTimeout(() => {

            window.URL.revokeObjectURL(
              url
            );

          }, 100);

        },


        error: (error) => {

          this.loading = false;


          console.error(
            'Comparative PDF Error:',
            error
          );


          this.errorMessage =
            error?.error?.message ||
            'Unable to generate comparative PDF.';

        }

      });

  }


  /* =====================================================
     PROCEED TO FINAL RATE
  ====================================================== */

  proceedToFinalRate(): void {

    console.log(
      'Proceed to Final Rate:',
      this.enquiryId
    );

  }

}