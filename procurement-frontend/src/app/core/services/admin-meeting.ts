import {
  Injectable,
  inject
} from '@angular/core';

import {
  HttpClient
} from '@angular/common/http';

import {
  Observable
} from 'rxjs';
import { API_CONSTANTS } from '../constants/api.constants';

import {
  ApiResponse,
  AvailableEnquiry,
  AvailableWorkEnquiry,
  ChairmanMeeting,
  ChairmanMeetingDetails,
  CreateMeetingPayload
} from './chairman-meeting';


/* =========================================================
   ADMIN - COMMITTEE MEETING CREATION

   The Admin creates meetings and groups Purchase + Work
   enquiries into them. The Chairman only views the result
   (ChairmanMeetingService).
========================================================= */

@Injectable({
  providedIn: 'root'
})
export class AdminMeetingService {

  private readonly http =
    inject(HttpClient);

  private readonly API_URL =
    `${API_CONSTANTS.BASE_URL}/admin/meetings`;

  getAllMeetings():
    Observable<ApiResponse<ChairmanMeeting[]>> {

    return this.http.get<
      ApiResponse<ChairmanMeeting[]>
    >(this.API_URL);
  }

  getMeetingById(
    meetingId: number
  ): Observable<ApiResponse<ChairmanMeetingDetails>> {

    return this.http.get<
      ApiResponse<ChairmanMeetingDetails>
    >(`${this.API_URL}/${meetingId}`);
  }

  getAvailableEnquiries():
    Observable<ApiResponse<AvailableEnquiry[]>> {

    return this.http.get<
      ApiResponse<AvailableEnquiry[]>
    >(`${this.API_URL}/available-enquiries`);
  }

  getAvailableWorkEnquiries():
    Observable<ApiResponse<AvailableWorkEnquiry[]>> {

    return this.http.get<
      ApiResponse<AvailableWorkEnquiry[]>
    >(`${this.API_URL}/available-work-enquiries`);
  }

  createMeeting(
    payload: CreateMeetingPayload
  ): Observable<ApiResponse<any>> {

    return this.http.post<
      ApiResponse<any>
    >(this.API_URL, payload);
  }
}
