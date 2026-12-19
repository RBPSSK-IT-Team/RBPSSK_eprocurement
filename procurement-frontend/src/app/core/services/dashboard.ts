import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { API_CONSTANTS } from '../constants/api.constants';

export interface DashboardSummary {
  totalEnquiries: number;
  pendingResponses: number;
  sharedToSuppliers: number;
  completed: number;

  thisMonth: {
    enquiriesCreated: number;
    suppliersInvited: number;
    responsesReceived: number;
  };

  recentEnquiries: RecentEnquiry[];
  upcomingActivities: UpcomingActivity[];
}

export interface RecentEnquiry {
  enquiry_id: number;
  enquiry_number: string;
  division: string;
  enquiry_date: string;
  valid_up_to: string;
  status: string;
  created_at: string;
}

export interface UpcomingActivity {
  enquiry_id: number;
  enquiry_number: string;
  division: string;
  valid_up_to: string;
  status: string;
}

export interface DashboardApiResponse {
  success: boolean;
  message: string;
  data: DashboardSummary;
}

@Injectable({
  providedIn: 'root'
})
export class DashboardService {

  private readonly http = inject(HttpClient);

  getSummary(): Observable<DashboardApiResponse> {

    return this.http.get<DashboardApiResponse>(
      `${API_CONSTANTS.BASE_URL}${API_CONSTANTS.DASHBOARD.SUMMARY}`
    );

  }
}