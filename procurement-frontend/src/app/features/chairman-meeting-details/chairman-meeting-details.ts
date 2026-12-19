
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

import {
  finalize
} from 'rxjs';

import {
  ChairmanMeetingService,
  ChairmanMeeting,
  ChairmanMeetingEnquiry,
  ChairmanMeetingWorkEnquiry
} from '../../core/services/chairman-meeting';

import {
  ChairmanComparativeService
} from '../../core/services/chairman-comparative';

@Component({
  selector: 'app-chairman-meeting-details',
  standalone: true,

  imports: [
    CommonModule,
    FormsModule
  ],

  templateUrl: './chairman-meeting-details.html',
  styleUrl: './chairman-meeting-details.scss'
})
export class ChairmanMeetingDetails implements OnInit {

  /* =====================================================
     SERVICES
  ====================================================== */

  private readonly chairmanMeetingService =
    inject(ChairmanMeetingService);

  private readonly chairmanComparativeService =
    inject(ChairmanComparativeService);

  private readonly route =
    inject(ActivatedRoute);

  private readonly router =
    inject(Router);


  /* =====================================================
     DATA
  ====================================================== */

  meeting: ChairmanMeeting | null = null;

  enquiries: ChairmanMeetingEnquiry[] = [];
  workEnquiries: ChairmanMeetingWorkEnquiry[] = [];

  comparativePdfDownloading = false;


  /* =====================================================
     STATE
  ====================================================== */

  meetingId = 0;

  loading = false;

  pdfDownloading = false;

  errorMessage = '';

  pdfErrorMessage = '';

  searchTerm = '';

  enquiryTypeFilter: 'ALL' | 'PE' | 'WE' = 'ALL';

  get showPurchaseSection(): boolean {
    return (
      (this.enquiryTypeFilter === 'ALL' || this.enquiryTypeFilter === 'PE') &&
      this.enquiries.length > 0
    );
  }

  get showWorkSection(): boolean {
    return (
      (this.enquiryTypeFilter === 'ALL' || this.enquiryTypeFilter === 'WE') &&
      this.workEnquiries.length > 0
    );
  }

  get totalMeetingEnquiriesCount(): number {
    return this.enquiries.length + this.workEnquiries.length;
  }


  /* =====================================================
     INIT
  ====================================================== */

  ngOnInit(): void {

    this.route.paramMap.subscribe(params => {

      const id = Number(params.get('id'));

      if (!Number.isInteger(id) || id <= 0) {

        this.errorMessage = 'Invalid meeting ID';

        return;
      }

      this.meetingId = id;

      this.loadMeeting();

    });

  }


  /* =====================================================
     LOAD MEETING
  ====================================================== */

  loadMeeting(): void {

    this.loading = true;

    this.errorMessage = '';

    this.chairmanMeetingService
      .getMeetingById(this.meetingId)
      .pipe(
        finalize(() => {
          this.loading = false;
        })
      )
      .subscribe({

        next: (response) => {

          if (!response.success) {

            this.errorMessage =
              response.message ||
              'Unable to load meeting details';

            return;
          }

          this.meeting = response.data;

          this.enquiries =
            response.data.enquiries || [];

          this.workEnquiries =
            response.data.workEnquiries || [];

        },

        error: (error) => {

          console.error(
            'Chairman meeting details error:',
            error
          );

          this.errorMessage =
            error?.error?.message ||
            'Unable to load meeting details';

        }

      });

  }


  /* =====================================================
     DOWNLOAD MEETING AGENDA PDF
  ====================================================== */

  downloadMeetingAgendaPdf(): void {

    if (!this.meetingId || this.pdfDownloading) {
      return;
    }

    this.pdfDownloading = true;

    this.pdfErrorMessage = '';

    this.chairmanMeetingService
      .downloadMeetingAgendaPdf(this.meetingId)
      .pipe(
        finalize(() => {
          this.pdfDownloading = false;
        })
      )
      .subscribe({

        next: (response: Blob) => {

          if (!(response instanceof Blob) ||
              response.size === 0) {

            this.pdfErrorMessage =
              'The generated PDF is empty. Please try again.';

            return;
          }

          const blobUrl =
            window.URL.createObjectURL(response);

          const link =
            document.createElement('a');

          const meetingNumber =
            this.meeting?.meeting_number || 
            String(this.meetingId);

          link.href = blobUrl;

          link.download =
            `Committee_Meeting_${this.sanitizeFileName(meetingNumber)}.pdf`;

          document.body.appendChild(link);

          link.click();

          link.remove();

          window.URL.revokeObjectURL(blobUrl);

        },

        error: (error) => {

          console.error(
            'Meeting Agenda PDF download error:',
            error
          );

          this.pdfErrorMessage =
            error?.error?.message ||
            'Unable to download Meeting Agenda PDF. Please try again.';

        }

      });

  }


  /* =====================================================
     SANITIZE FILE NAME
  ====================================================== */

  private sanitizeFileName(value: string): string {

    return value
      .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_')
      .trim() || 'Meeting';

  }


  /* =====================================================
     FILTERED ENQUIRIES
  ====================================================== */

