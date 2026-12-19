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

import {
  API_CONSTANTS
} from '../constants/api.constants';


// =========================================================
// SUPPLIER RESPONSE ITEM
// =========================================================

export interface SupplierResponseItem {

  response_item_id?: number;

  response_id?: number;

  enquiry_item_id: number;

  serial_number?: number;

  item_code?: string;

  item_name?: string;

  unit?: string;

  enquiry_quantity?: number;

  response_quantity?: number | null;

  rate?: number | null;

  remarks?: string;
}


// =========================================================
// SUPPLIER RESPONSE
// =========================================================

export interface SupplierResponse {

  response_id?: number;

  enquiry_supplier_id?: number;

  enquiry_id?: number;

  supplier_id?: number;

  status?: 'DRAFT' | 'SUBMITTED' | 'LOCKED';

  submitted_at?: string | null;

  locked_at?: string | null;

  created_at?: string;

  updated_at?: string;

  items?: SupplierResponseItem[];
}


// =========================================================
// SUPPLIER ASSIGNED ENQUIRY
// =========================================================

export interface SupplierEnquiry {

  enquiry_id: number;

  enquiry_number: string;

  division: string;

  enquiry_date: string;

  valid_up_to: string;

  /*
   * -------------------------------------------------------
   * RESPONSE DEADLINE INFORMATION
   * -------------------------------------------------------
   *
   * 0 = Supplier can respond
   * 1 = Response period expired
   */

  response_deadline_expired?: number | boolean;

  /*
   * -------------------------------------------------------
   * REMAINING DAYS
   * -------------------------------------------------------
   *
   * Example:
   *
   * 5 = 5 days remaining
   * 0 = Last day / deadline today
   */

  response_days_remaining?: number;


  pdf_file_name?: string;

  status: string;

  enquiry_supplier_id?: number;

  supplier_id?: number;

  response_status?: string;

  shared_at?: string;

  submitted_at?: string;

  items?: SupplierResponseItem[];

  response?: SupplierResponse | null;
}


// =========================================================
// API RESPONSE - MY ENQUIRIES
// =========================================================

export interface SupplierEnquiryListResponse {

  success: boolean;

  message?: string;

  data: SupplierEnquiry[];
}


// =========================================================
// API RESPONSE - SINGLE ENQUIRY
// =========================================================

export interface SupplierEnquiryResponse {

  success: boolean;

  message?: string;

  data: SupplierEnquiry;
}


// =========================================================
// API RESPONSE - SAVE DRAFT / SUBMIT
// =========================================================

export interface SupplierResponseApiResponse {

  success: boolean;

  message?: string;

  data?: SupplierResponse | {
    responseId?: number;
    enquiryId?: number;
    status?: 'DRAFT' | 'SUBMITTED' | 'LOCKED';
    message?: string;
  };
}


// =========================================================
// ADMIN SUPPLIER RESPONSE
// =========================================================

export interface AdminSupplierResponse {

  enquiry_supplier_id: number;

  enquiry_id: number;

  supplier_id: number;

  enquiry_number: string;

  division: string;

  enquiry_date: string;

  valid_up_to: string;

  /*
   * -------------------------------------------------------
   * RESPONSE DEADLINE INFORMATION
   * -------------------------------------------------------
   */

  response_deadline_expired?: number | boolean;

  response_days_remaining?: number;


  pdf_file_name?: string;

  enquiry_status: string;

  supplier_code: string;

  supplier_name: string;

  contact_person?: string;

  phone?: string;

  email?: string;

  shared_at?: string;

  response_status?: string;

  submitted_at?: string;

  assignment_created_at?: string;

  response_id?: number;

  response_status_detail?: string;

  response_submitted_at?: string;

  locked_at?: string;

  response_created_at?: string;
}


// =========================================================
// API RESPONSE - ADMIN SUPPLIER RESPONSES
// =========================================================

export interface AdminSupplierResponseApiResponse {

  success: boolean;

  message?: string;

  data: AdminSupplierResponse[];
}


// =========================================================
// SAVE RESPONSE ITEM
// =========================================================

export interface SupplierResponseItemRequest {

  /*
   * ID of enquiry item
   */
  enquiryItemId: number;

  /*
   * Supplier entered quantity
   */
  responseQuantity: number;

  /*
   * Supplier entered rate
   */
  rate: number;

  /*
   * Optional supplier remarks
   *
   * This value is saved in supplier_response_items.
   */
  remarks?: string;
}


// =========================================================
// SAVE RESPONSE REQUEST
//
// Used for:
// 1. Save Draft
// 2. Final Submit
// =========================================================

export interface SaveSupplierResponseRequest {

  items: SupplierResponseItemRequest[];

  /*
   * Password is required ONLY for final submission.
   *
   * Save Draft:
   * password is not required.
   *
   * Final Submit:
   * password is required.
   */

  password?: string;
}


// =========================================================
// SUPPLIER RESPONSE SERVICE
// =========================================================

@Injectable({
  providedIn: 'root'
})
export class SupplierResponseService {


  // =======================================================
  // HTTP
  // =======================================================

  private readonly http =
    inject(HttpClient);


  // =======================================================
  // BASE URL
  // =======================================================

  private readonly baseUrl =
    `${API_CONSTANTS.BASE_URL}/supplier-responses`;


