import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONSTANTS } from '../constants/api.constants';

export interface SupplierTermRow {
  id?: number;
  term: string;
  value: string;
}

export interface SupplierTermsData {
  id: number;
  meeting_id: number;
  enquiry_id: number;
  supplier_id: number;
  terms_conditions: SupplierTermRow[];
  created_by?: number;
  created_at?: string;
  updated_at?: string;
}

export interface SupplierTermsResponse {
  success: boolean;
  message?: string;
  data?: SupplierTermsData;
}

@Injectable({
  providedIn: 'root'
})
export class ChairmanSupplierTermsService {

  private readonly http = inject(HttpClient);

  private readonly apiUrl =
    `${API_CONSTANTS.BASE_URL}/chairman/supplier-terms`;


  /* =====================================================
     CREATE TERMS
     ===================================================== */

  createTerms(payload: {
    meetingId: number;
    enquiryId: number;
    supplierId: number;
    termsConditions: SupplierTermRow[];
  }): Observable<SupplierTermsResponse> {

    return this.http.post<SupplierTermsResponse>(
      this.apiUrl,
      payload
    );
  }


  /* =====================================================
     UPDATE TERMS

     IMPORTANT:
     This method is kept only for compatibility.
     Backend will reject update because terms are locked
     after first submission.
     ===================================================== */

  updateTerms(
    id: number,
    payload: {
      termsConditions: SupplierTermRow[];
    }
  ): Observable<SupplierTermsResponse> {

    return this.http.put<SupplierTermsResponse>(
      `${this.apiUrl}/${id}`,
      payload
    );
  }


  /* =====================================================
     GET TERMS FOR SUPPLIER
     ===================================================== */

  getTermsBySupplier(
    meetingId: number,
    enquiryId: number,
    supplierId: number
  ): Observable<SupplierTermsResponse> {

    return this.http.get<SupplierTermsResponse>(
      `${this.apiUrl}/meeting/${meetingId}/enquiry/${enquiryId}/supplier/${supplierId}`
    );
  }


  /* =====================================================
     GET ALL TERMS FOR MEETING + ENQUIRY
     ===================================================== */

  getTermsByMeetingAndEnquiry(
    meetingId: number,
    enquiryId: number
  ): Observable<any> {

    return this.http.get<any>(
      `${this.apiUrl}/meeting/${meetingId}/enquiry/${enquiryId}`
    );
  }


  /* =====================================================
     DELETE TERMS

     This should also be blocked by backend once submitted.
     ===================================================== */

  deleteTerms(
    id: number
  ): Observable<any> {

    return this.http.delete(
      `${this.apiUrl}/${id}`
    );
  }

}