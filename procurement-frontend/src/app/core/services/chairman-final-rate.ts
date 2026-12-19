import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONSTANTS } from '../constants/api.constants';

export interface ChairmanFinalRate {

  final_rate_id: number;

  meeting_id: number;

  enquiry_id: number;

  supplier_id: number;

  enquiry_item_id: number;

  final_rate: string;

  final_quantity: string;

  final_amount: string;

  difference_amount: string | null;
  discount_level?: 'RATE_WISE' | 'ITEM_AMOUNT_WISE' | 'TOTAL_AMOUNT_WISE' | null;
  item_discount_type?: 'FIXED' | 'PERCENTAGE' | null;
  item_discount_value?: string | number | null;

  created_by: number;

  created_at: string;

  updated_at: string;
}


export interface CreateFinalRateRequest {

  meetingId: number;

  enquiryId: number;

  supplierId: number;

  enquiryItemId: number;

  finalRate: number | string;

  finalQuantity: number | string;
  discountLevel?: 'RATE_WISE' | 'ITEM_AMOUNT_WISE' | 'TOTAL_AMOUNT_WISE';
  itemDiscountType?: 'FIXED' | 'PERCENTAGE' | null;
  itemDiscountValue?: number | string | null;
}


export interface UpdateFinalRateRequest {

  finalRate: number | string;

  finalQuantity: number | string;
}


export interface ApiResponse<T> {

  success: boolean;

  message: string;

  data: T;
}


@Injectable({
  providedIn: 'root'
})
export class ChairmanFinalRateService {

  private http = inject(HttpClient);


  /**
   * Backend API
   */
  private readonly API_URL =
    `${API_CONSTANTS.BASE_URL}/chairman/final-rates`;


  /**
   * Create final rate
   *
   * FR = Final Rate
   * FQ = Final Quantity
   *
   * Backend calculates:
   *
   * FA = FR × FQ
   * DA = QA - FA
   */
  createFinalRate(
    data: CreateFinalRateRequest
  ): Observable<ApiResponse<ChairmanFinalRate>> {

    return this.http.post<
      ApiResponse<ChairmanFinalRate>
    >(
      this.API_URL,
      data
    );
  }


  /**
   * Update final rate
   */
  updateFinalRate(
    finalRateId: number,
    data: UpdateFinalRateRequest
  ): Observable<ApiResponse<ChairmanFinalRate>> {

    return this.http.put<
      ApiResponse<ChairmanFinalRate>
    >(
      `${this.API_URL}/${finalRateId}`,
      data
    );
  }


  /**
   * Get final rate by ID
   */
  getFinalRateById(
    finalRateId: number
  ): Observable<ApiResponse<ChairmanFinalRate>> {

    return this.http.get<
      ApiResponse<ChairmanFinalRate>
    >(
      `${this.API_URL}/${finalRateId}`
    );
  }


  /**
   * Get all final rates for a meeting
   */
  getFinalRatesByMeeting(
    meetingId: number
  ): Observable<ApiResponse<ChairmanFinalRate[]>> {

    return this.http.get<
      ApiResponse<ChairmanFinalRate[]>
    >(
      `${this.API_URL}/meeting/${meetingId}`
    );
  }


  /**
   * Get final rates for:
   *
   * Meeting + Enquiry
   */
  getFinalRatesByMeetingAndEnquiry(
    meetingId: number,
    enquiryId: number
  ): Observable<ApiResponse<ChairmanFinalRate[]>> {

    return this.http.get<
      ApiResponse<ChairmanFinalRate[]>
    >(
      `${this.API_URL}/meeting/${meetingId}/enquiry/${enquiryId}`
    );
  }


  /**
   * Get final rates for:
   *
   * Meeting + Enquiry + Supplier
   */
  getFinalRatesBySupplier(
    meetingId: number,
    enquiryId: number,
    supplierId: number
  ): Observable<ApiResponse<ChairmanFinalRate[]>> {

    return this.http.get<
      ApiResponse<ChairmanFinalRate[]>
    >(
      `${this.API_URL}/meeting/${meetingId}/enquiry/${enquiryId}/supplier/${supplierId}`
    );
  }


  /**
   * Delete final rate
   */
  deleteFinalRate(
    finalRateId: number
  ): Observable<ApiResponse<unknown>> {

    return this.http.delete<
      ApiResponse<unknown>
    >(
      `${this.API_URL}/${finalRateId}`
    );
  }

}