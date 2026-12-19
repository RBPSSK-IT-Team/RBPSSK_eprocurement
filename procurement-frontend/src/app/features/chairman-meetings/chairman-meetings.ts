import {
  Component,
  OnInit,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { Router } from '@angular/router';

import {
  ChairmanMeetingService,
  ChairmanMeeting
} from '../../core/services/chairman-meeting';


/* =========================================================
   CHAIRMAN - COMMITTEE MEETINGS  (VIEW ONLY)

   Meetings are created by the Admin (Admin > Committee
   Meetings). The Chairman opens the meetings the Admin
   created and works on the enquiries grouped in them.
========================================================= */

@Component({
  selector: 'app-chairman-meetings',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule
  ],
  templateUrl: './chairman-meetings.html',
  styleUrl: './chairman-meetings.scss'
})
export class ChairmanMeetings
  implements OnInit {

  private readonly chairmanMeetingService =
    inject(ChairmanMeetingService);

  private readonly router =
    inject(Router);


  /* =========================================================
     MEETINGS
  ========================================================= */

  meetings: ChairmanMeeting[] = [];

  loading = false;

  errorMessage = '';

  searchTerm = '';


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

    this.chairmanMeetingService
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
     OPEN MEETING
  ========================================================= */

  openMeeting(
    meeting: ChairmanMeeting
  ): void {

    this.router.navigate([
      '/chairman/meetings',
      meeting.meeting_id
    ]);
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

    today.setHours(0, 0, 0, 0);
    meetingDate.setHours(0, 0, 0, 0);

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