  get filteredEnquiries(): ChairmanMeetingEnquiry[] {

    const search =
      this.searchTerm
        .trim()
        .toLowerCase();

    if (!search) {
      return this.enquiries;
    }

    return this.enquiries.filter(enquiry => {

      const number =
        enquiry.enquiry_number?.toLowerCase() || '';

      const division =
        enquiry.division?.toLowerCase() || '';

      const status =
        enquiry.status?.toLowerCase() || '';

      const fileName =
        enquiry.pdf_file_name?.toLowerCase() || '';

      return (
        number.includes(search) ||
        division.includes(search) ||
        status.includes(search) ||
        fileName.includes(search)
      );

    });

  }


  /* =====================================================
     OPEN WORK ENQUIRY (supplier quotations, validity, discount)
  ====================================================== */

  openWorkEnquiry(
    workEnquiry: ChairmanMeetingWorkEnquiry
  ): void {

    this.router.navigate(
      [
        '/chairman/work-comparative',
        workEnquiry.work_enquiry_id
      ],
      {
        queryParams: {
          meetingId: this.meetingId
        }
      }
    );

  }


  /* =====================================================
     DOWNLOAD MEETING COMPARATIVE PDF
     (all Purchase + Work enquiries grouped in the meeting)
  ====================================================== */

  downloadComparativePdf(): void {

    if (!this.meetingId || this.comparativePdfDownloading) {
      return;
    }

    const meetingId = this.meetingId;

    this.comparativePdfDownloading = true;

    this.pdfErrorMessage = '';

    this.chairmanComparativeService
      .exportMeetingPdf(meetingId)
      .pipe(
        finalize(() => {
          this.comparativePdfDownloading = false;
        })
      )
      .subscribe({

        next: (blob: Blob) => {

          if (!(blob instanceof Blob) || blob.size === 0) {
            this.pdfErrorMessage =
              'The generated PDF is empty. Please try again.';
            return;
          }

          const blobUrl =
            window.URL.createObjectURL(blob);

          const link =
            document.createElement('a');

          link.href = blobUrl;

          link.download =
            `Meeting_${this.sanitizeFileName(
              this.meeting?.meeting_number || String(meetingId)
            )}_Comparative.pdf`;

          document.body.appendChild(link);

          link.click();

          link.remove();

          window.URL.revokeObjectURL(blobUrl);
        },

        error: () => {

          this.pdfErrorMessage =
            'Unable to generate the comparative PDF. Please try again.';
        }
      });
  }


  /* =====================================================
     OPEN ENQUIRY
  ====================================================== */

  openEnquiry(
    enquiry: ChairmanMeetingEnquiry
  ): void {

    this.router.navigate(
      [
        '/chairman/enquiries',
        enquiry.enquiry_id
      ],
      {
        queryParams: {
          meetingId: this.meetingId
        }
      }
    );

  }


  /* =====================================================
     BACK
  ====================================================== */

  goBack(): void {

    this.router.navigate([
      '/chairman/meetings'
    ]);

  }


  /* =====================================================
     REFRESH
  ====================================================== */

  refresh(): void {
    this.loadMeeting();
  }

  /* =====================================================
     FILTERED WORK ENQUIRIES (WE)
  ====================================================== */
  get filteredWorkEnquiries(): ChairmanMeetingWorkEnquiry[] {

    const search =
      this.searchTerm
        .trim()
        .toLowerCase();

    if (!search) {
      return this.workEnquiries;
    }

    return this.workEnquiries.filter(enquiry => {

      const number =
        enquiry.enquiry_number?.toLowerCase() || '';

      const division =
        enquiry.division?.toLowerCase() || '';

      const status =
        enquiry.status?.toLowerCase() || '';

      const fileName =
        enquiry.pdf_file_name?.toLowerCase() || '';

      return (
        number.includes(search) ||
        division.includes(search) ||
        status.includes(search) ||
        fileName.includes(search)
      );
    });
  }


  /* =====================================================
     FORMAT DATE
  ====================================================== */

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


  /* =====================================================
     FORMAT DATE TIME
  ====================================================== */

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


  /* =====================================================
     MEETING STATUS
  ====================================================== */

  getMeetingStatus(): string {

    if (!this.meeting) {
      return '-';
    }

    const meetingDate =
      new Date(this.meeting.meeting_date);

    const today = new Date();

    meetingDate.setHours(0, 0, 0, 0);

    today.setHours(0, 0, 0, 0);

    if (
      meetingDate.getTime() <
      today.getTime()
    ) {
      return 'COMPLETED';
    }

    if (
      meetingDate.getTime() ===
      today.getTime()
    ) {
      return 'TODAY';
    }

    return 'UPCOMING';

  }


  /* =====================================================
     MEETING STATUS CLASS
  ====================================================== */

  getMeetingStatusClass(): string {

    switch (this.getMeetingStatus()) {

      case 'COMPLETED':
        return 'status-completed';

      case 'TODAY':
        return 'status-today';

      case 'UPCOMING':
        return 'status-upcoming';

      default:
        return 'status-default';

    }

  }


  /* =====================================================
     ENQUIRY STATUS CLASS
  ====================================================== */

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
