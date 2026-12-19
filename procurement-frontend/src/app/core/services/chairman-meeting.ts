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


export interface ChairmanMeeting {

  meeting_id: number;

  meeting_number: string;

  meeting_name: string;

  meeting_date: string;

  created_by: number;

  created_at: string;

  updated_at?: string;

  enquiry_count?: number;
  work_enquiry_count?: number;
}


export interface ChairmanMeetingEnquiry {

  enquiry_id: number;

  enquiry_number: string;

  division: string | null;

  enquiry_date: string | null;

  valid_up_to: string | null;

  pdf_file_name: string;

  status: string;

  supplier_count?: number;
  submitted_count?: number;

}


export interface ChairmanMeetingWorkEnquiry {
  work_enquiry_id: number;
  enquiry_number: string;
  division: string | null;
  enquiry_date: string | null;
  valid_up_to: string | null;
  pdf_file_name: string;
  status: string;
  enquiry_type?: 'WE';
  total_suppliers?: number;
  submitted_suppliers?: number;
}

export interface ChairmanMeetingDetails
  extends ChairmanMeeting {
  enquiries: ChairmanMeetingEnquiry[];
  workEnquiries?: ChairmanMeetingWorkEnquiry[];
}


export interface ChairmanMeetingByEnquiry {

  meeting_id: number;

  meeting_number: string;

  meeting_name: string;

  meeting_date: string;

}


export interface AvailableEnquiry {

  enquiry_id: number;

  enquiry_number: string;

  division: string | null;

  enquiry_date: string | null;

  valid_up_to: string | null;

  pdf_file_name: string;

  status: string;

  supplier_count?: number;

}


export interface AvailableWorkEnquiry {
  work_enquiry_id: number;
  enquiry_number: string;
  division: string | null;
  enquiry_date: string | null;
  valid_up_to: string | null;
  pdf_file_name: string;
  status: string;
}

export interface CreateMeetingPayload {
  meetingNumber: string;
  meetingName: string;
  meetingDate: string;
  /* Purchase Enquiry ids (PE) */
  enquiryIds: number[];
  /* Work Enquiry ids (WE) - same meeting can have both */
  workEnquiryIds?: number[];
}


export interface ApiResponse<T> {

  success: boolean;

  message?: string;

  data: T;

}


@Injectable({
  providedIn: 'root'
})
export class ChairmanMeetingService {


  private readonly http =
    inject(HttpClient);


  private readonly API_URL =
    `${API_CONSTANTS.BASE_URL}/chairman/meetings`;


  /* =========================================================
     GET ALL MEETINGS
  ========================================================= */

  getAllMeetings():
    Observable<
      ApiResponse<ChairmanMeeting[]>
    > {

    return this.http.get<
      ApiResponse<ChairmanMeeting[]>
    >(
      this.API_URL
    );

  }


  /* =========================================================
     GET MEETING BY ID
  ========================================================= */

  getMeetingById(
    meetingId: number
  ):
    Observable<
      ApiResponse<ChairmanMeetingDetails>
    > {

    return this.http.get<
      ApiResponse<ChairmanMeetingDetails>
    >(
      `${this.API_URL}/${meetingId}`
    );

  }


  /* =========================================================
     GET MEETING BY ENQUIRY ID
  ========================================================= */

  getMeetingByEnquiryId(
    enquiryId: number
  ):
    Observable<
      ApiResponse<ChairmanMeetingByEnquiry>
    > {

    return this.http.get<
      ApiResponse<ChairmanMeetingByEnquiry>
    >(
      `${this.API_URL}/enquiry/${enquiryId}`
    );

  }


  /* =========================================================
     GET MEETING BY WORK ENQUIRY ID
  ========================================================= */
  getMeetingByWorkEnquiryId(
    workEnquiryId: number
  ):
    Observable<
      ApiResponse<ChairmanMeetingByEnquiry>
    > {

    return this.http.get<
      ApiResponse<ChairmanMeetingByEnquiry>
    >(
      `${this.API_URL}/work-enquiry/${workEnquiryId}`
    );
  }

  downloadMeetingAgendaPdf(meetingId: number) {
  return this.http.get(
    `${API_CONSTANTS.BASE_URL}/chairman/committee-meeting-pdf/${meetingId}/pdf`,
    {
      responseType: 'blob'
    }
  );
}

}
