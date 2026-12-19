import {
  Injectable,
  inject
} from '@angular/core';

import {
  HttpClient,
  HttpParams
} from '@angular/common/http';

import {
  Observable
} from 'rxjs';
import { API_CONSTANTS } from '../constants/api.constants';


/* =========================================================
   CHAIRMAN - WORK ENQUIRY COMPARATIVE + DISCOUNT

   Amounts are strings with 2 decimals produced by the
   backend (exact arithmetic). The UI only displays them;
   gross / discount / net are never calculated in the browser.
========================================================= */

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export type DiscountType = 'FIXED' | 'PERCENTAGE';

export interface WorkComparativeSupplier {
  supplierId: number;
  workEnquirySupplierId: number;
  supplierCode: string;
  supplierName: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  responseStatus: string;
  submittedAt: string | null;
  hasSubmitted: boolean;
  remarks: string;

  grossAmount: string | null;
  rateValidUntil: string | null;
  validityStatus: 'VALID' | 'EXPIRED' | null;

  discountSaved: boolean;
  discountType: DiscountType | null;
  discountValue: string | null;
  discountAmount: string | null;
  netAmount: string | null;

  isLowest: boolean;
}

export interface WorkComparativeData {
  meetingId: number;
  today: string;
  workEnquiry: {
    workEnquiryId: number;
    enquiryNumber: string;
    division: string | null;
    enquiryDate: string | null;
    responseDeadline: string | null;
    status: string;
  };
  items: {
    serialNumber: number;
    workDescription: string;
    unit: string | null;
    quantity: string | number | null;
  }[];
  suppliers: WorkComparativeSupplier[];
  summary: {
    totalSuppliers: number;
    submittedSuppliers: number;
    expiredQuotations: number;
  };
}

export interface ChairmanMeetingWorkEnquiryItem {
  meeting_id: number;
  meeting_number: string;
  meeting_name: string;
  meeting_date: string;
  work_enquiry_id: number;
  enquiry_number: string;
  division: string | null;
  enquiry_date: string | null;
  valid_up_to: string | null;
  pdf_file_name?: string | null;
  status: string;
  total_suppliers: number;
  submitted_suppliers: number;
}

export interface ApplyWorkDiscountPayload {
  meetingId: number;
  discountType: DiscountType;
  discountValue: string;
}


@Injectable({
  providedIn: 'root'
})
export class ChairmanWorkComparativeService {

  private readonly http =
    inject(HttpClient);

  private readonly API_URL =
    `${API_CONSTANTS.BASE_URL}/chairman/work-enquiries`;

  listWorkEnquiries(): Observable<ApiResponse<ChairmanMeetingWorkEnquiryItem[]>> {
    return this.http.get<ApiResponse<ChairmanMeetingWorkEnquiryItem[]>>(this.API_URL);
  }

  getComparative(
    workEnquiryId: number,
    meetingId?: number | null
  ): Observable<ApiResponse<WorkComparativeData>> {

    let params = new HttpParams();

    if (meetingId) {
      params = params.set('meetingId', meetingId);
    }

    return this.http.get<
      ApiResponse<WorkComparativeData>
    >(
      `${this.API_URL}/${workEnquiryId}/comparative`,
      { params }
    );
  }

  applyDiscount(
    workEnquiryId: number,
    supplierId: number,
    payload: ApplyWorkDiscountPayload
  ): Observable<ApiResponse<any>> {

    return this.http.post<
      ApiResponse<any>
    >(
      `${this.API_URL}/${workEnquiryId}/suppliers/${supplierId}/discount`,
      payload
    );
  }
}