  // =======================================================
  // GET ALL SUPPLIER RESPONSES - ADMIN
  //
  // Admin ला supplier response ची
  // metadata आणि status दिसेल.
  //
  // Rate / Quantity या API मधून मिळणार नाहीत.
  // =======================================================

  getAllSupplierResponsesForAdmin():
    Observable<AdminSupplierResponseApiResponse> {

    return this.http.get<AdminSupplierResponseApiResponse>(
      `${this.baseUrl}/admin`
    );

  }


  // =======================================================
  // GET MY ASSIGNED ENQUIRIES
  //
  // Supplier ला assign झालेल्या enquiries.
  // =======================================================

  getMyEnquiries():
    Observable<SupplierEnquiryListResponse> {

    return this.http.get<SupplierEnquiryListResponse>(
      `${this.baseUrl}/my-enquiries`
    );

  }


  // =======================================================
  // GET SINGLE ENQUIRY
  //
  // Supplier specific enquiry
  // +
  // items
  // +
  // existing saved response
  // +
  // deadline information
  //
  // IMPORTANT:
  // Existing DRAFT response सुद्धा या API मधून
  // परत मिळेल.
  //
  // Backend:
  //
  // response.items[]
  //
  // मध्ये:
  //
  // response_quantity
  // rate
  // remarks
  //
  // मिळतील.
  // =======================================================

  getEnquiry(
    enquiryId: number
  ):
    Observable<SupplierEnquiryResponse> {

    return this.http.get<SupplierEnquiryResponse>(
      `${this.baseUrl}/${enquiryId}`
    );

  }


  // =======================================================
  // SAVE DRAFT
  //
  // Supplier response temporarily save करणे.
  //
  // Password required नाही.
  //
  // Draft मध्ये:
  //
  // Quantity
  // Rate
  // Remarks
  //
  // तिन्ही values backend ला पाठवल्या जातात.
  //
  // Backend:
  //
  // Day 21 -> Allowed
  // Day 22 -> Reject
  // =======================================================

  saveDraft(
    enquiryId: number,
    request: SaveSupplierResponseRequest
  ):
    Observable<SupplierResponseApiResponse> {


    /*
     * -----------------------------------------------------
     * BUILD CLEAN DRAFT REQUEST
     * -----------------------------------------------------
     *
     * Password intentionally remove केला आहे.
     *
     * Draft save करताना password verify होत नाही.
     *
     * Quantity:
     * responseQuantity
     *
     * Rate:
     * rate
     *
     * Remarks:
     * remarks
     *
     * हे तिन्ही backend ला जातील.
     */

    const draftRequest: SaveSupplierResponseRequest = {

      items:
        Array.isArray(request?.items)

          ? request.items.map(
              item => ({

                enquiryItemId:
                  Number(
                    item.enquiryItemId
                  ),

                responseQuantity:
                  Number(
                    item.responseQuantity
                  ),

                rate:
                  Number(
                    item.rate
                  ),

                /*
                 * Empty remarks असल्यास empty string.
                 *
                 * Backend ते NULL मध्ये store करू शकतो.
                 */

                remarks:
                  item.remarks !== undefined &&
                  item.remarks !== null
                    ? String(
                        item.remarks
                      ).trim()
                    : ''

              })
            )

          : []

    };


    return this.http.post<SupplierResponseApiResponse>(

      `${this.baseUrl}/${enquiryId}/draft`,

      draftRequest

    );

  }


  // =======================================================
  // SUBMIT FINAL RESPONSE
  //
  // Supplier final quotation submit करतो.
  //
  // Request:
  //
  // {
  //   items: [
  //     {
  //       enquiryItemId: 1,
  //       responseQuantity: 100,
  //       rate: 50,
  //       remarks: "..."
  //     }
  //   ],
  //   password: "supplier-password"
  // }
  //
  // Backend password verify करेल.
  //
  // Correct password:
  //
  // SUBMITTED
  //      ↓
  // LOCKED
  //
  // Wrong password:
  //
  // Backend returns 403
  //
  // Frontend मध्ये wrong-password modal वरच
  // message दाखवला जाईल.
  //
  // Backend deadline:
  //
  // Day 21 -> Allowed
  // Day 22 -> Reject
  // =======================================================

  submitResponse(
    enquiryId: number,
    request: SaveSupplierResponseRequest
  ):
    Observable<SupplierResponseApiResponse> {


    /*
     * -----------------------------------------------------
     * BUILD FINAL SUBMIT REQUEST
     * -----------------------------------------------------
     */

    const submitRequest:
      SaveSupplierResponseRequest = {

      items:
        Array.isArray(request?.items)

          ? request.items.map(
              item => ({

                enquiryItemId:
                  Number(
                    item.enquiryItemId
                  ),

                responseQuantity:
                  Number(
                    item.responseQuantity
                  ),

                rate:
                  Number(
                    item.rate
                  ),

                /*
                 * Remarks final submit मध्ये सुद्धा
                 * backend ला पाठवले जातील.
                 */

                remarks:
                  item.remarks !== undefined &&
                  item.remarks !== null
                    ? String(
                        item.remarks
                      ).trim()
                    : ''

              })
            )

          : [],

      /*
       * Password ONLY final submit साठी.
       */

      password:
        request.password

    };


    return this.http.post<SupplierResponseApiResponse>(

      `${this.baseUrl}/${enquiryId}/submit`,

      submitRequest

    );

  }

}