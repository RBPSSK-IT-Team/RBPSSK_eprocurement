import {
  Component,
  OnInit,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { Router } from '@angular/router';

import {
  ChairmanEnquiryService,
  ChairmanEnquiry
} from '../../core/services/chairman-enquiry';


@Component({
  selector: 'app-chairman-enquiries',

  standalone: true,

  imports: [
    CommonModule,
    FormsModule
  ],

  templateUrl: './chairman-enquiries.html',

  styleUrl: './chairman-enquiries.css'
})
export class ChairmanEnquiries implements OnInit {

  private chairmanEnquiryService =
    inject(ChairmanEnquiryService);

  private router =
    inject(Router);


  enquiries: ChairmanEnquiry[] = [];

  searchTerm = '';

  loading = false;

  errorMessage = '';


  // =========================================
  // INIT
  // =========================================

  ngOnInit(): void {

    this.loadEnquiries();

  }


  // =========================================
  // LOAD ENQUIRIES
  // =========================================

  loadEnquiries(): void {

    this.loading = true;

    this.errorMessage = '';


    this.chairmanEnquiryService
      .getAllEnquiries()
      .subscribe({

        next: (response) => {

          if (response.success) {

            this.enquiries =
              response.data || [];

          } else {

            this.errorMessage =
              response.message ||
              'Unable to load purchase enquiries';

          }

          this.loading = false;

        },


        error: (error) => {

          console.error(
            'Chairman enquiries error:',
            error
          );


          this.errorMessage =
            error?.error?.message ||
            'Unable to load purchase enquiries';


          this.loading = false;

        }

      });

  }


  // =========================================
  // FILTERED ENQUIRIES
  // =========================================

  get filteredEnquiries(): ChairmanEnquiry[] {

    const search =
      this.searchTerm
        .trim()
        .toLowerCase();


    if (!search) {

      return this.enquiries;

    }


    return this.enquiries.filter(
      (enquiry) => {

        const enquiryNumber =
          enquiry.enquiry_number
            ?.toLowerCase() || '';


        const division =
          enquiry.division
            ?.toLowerCase() || '';


        const status =
          enquiry.status
            ?.toLowerCase() || '';


        return (

          enquiryNumber.includes(search)

          ||

          division.includes(search)

          ||

          status.includes(search)

        );

      }
    );

  }


  // =========================================
  // OPEN ENQUIRY
  // =========================================

  openEnquiry(
    enquiry: ChairmanEnquiry
  ): void {

    this.router.navigate([
      '/chairman/enquiries',
      enquiry.enquiry_id
    ]);

  }


  // =========================================
  // REFRESH
  // =========================================

  refresh(): void {

    this.loadEnquiries();

  }


  // =========================================
  // RETRY
  // =========================================

  retry(): void {

    this.loadEnquiries();

  }


  // =========================================
  // FORMAT DATE
  // =========================================

  formatDate(
    date: string | null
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


  // =========================================
  // STATUS CLASS
  // =========================================

  getStatusClass(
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


      default:

        return 'status-default';

    }

  }

}