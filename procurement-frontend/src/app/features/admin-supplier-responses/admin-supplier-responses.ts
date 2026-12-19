import {
  Component,
  OnInit,
  inject
} from '@angular/core';

import {
  CommonModule,
  DatePipe
} from '@angular/common';

import {
  FormsModule
} from '@angular/forms';

import {
  SupplierResponseService,
  AdminSupplierResponse
} from '../../core/services/supplier-response';


@Component({
  selector: 'app-admin-supplier-responses',

  standalone: true,

  imports: [
    CommonModule,
    FormsModule,
    DatePipe
  ],

  templateUrl: './admin-supplier-responses.html',

  styleUrl: './admin-supplier-responses.scss'
})
export class AdminSupplierResponses
  implements OnInit {


  /* =========================================================
     SERVICE
  ========================================================= */

  private readonly supplierResponseService =
    inject(SupplierResponseService);


  /* =========================================================
     DATA
  ========================================================= */

  responses: AdminSupplierResponse[] = [];


  /* =========================================================
     LOADING
  ========================================================= */

  loading = false;


  /* =========================================================
     SEARCH
  ========================================================= */

  searchTerm = '';


  /* =========================================================
     MESSAGES
  ========================================================= */

  errorMessage = '';

  successMessage = '';


  /* =========================================================
     INIT
  ========================================================= */

  ngOnInit(): void {

    this.loadSupplierResponses();

  }


  /* =========================================================
     LOAD SUPPLIER RESPONSES
  ========================================================= */

  loadSupplierResponses(): void {

    this.loading = true;

    this.errorMessage = '';

    this.supplierResponseService
      .getAllSupplierResponsesForAdmin()
      .subscribe({

        next: (response) => {

          this.loading = false;

          if (response.success) {

            this.responses =
              response.data || [];

          } else {

            this.responses = [];

            this.errorMessage =
              response.message ||
              'Unable to load supplier responses.';

          }

        },

        error: (error) => {

          this.loading = false;

          this.responses = [];

          this.errorMessage =
            error?.error?.message ||
            'Unable to load supplier responses.';

        }

      });

  }


  /* =========================================================
     FILTERED RESPONSES
  ========================================================= */

  get filteredResponses():
    AdminSupplierResponse[] {

    const search =
      this.searchTerm
        .trim()
        .toLowerCase();


    if (!search) {

      return this.responses;

    }


    return this.responses.filter(
      (response) => {

        return (

          response.enquiry_number
            ?.toLowerCase()
            .includes(search)

          ||

          response.supplier_name
            ?.toLowerCase()
            .includes(search)

          ||

          response.supplier_code
            ?.toLowerCase()
            .includes(search)

          ||

          response.division
            ?.toLowerCase()
            .includes(search)

          ||

          response.response_status
            ?.toLowerCase()
            .includes(search)

        );

      }
    );

  }


  /* =========================================================
     TOTAL RESPONSES
  ========================================================= */

  get totalResponses(): number {

    return this.responses.length;

  }


  /* =========================================================
     SUBMITTED RESPONSES
  ========================================================= */

  get submittedResponses(): number {

    return this.responses.filter(
      response =>
        response.response_status === 'SUBMITTED' ||
        response.response_status_detail === 'SUBMITTED' ||
        response.response_status === 'LOCKED' ||
        response.response_status_detail === 'LOCKED'
    ).length;

  }


  /* =========================================================
     PENDING RESPONSES
  ========================================================= */

  get pendingResponses(): number {

    return this.responses.filter(
      response =>
        !response.response_status ||
        response.response_status === 'PENDING' ||
        response.response_status === 'DRAFT'
    ).length;

  }


  /* =========================================================
     STATUS CLASS
  ========================================================= */

  getStatusClass(
    status?: string
  ): string {

    switch (
      status?.toUpperCase()
    ) {

      case 'LOCKED':
        return 'status-locked';

      case 'SUBMITTED':
        return 'status-submitted';

      case 'DRAFT':
        return 'status-draft';

      case 'PENDING':
        return 'status-pending';

      default:
        return 'status-default';

    }

  }


  /* =========================================================
     REFRESH
  ========================================================= */

  refresh(): void {

    this.loadSupplierResponses();

  }


  /* =========================================================
     TRACK RESPONSE
  ========================================================= */

  trackByResponse(
    index: number,
    response: AdminSupplierResponse
  ): number {

    return (
      response.response_id ||
      response.enquiry_supplier_id
    );

  }

}