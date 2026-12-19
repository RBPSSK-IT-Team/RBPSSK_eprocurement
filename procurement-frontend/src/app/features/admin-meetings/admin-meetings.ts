import {
  Component,
  OnInit,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import {
  ChairmanMeeting
} from '../../core/services/chairman-meeting';

import {
  AdminMeetingService
} from '../../core/services/admin-meeting';


interface AvailableEnquiry {

  enquiry_id: number;

  enquiry_number: string;

  division: string | null;

  enquiry_date: string | null;

  valid_up_to: string | null;

  pdf_file_name: string;

  status: string;

  supplier_count?: number;

}


interface AvailableWorkEnquiry {
  work_enquiry_id: number;
  enquiry_number: string;
  division: string | null;
  enquiry_date: string | null;
  valid_up_to: string | null;
  pdf_file_name: string;
  status: string;
}

@Component({
  selector: 'app-admin-meetings',

  standalone: true,

  imports: [
    CommonModule,
    FormsModule
  ],

  templateUrl: './admin-meetings.html',

  styleUrl: './admin-meetings.scss'
})
export class AdminMeetings
  implements OnInit {


  private readonly adminMeetingService =
    inject(AdminMeetingService);




  /* =========================================================
     MEETINGS
  ========================================================= */

  meetings: ChairmanMeeting[] = [];

  loading = false;

  errorMessage = '';

  searchTerm = '';


  /* =========================================================
     CREATE MEETING
  ========================================================= */

  showCreateModal = false;

  creatingMeeting = false;

  createErrorMessage = '';

  createSuccessMessage = '';


  meetingNumber = '';

  meetingName = '';

  meetingDate = '';


  /* =========================================================
     AVAILABLE ENQUIRIES
  ========================================================= */

  availableEnquiries: AvailableEnquiry[] = [];

  selectedEnquiryIds: number[] = [];

  enquiriesLoading = false;
  enquiriesErrorMessage = '';
  enquirySearchTerm = '';

  /* =========================================================
     AVAILABLE WORK ENQUIRIES (WE)
     Same meeting can discuss PE and WE together.
  ========================================================= */
  availableWorkEnquiries: AvailableWorkEnquiry[] = [];
  selectedWorkEnquiryIds: number[] = [];
  workEnquiriesLoading = false;
  workEnquiriesErrorMessage = '';
  workEnquirySearchTerm = '';


  /* =========================================================
     INIT
  ========================================================= */

  ngOnInit(): void {

    this.loadMeetings();

  }


  /* =========================================================
     LOAD MEETINGS
  ========================================================= */

  loadMeetings(): void {

    this.loading = true;

    this.errorMessage = '';


    this.adminMeetingService
      .getAllMeetings()
      .subscribe({

        next: (response) => {

          if (response.success) {

            this.meetings =
              response.data || [];

          } else {

            this.errorMessage =
              response.message ||
              'Unable to load committee meetings';

          }


          this.loading = false;

        },


        error: (error) => {

          console.error(
            'Chairman meetings error:',
            error
          );


          this.errorMessage =
            error?.error?.message ||
            'Unable to load committee meetings';


          this.loading = false;

        }

      });

  }


  /* =========================================================
     FILTER MEETINGS
  ========================================================= */

  get filteredMeetings(): ChairmanMeeting[] {

    const search =
      this.searchTerm
        .trim()
        .toLowerCase();


    if (!search) {

      return this.meetings;

    }


    return this.meetings.filter(
      meeting => {

        const number =
          meeting.meeting_number
            ?.toLowerCase() || '';


        const name =
          meeting.meeting_name
            ?.toLowerCase() || '';


        const date =
          meeting.meeting_date
            ?.toLowerCase() || '';


        return (
          number.includes(search) ||
          name.includes(search) ||
          date.includes(search)
        );

      }
    );

  }


  /* =========================================================
     OPEN CREATE MODAL
  ========================================================= */

  openCreateMeeting(): void {

    this.showCreateModal = true;

    this.createErrorMessage = '';

    this.createSuccessMessage = '';

    this.selectedEnquiryIds = [];
    this.enquirySearchTerm = '';
    this.selectedWorkEnquiryIds = [];
    this.workEnquirySearchTerm = '';
    const today =
      new Date();


    this.meetingDate =
      today.toISOString()
        .split('T')[0];


    this.meetingNumber =
      this.generateMeetingNumber();


    this.meetingName = '';


    this.loadAvailableEnquiries();
    this.loadAvailableWorkEnquiries();

  }


  /* =========================================================
     CLOSE CREATE MODAL
  ========================================================= */

  closeCreateMeeting(): void {

    if (this.creatingMeeting) {

      return;

    }


    this.showCreateModal = false;

    this.createErrorMessage = '';

    this.createSuccessMessage = '';

  }


  /* =========================================================
     GENERATE MEETING NUMBER
  ========================================================= */

  generateMeetingNumber(): string {

    const year =
      new Date()
        .getFullYear();

    // highest PM-<year>-NNN already used (+1), so numbers never
    // collide even if an older meeting was removed
    const prefix = `PM-${year}-`;

    const highest =
      this.meetings.reduce(
        (max, meeting) => {

          const number =
            meeting.meeting_number || '';

          if (!number.startsWith(prefix)) {
            return max;
          }

          const sequence =
            Number(
              number.substring(prefix.length)
            );

          return Number.isInteger(sequence) &&
            sequence > max
            ? sequence
            : max;
        },
        0
      );

    return `${prefix}${String(highest + 1).padStart(3, '0')}`;
  }


  /* =========================================================
     LOAD AVAILABLE ENQUIRIES
  ========================================================= */

  loadAvailableEnquiries(): void {

    this.enquiriesLoading = true;

    this.enquiriesErrorMessage = '';


    this.adminMeetingService
      .getAvailableEnquiries()
      .subscribe({

        next: (response: any) => {

          console.log(
            'Available enquiries response:',
            response
          );


          if (response?.success) {

            this.availableEnquiries =
              Array.isArray(response.data)
                ? response.data
                : [];

          } else {

            this.availableEnquiries = [];

            this.enquiriesErrorMessage =
              response?.message ||
              'Unable to load enquiries';

          }


          this.enquiriesLoading = false;

        },


        error: (error) => {

          console.error(
            'Available enquiries error:',
            error
          );


          this.availableEnquiries = [];


          this.enquiriesErrorMessage =
            error?.error?.message ||
            'Unable to load available enquiries';


          this.enquiriesLoading = false;

        }

      });

  }


  /* =========================================================
     FILTER AVAILABLE ENQUIRIES
  ========================================================= */

  get filteredAvailableEnquiries():
    AvailableEnquiry[] {

    const search =
      this.enquirySearchTerm
        .trim()
        .toLowerCase();


    if (!search) {

      return this.availableEnquiries;

    }


    return this.availableEnquiries.filter(
      enquiry => {

        const number =
          enquiry.enquiry_number
            ?.toLowerCase() || '';


        const division =
          enquiry.division
            ?.toLowerCase() || '';


        const fileName =
          enquiry.pdf_file_name
            ?.toLowerCase() || '';


        return (
          number.includes(search) ||
          division.includes(search) ||
          fileName.includes(search)
        );

      }
    );

  }


  /* =========================================================
     CHECK ENQUIRY SELECTED
  ========================================================= */

  isEnquirySelected(
    enquiryId: number
  ): boolean {

    return this.selectedEnquiryIds
      .includes(enquiryId);

  }


  /* =========================================================
     TOGGLE ENQUIRY
  ========================================================= */

  toggleEnquiry(
    enquiryId: number
  ): void {

    const index =
      this.selectedEnquiryIds
        .indexOf(enquiryId);


    if (index >= 0) {

      this.selectedEnquiryIds
        .splice(index, 1);

      return;

    }


    this.selectedEnquiryIds
      .push(enquiryId);

  }


  /* =========================================================
     SELECT ALL FILTERED
  ========================================================= */

  selectAllFilteredEnquiries(): void {

    const ids =
      this.filteredAvailableEnquiries
        .map(
          enquiry =>
            enquiry.enquiry_id
        );


    ids.forEach(id => {

      if (
        !this.selectedEnquiryIds
          .includes(id)
      ) {

        this.selectedEnquiryIds
          .push(id);

      }

    });

  }


  /* =========================================================
     CLEAR SELECTION
  ========================================================= */

  clearEnquirySelection(): void {
    this.selectedEnquiryIds = [];
  }

  /* =========================================================
     LOAD AVAILABLE WORK ENQUIRIES
  ========================================================= */
  loadAvailableWorkEnquiries(): void {

    this.workEnquiriesLoading = true;
    this.workEnquiriesErrorMessage = '';

    this.adminMeetingService
      .getAvailableWorkEnquiries()
      .subscribe({

        next: (response: any) => {

          if (response?.success) {
            this.availableWorkEnquiries =
              Array.isArray(response.data)
                ? response.data
                : [];
          } else {
            this.availableWorkEnquiries = [];
            this.workEnquiriesErrorMessage =
              response?.message ||
              'Unable to load work enquiries';
          }

          this.workEnquiriesLoading = false;
        },

        error: (error) => {

          console.error(
            'Available work enquiries error:',
            error
          );

          this.availableWorkEnquiries = [];

          this.workEnquiriesErrorMessage =
            error?.error?.message ||
            'Unable to load available work enquiries';

          this.workEnquiriesLoading = false;
        }
      });
  }

  /* =========================================================
     FILTER AVAILABLE WORK ENQUIRIES
  ========================================================= */
  get filteredAvailableWorkEnquiries():
    AvailableWorkEnquiry[] {

    const search =
      this.workEnquirySearchTerm
        .trim()
        .toLowerCase();

    if (!search) {
      return this.availableWorkEnquiries;
    }

    return this.availableWorkEnquiries.filter(
      enquiry => {

        const number =
          enquiry.enquiry_number
            ?.toLowerCase() || '';

        const division =
          enquiry.division
            ?.toLowerCase() || '';

        const fileName =
          enquiry.pdf_file_name
            ?.toLowerCase() || '';

        return (
          number.includes(search) ||
          division.includes(search) ||
          fileName.includes(search)
        );
      }
    );
  }

  /* =========================================================
     WORK ENQUIRY SELECTION
  ========================================================= */
  isWorkEnquirySelected(
    workEnquiryId: number
  ): boolean {

    return this.selectedWorkEnquiryIds
      .includes(workEnquiryId);
  }

  toggleWorkEnquiry(
    workEnquiryId: number
  ): void {

    const index =
      this.selectedWorkEnquiryIds
        .indexOf(workEnquiryId);

    if (index >= 0) {
      this.selectedWorkEnquiryIds
        .splice(index, 1);
      return;
    }

    this.selectedWorkEnquiryIds
      .push(workEnquiryId);
  }

  selectAllFilteredWorkEnquiries(): void {

    this.filteredAvailableWorkEnquiries
      .forEach(enquiry => {

        if (
          !this.selectedWorkEnquiryIds
            .includes(enquiry.work_enquiry_id)
        ) {
          this.selectedWorkEnquiryIds
            .push(enquiry.work_enquiry_id);
        }
      });
  }

  clearWorkEnquirySelection(): void {
    this.selectedWorkEnquiryIds = [];
  }

  /* =========================================================
     TOTAL SELECTED (PE + WE)
  ========================================================= */
  get totalSelectedCount(): number {

    return (
      this.selectedEnquiryIds.length +
      this.selectedWorkEnquiryIds.length
    );
  }


  /* =========================================================
     CREATE MEETING
  ========================================================= */

  createMeeting(): void {

    this.createErrorMessage = '';

    this.createSuccessMessage = '';


    /* ---------------------------------------------------------
       VALIDATION
    --------------------------------------------------------- */

    if (!this.meetingNumber.trim()) {

      this.createErrorMessage =
        'Meeting number is required';

      return;

    }


    if (!this.meetingName.trim()) {

      this.createErrorMessage =
        'Meeting name is required';

      return;

    }


    if (!this.meetingDate) {

      this.createErrorMessage =
        'Meeting date is required';

      return;

    }


    if (
      this.selectedEnquiryIds.length === 0 &&
      this.selectedWorkEnquiryIds.length === 0
    ) {

      this.createErrorMessage =
        'Please select at least one enquiry';

      return;

    }


    /* ---------------------------------------------------------
       CREATE
    --------------------------------------------------------- */

    this.creatingMeeting = true;


    const payload = {

      meetingNumber:
        this.meetingNumber.trim(),

      meetingName:
        this.meetingName.trim(),

      meetingDate:
        this.meetingDate,

      enquiryIds:
        this.selectedEnquiryIds,

      workEnquiryIds:
        this.selectedWorkEnquiryIds
    };


    console.log(
      'Creating committee meeting:',
      payload
    );


    this.adminMeetingService
      .createMeeting(payload)
      .subscribe({

        next: (response: any) => {

          console.log(
            'Create meeting response:',
            response
          );


          if (response?.success) {

            this.createSuccessMessage =
              response?.message ||
              'Committee meeting created successfully';


            this.creatingMeeting = false;


            this.loadMeetings();


            setTimeout(() => {

              this.showCreateModal = false;

              this.createSuccessMessage = '';

            }, 700);

          } else {

            this.createErrorMessage =
              response?.message ||
              'Unable to create committee meeting';


            this.creatingMeeting = false;

          }

        },


        error: (error) => {

          console.error(
            'Create meeting error:',
            error
          );


          this.createErrorMessage =
            error?.error?.message ||
            'Unable to create committee meeting';


          this.creatingMeeting = false;

        }

      });

  }


  /* =========================================================
     REFRESH
  ========================================================= */

  refresh(): void {

    this.loadMeetings();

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


    const parsedDate =
      new Date(date);


    if (
      Number.isNaN(
        parsedDate.getTime()
      )
    ) {

      return '-';

    }


    return parsedDate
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
     MEETING STATUS
  ========================================================= */

  getMeetingStatus(
    meeting: ChairmanMeeting
  ): string {

    const meetingDate =
      new Date(
        meeting.meeting_date
      );


    const today =
      new Date();


    today.setHours(
      0,
      0,
      0,
      0
    );


    meetingDate.setHours(
      0,
      0,
      0,
      0
    );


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


  /* =========================================================
     STATUS CLASS
  ========================================================= */

  getStatusClass(
    meeting: ChairmanMeeting
  ): string {

    switch (
      this.getMeetingStatus(meeting)
    ) {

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

}
