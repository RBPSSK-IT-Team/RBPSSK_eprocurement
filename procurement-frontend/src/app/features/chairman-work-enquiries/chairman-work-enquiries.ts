import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  ChairmanMeetingWorkEnquiryItem,
  ChairmanWorkComparativeService
} from '../../core/services/chairman-work-comparative';

@Component({
  selector: 'app-chairman-work-enquiries',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chairman-work-enquiries.html',
  styleUrl: './chairman-work-enquiries.css'
})
export class ChairmanWorkEnquiries implements OnInit {
  private readonly workComparativeService = inject(ChairmanWorkComparativeService);
  private readonly router = inject(Router);

  workEnquiries: ChairmanMeetingWorkEnquiryItem[] = [];
  searchTerm = '';
  loading = false;
  errorMessage = '';

  ngOnInit(): void {
    this.loadWorkEnquiries();
  }

  loadWorkEnquiries(): void {
    this.loading = true;
    this.errorMessage = '';

    this.workComparativeService.listWorkEnquiries().subscribe({
      next: (response) => {
        this.loading = false;
        if (response.success) {
          this.workEnquiries = response.data || [];
        } else {
          this.errorMessage = response.message || 'Unable to load work enquiries';
        }
      },
      error: (error) => {
        this.loading = false;
        this.errorMessage = error?.error?.message || 'Unable to load work enquiries';
      }
    });
  }

  get filteredWorkEnquiries(): ChairmanMeetingWorkEnquiryItem[] {
    const search = this.searchTerm.trim().toLowerCase();
    if (!search) {
      return this.workEnquiries;
    }

    return this.workEnquiries.filter((item) => {
      const number = item.enquiry_number?.toLowerCase() || '';
      const division = item.division?.toLowerCase() || '';
      const status = item.status?.toLowerCase() || '';
      const meetingNumber = item.meeting_number?.toLowerCase() || '';
      const meetingName = item.meeting_name?.toLowerCase() || '';
      const fileName = item.pdf_file_name?.toLowerCase() || '';
      return (
        number.includes(search) ||
        division.includes(search) ||
        status.includes(search) ||
        meetingNumber.includes(search) ||
        meetingName.includes(search) ||
        fileName.includes(search)
      );
    });
  }

  get totalRespondedCount(): number {
    return this.workEnquiries.filter((w) => Number(w.submitted_suppliers) > 0).length;
  }

  openWorkResponses(item: ChairmanMeetingWorkEnquiryItem): void {
    this.router.navigate(
      ['/chairman/work-comparative', item.work_enquiry_id],
      {
        queryParams: {
          meetingId: item.meeting_id,
          from: 'work-enquiries'
        }
      }
    );
  }

  openMeeting(meetingId: number): void {
    this.router.navigate(['/chairman/meetings', meetingId]);
  }

  retry(): void {
    this.loadWorkEnquiries();
  }

  formatDate(dateString?: string | null): string {
    if (!dateString) {
      return '-';
    }
    const parsed = new Date(dateString);
    if (Number.isNaN(parsed.getTime())) {
      return '-';
    }
    return parsed.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  }

  getStatusClass(status: string): string {
    switch ((status || '').toUpperCase()) {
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
