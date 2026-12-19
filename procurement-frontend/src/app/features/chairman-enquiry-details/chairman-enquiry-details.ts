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
  ChairmanEnquiryService,
  ChairmanEnquiry,
  ChairmanEnquiryItem,
  ChairmanSupplier
} from '../../core/services/chairman-enquiry';

import {
  ChairmanMeetingService
} from '../../core/services/chairman-meeting';


@Component({
  selector: 'app-chairman-enquiry-details',

  standalone: true,

  imports: [
    CommonModule
  ],

  templateUrl: './chairman-enquiry-details.html',

  styleUrl: './chairman-enquiry-details.css'
})
export class ChairmanEnquiryDetails
  implements OnInit {


  /* =========================================================
     SERVICES
  ========================================================= */

  private readonly chairmanEnquiryService =
    inject(ChairmanEnquiryService);

  private readonly chairmanMeetingService =
    inject(ChairmanMeetingService);

  private readonly route =
    inject(ActivatedRoute);

  private readonly router =
    inject(Router);


  /* =========================================================
     DATA
  ========================================================= */

  enquiry: ChairmanEnquiry | null = null;

  items: ChairmanEnquiryItem[] = [];

  suppliers: ChairmanSupplier[] = [];


  /* =========================================================
     STATE
  ========================================================= */

  enquiryId = 0;

  meetingId = 0;

  loading = false;

  suppliersLoading = false;

  meetingLoading = false;

  errorMessage = '';

  suppliersErrorMessage = '';

  meetingErrorMessage = '';


  /* =========================================================
     INIT
  ========================================================= */

  ngOnInit(): void {

    /*
     * ---------------------------------------------------------
     * Read enquiry ID from route
     * ---------------------------------------------------------
     */

    this.route.paramMap.subscribe(params => {

      const id =
        Number(
          params.get('id')
        );


      if (
        !Number.isInteger(id) ||
        id <= 0
      ) {

        this.errorMessage =
          'Invalid enquiry ID';

        return;

      }


      this.enquiryId = id;


      /*
       * Load enquiry and suppliers
       */

      this.loadEnquiry();

      this.loadSuppliers();


      /*
       * Try to get meeting ID
       *
       * First preference:
       * URL query parameter
       *
       * If not available:
       * Find meeting from enquiry ID
       */

      this.loadMeetingId();

    });


    /*
     * ---------------------------------------------------------
     * Read meeting ID from query parameter
     *
     * Example:
     *
     * /chairman/enquiries/3?meetingId=1
     * ---------------------------------------------------------
     */

    this.route.queryParamMap.subscribe(params => {

      const meetingId =
        Number(
          params.get('meetingId')
        );


      if (
        Number.isInteger(meetingId) &&
        meetingId > 0
      ) {

        this.meetingId =
          meetingId;


        console.log(
          'Chairman Enquiry Details - Meeting ID from URL:',
          this.meetingId
        );

      }

    });

  }


  /* =========================================================
     LOAD MEETING ID
  ========================================================= */

  loadMeetingId(): void {

    /*
     * If meetingId is already available from URL,
     * no backend lookup is required.
     */

    if (this.meetingId > 0) {

      return;

    }


    if (!this.enquiryId) {

      return;

    }


    this.meetingLoading = true;

    this.meetingErrorMessage = '';


    this.chairmanMeetingService
      .getMeetingByEnquiryId(
        this.enquiryId
      )
      .subscribe({

        next: (response) => {

          console.log(
            'Meeting by enquiry response:',
            response
          );


          if (
            response?.success &&
            response?.data
          ) {

            this.meetingId =
              Number(
                response.data.meeting_id
              );


            console.log(
              'Chairman Enquiry Details - Meeting ID from backend:',
              this.meetingId
            );


          } else {

            this.meetingId = 0;

            this.meetingErrorMessage =
              response?.message ||
              'No committee meeting found for this enquiry';

          }


          this.meetingLoading = false;

        },


        error: (error) => {

          console.error(
            'Get meeting by enquiry error:',
            error
          );


          this.meetingId = 0;


          this.meetingErrorMessage =
            error?.error?.message ||
            'Unable to find committee meeting for this enquiry';


          this.meetingLoading = false;

        }

      });

  }


  /* =========================================================
     LOAD ENQUIRY
  ========================================================= */

  loadEnquiry(): void {

    if (!this.enquiryId) {

      return;

    }


    this.loading = true;

    this.errorMessage = '';


    this.chairmanEnquiryService
      .getEnquiryDetails(
        this.enquiryId
      )
      .subscribe({

        next: (response: any) => {

          console.log(
            'Chairman enquiry details API response:',
            response
          );


          if (response?.success) {

            this.enquiry =
              response.data;


            this.items =
              Array.isArray(
                response.data?.items
              )
                ? response.data.items
                : [];


          } else {

            this.enquiry = null;

            this.items = [];

            this.errorMessage =
              response?.message ||
              'Unable to load enquiry details';

          }


          this.loading = false;

        },


        error: (error) => {

          console.error(
            'Chairman enquiry details error:',
            error
          );


          this.errorMessage =
            error?.error?.message ||
            'Unable to load enquiry details';


          this.loading = false;

        }

      });

  }


  /* =========================================================
     LOAD SUPPLIERS
  ========================================================= */

  loadSuppliers(): void {

    if (!this.enquiryId) {

      return;

    }


    this.suppliersLoading = true;

    this.suppliersErrorMessage = '';


    this.chairmanEnquiryService
      .getEnquirySuppliers(
        this.enquiryId
      )
      .subscribe({

        next: (response: any) => {

          console.log(
            'Chairman suppliers API response:',
            response
          );


          if (response?.success) {

            this.suppliers =
              Array.isArray(
                response.data
              )
                ? response.data
                : [];


          } else {

            this.suppliers = [];


            this.suppliersErrorMessage =
              response?.message ||
              'Unable to load suppliers';

          }


          this.suppliersLoading = false;

        },


        error: (error) => {

          console.error(
            'Chairman suppliers error:',
            error
          );


          this.suppliers = [];


          this.suppliersErrorMessage =
            error?.error?.message ||
            'Unable to load suppliers';


          this.suppliersLoading = false;

        }

      });

  }


  /* =========================================================
     OPEN SUPPLIER RESPONSE
  ========================================================= */

  openSupplier(
    supplier: ChairmanSupplier
  ): void {

    if (
      !supplier ||
      !supplier.enquiry_supplier_id
    ) {

      return;

    }


    /*
     * Supplier Response requires meetingId.
     *
     * If meeting ID is still not available,
     * do not navigate.
     */

    if (!this.meetingId) {

      this.meetingErrorMessage =
        'Committee meeting information is not available for this enquiry';

      console.error(
        'Cannot open supplier response. Meeting ID is missing.',
        {
          enquiryId: this.enquiryId,
          enquirySupplierId:
            supplier.enquiry_supplier_id
        }
      );

      return;

    }


    console.log(
      'Opening supplier response with:',
      {
        enquiryId: this.enquiryId,

        enquirySupplierId:
          supplier.enquiry_supplier_id,

        meetingId:
          this.meetingId
      }
    );


    this.router.navigate(
      [
        '/chairman/enquiries',
        this.enquiryId,
        'supplier',
        supplier.enquiry_supplier_id
      ],
      {
        queryParams: {
          meetingId:
            this.meetingId
        }
      }
    );

  }


  /* =========================================================
     BACK
  ========================================================= */

  goBack(): void {

    if (this.meetingId > 0) {

      this.router.navigate(
        [
          '/chairman/meetings',
          this.meetingId
        ]
      );

      return;

    }


    this.router.navigate([
      '/chairman/enquiries'
    ]);

  }


  /* =========================================================
     REFRESH
  ========================================================= */

  refresh(): void {

    this.loadEnquiry();

    this.loadSuppliers();

    this.loadMeetingId();

  }


  /* =========================================================
     FORMAT DATE
  ========================================================= */

  formatDate(
    date: string | null | undefined
  ): string {

    if (!date) {

      return '-';

    }


    return new Date(date)
      .toLocaleDateString(
        'en-IN',
        {
          day: '2-digit',
          month: 'short',
          year: 'numeric'
        }
      );

  }


  /* =========================================================
     FORMAT DATE TIME
  ========================================================= */

  formatDateTime(
    date: string | null | undefined
  ): string {

    if (!date) {

      return '-';

    }


    return new Date(date)
      .toLocaleString(
        'en-IN',
        {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }
      );

  }


  /* =========================================================
     SUPPLIER STATUS CLASS
  ========================================================= */

  getSupplierStatusClass(
    status: string
  ): string {

    switch (status) {

      case 'SUBMITTED':
        return 'status-submitted';

      case 'LOCKED':
        return 'status-locked';

      case 'IN_PROGRESS':
        return 'status-progress';

      case 'NOT_STARTED':
        return 'status-not-started';

      default:
        return 'status-default';

    }

  }


  /* =========================================================
     ENQUIRY STATUS CLASS
  ========================================================= */

  getEnquiryStatusClass(
    status: string
  ): string {

    switch (status) {

      case 'SHARED':
        return 'status-shared';

      case 'RESPONSE_IN_PROGRESS':
        return 'status-progress';

      case 'RESPONSE_CLOSED':
        return 'status-closed';

      case 'UNDER_REVIEW':
        return 'status-review';

      case 'COMPLETED':
        return 'status-completed';

      case 'CANCELLED':
        return 'status-cancelled';

      default:
        return 'status-default';

    }

  }

}