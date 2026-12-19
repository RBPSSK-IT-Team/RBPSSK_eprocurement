import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_CONSTANTS } from '../constants/api.constants';


/*
 * -----------------------------------------
 * Interfaces
 * -----------------------------------------
 */

export interface ChairmanEnquiry {

  enquiry_id: number;

  enquiry_number: string;

  division: string | null;

  enquiry_date: string | null;

  valid_up_to: string | null;

  pdf_file_name: string;

  pdf_storage_path: string;

  pdf_uploaded_at: string;

  status: string;

  created_by?: number;

  created_at: string;

  updated_at: string;

  supplier_count: number;
}


export interface ChairmanEnquiryItem {

  enquiry_item_id: number;

  enquiry_id: number;

  serial_number: number;

  item_code: string | null;

  item_name: string;

  unit: string | null;

  enquiry_quantity: string;

  created_at: string;
}


export interface ChairmanSupplier {

  enquiry_supplier_id: number;

  enquiry_id: number;

  supplier_id: number;

  shared_at: string | null;

  response_status: string;

  submitted_at: string | null;

  created_at: string;

  supplier_code: string;

  supplier_name: string;

  address: string | null;

  city: string | null;

  state: string | null;

  pincode: string | null;

  contact_person: string | null;

  phone: string | null;

  email: string | null;

  gst_number: string | null;
}


/*
 * -----------------------------------------
 * Supplier Response Item
 * -----------------------------------------
 *
 * Before Decrypt:
 *
 * quoted_quantity = null
 * quoted_rate     = null
 * quoted_amount   = null
 *
 * After Decrypt:
 *
 * quoted_quantity = actual QQ
 * quoted_rate     = actual QR
 * quoted_amount   = QQ × QR
 */

export interface ChairmanSupplierResponseItem {

  response_item_id: number;

  enquiry_item_id: number;

  serial_number?: number | null;

  item_code?: string | null;

  item_name?: string | null;

  unit?: string | null;

  enquiry_quantity?: string | null;


  /*
   * Supplier Quoted Quantity (QQ)
   *
   * null before decrypt
   */
  quoted_quantity: string | null;


  /*
   * Supplier Quoted Rate (QR)
   *
   * null before decrypt
   */
  quoted_rate: string | null;


  /*
   * Supplier Quoted Amount (QA)
   *
   * QA = QQ × QR
   */
  quoted_amount: string | null;


  /*
   * Encryption state
   */
  quoted_quantity_encrypted: boolean;

  quoted_rate_encrypted: boolean;

  response_encrypted: boolean;


  created_at: string;

  updated_at: string;
}


/*
 * -----------------------------------------
 * Supplier Response
 * -----------------------------------------
 */

export interface ChairmanSupplierResponse {

  enquiry: {

    enquiry_id: number;

    enquiry_number: string;

    division: string | null;

    enquiry_date?: string | null;

    valid_up_to?: string | null;

    pdf_file_name?: string | null;

    status?: string | null;

  };


  supplier: {

    enquiry_supplier_id: number;

    supplier_id: number;

    supplier_code: string;

    supplier_name: string;

    contact_person?: string | null;

    phone?: string | null;

    email?: string | null;

    gst_number?: string | null;

  };


  response: {

    response_id: number;

    status: string;

    submitted_at: string | null;

    locked_at: string | null;

  } | null;


  items: ChairmanSupplierResponseItem[];


  summary: {

    total_items: number;

    total_quoted_amount: string | null;

    encrypted?: boolean;

  };

}


/*
 * -----------------------------------------
 * API Response
 * -----------------------------------------
 */

export interface ApiResponse<T> {

  success: boolean;

  message?: string;

  data: T;
}


/*
 * -----------------------------------------
 * Service
 * -----------------------------------------
 */

@Injectable({
  providedIn: 'root'
})
export class ChairmanEnquiryService {

  private http = inject(HttpClient);


  /*
   * Backend API
   */
  private readonly API_URL =
    `${API_CONSTANTS.BASE_URL}/chairman/enquiries`;


  /*
   * -----------------------------------------
   * Get all Chairman enquiries
   * -----------------------------------------
   */

  getAllEnquiries():
    Observable<ApiResponse<ChairmanEnquiry[]>> {

    return this.http.get<
      ApiResponse<ChairmanEnquiry[]>
    >(
      this.API_URL
    );

  }


  /*
   * -----------------------------------------
   * Get enquiry details
   * -----------------------------------------
   */

  getEnquiryDetails(
    enquiryId: number
  ):
    Observable<
      ApiResponse<{
        enquiry: ChairmanEnquiry;
        items: ChairmanEnquiryItem[];
      }>
    > {

    return this.http.get<
      ApiResponse<{
        enquiry: ChairmanEnquiry;
        items: ChairmanEnquiryItem[];
      }>
    >(
      `${this.API_URL}/${enquiryId}`
    );

  }


  /*
   * -----------------------------------------
   * Get suppliers for enquiry
   * -----------------------------------------
   */

  getEnquirySuppliers(
    enquiryId: number
  ):
    Observable<
      ApiResponse<ChairmanSupplier[]>
    > {

    return this.http.get<
      ApiResponse<ChairmanSupplier[]>
    >(
      `${this.API_URL}/${enquiryId}/suppliers`
    );

  }


  /*
   * -----------------------------------------
   * Get supplier response
   * -----------------------------------------
   *
   * IMPORTANT:
   *
   * This API does NOT decrypt the response.
   *
   * It returns:
   *
   * QQ = locked
   * QR = locked
   * QA = locked
   *
   * Chairman must click the Decrypt button
   * to reveal the actual supplier response.
   */

  getSupplierResponse(
    enquiryId: number,
    enquirySupplierId: number
  ):
    Observable<
      ApiResponse<ChairmanSupplierResponse>
    > {

    return this.http.get<
      ApiResponse<ChairmanSupplierResponse>
    >(
      `${this.API_URL}/${enquiryId}/suppliers/${enquirySupplierId}/response`
    );

  }


  /*
   * -----------------------------------------
   * Decrypt supplier response
   * -----------------------------------------
   *
   * IMPORTANT:
   *
   * This API is called ONLY when Chairman
   * clicks the "Decrypt" button.
   *
   * Backend:
   *
   * encrypted DB value
   *        ↓
   * decrypt()
   *        ↓
   * QQ + QR
   *        ↓
   * QA = QQ × QR
   *
   * Encryption key never comes to frontend.
   */

  decryptSupplierResponse(
    enquiryId: number,
    enquirySupplierId: number
  ):
    Observable<
      ApiResponse<ChairmanSupplierResponse>
    > {

    return this.http.post<
      ApiResponse<ChairmanSupplierResponse>
    >(
      `${this.API_URL}/${enquiryId}/suppliers/${enquirySupplierId}/decrypt`,
      {}
    );

  }

}