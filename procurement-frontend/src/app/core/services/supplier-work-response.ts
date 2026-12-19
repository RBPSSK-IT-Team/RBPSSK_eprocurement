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


/* =========================================================
   SUPPLIER - WORK ENQUIRY RESPONSE

   A Work Enquiry has NO item-wise rate / quantity. The
   supplier gives ONE total amount and ONE date until which
   that quoted rate is valid.

   NOTE: valid_up_to = RESPONSE DEADLINE of the enquiry.
         rateValidUntil = validity of the QUOTED RATE.
========================================================= */

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export type WorkResponseStatus =
  | 'PENDING'
  | 'DRAFT'
  | 'SUBMITTED'
  | 'LOCKED';

export type RateValidityStatus =
  | 'VALID'
  | 'EXPIRED'
  | null;

export interface SupplierWorkEnquiryRow {
  work_enquiry_id: number;
  work_enquiry_supplier_id: number;
  enquiry_number: string;
  division: string;
  enquiry_date: string;
  valid_up_to: string;
  valid_up_to_text: string;
  response_deadline_expired: number;
  response_days_remaining: number;
  response_status: WorkResponseStatus;
  submitted_at: string | null;
  rate_valid_until: string | null;
  rate_validity_status: RateValidityStatus;
  pdf_file_name: string | null;
}

export interface WorkScopeItem {
  work_item_id: number;
  serial_number: number;
  work_description: string;
  unit: string | null;
  quantity: string | number | null;
}

export interface SupplierWorkResponseData {
  workResponseId: number;
  status: WorkResponseStatus;
  totalAmount: string | null;
  rateValidUntil: string | null;
  rateValidityStatus: RateValidityStatus;
  remarks: string;
  submittedAt: string | null;
  lockedAt: string | null;
}

export interface SupplierWorkEnquiryDetails {
  enquiry: SupplierWorkEnquiryRow;
  items: WorkScopeItem[];
  today: string;
  response: SupplierWorkResponseData | null;
}

export interface WorkQuotationPayload {
  totalAmount: string;
  rateValidUntil: string;
  remarks?: string;
}

export interface SubmitWorkQuotationPayload
  extends WorkQuotationPayload {
  password: string;
}


@Injectable({
  providedIn: 'root'
})
export class SupplierWorkResponseService {

  private readonly http =
    inject(HttpClient);

  private readonly API_URL =
    `${API_CONSTANTS.BASE_URL}/supplier-work-responses`;

  getMyEnquiries():
    Observable<ApiResponse<SupplierWorkEnquiryRow[]>> {

    return this.http.get<
      ApiResponse<SupplierWorkEnquiryRow[]>
    >(`${this.API_URL}/my-enquiries`);
  }

  getEnquiry(
    workEnquiryId: number
  ): Observable<ApiResponse<SupplierWorkEnquiryDetails>> {

    return this.http.get<
      ApiResponse<SupplierWorkEnquiryDetails>
    >(`${this.API_URL}/${workEnquiryId}`);
  }

  saveDraft(
    workEnquiryId: number,
    payload: Partial<WorkQuotationPayload>
  ): Observable<ApiResponse<any>> {

    return this.http.post<
      ApiResponse<any>
    >(`${this.API_URL}/${workEnquiryId}/draft`, payload);
  }

  submit(
    workEnquiryId: number,
    payload: SubmitWorkQuotationPayload
  ): Observable<ApiResponse<any>> {

    return this.http.post<
      ApiResponse<any>
    >(`${this.API_URL}/${workEnquiryId}/submit`, payload);
  }
}
