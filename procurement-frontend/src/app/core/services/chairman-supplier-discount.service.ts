import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONSTANTS } from '../constants/api.constants';

export type DiscountLevel = 'RATE_WISE' | 'ITEM_AMOUNT_WISE' | 'TOTAL_AMOUNT_WISE';
export type DiscountType = 'FIXED' | 'PERCENTAGE';

export interface SupplierDiscount {
  discount_id?: number;
  meeting_id: number;
  enquiry_id: number;
  supplier_id: number;
  discount_level: DiscountLevel;
  discount_type: DiscountType;
  discount_value: number | string;
  gross_total?: number | string | null;
  discount_amount?: number | string | null;
  net_total?: number | string | null;
  created_by?: number;
  created_at?: string;
  updated_at?: string;
}

@Injectable({ providedIn: 'root' })
export class ChairmanSupplierDiscountService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_CONSTANTS.BASE_URL}/chairman/supplier-discounts`;

  getDiscount(meetingId: number, enquiryId: number, supplierId: number): Observable<{success: boolean; data: SupplierDiscount | null}> {
    return this.http.get<{success: boolean; data: SupplierDiscount | null}>(`${this.baseUrl}/${meetingId}/${enquiryId}/${supplierId}`);
  }

  saveDiscount(meetingId: number, enquiryId: number, supplierId: number, discountLevel: DiscountLevel, discountType: DiscountType, discountValue: number): Observable<{success: boolean; message?: string; data: SupplierDiscount}> {
    return this.http.put<{success: boolean; message?: string; data: SupplierDiscount}>(`${this.baseUrl}/${meetingId}/${enquiryId}/${supplierId}`, {discountLevel, discountType, discountValue});
  }
}
