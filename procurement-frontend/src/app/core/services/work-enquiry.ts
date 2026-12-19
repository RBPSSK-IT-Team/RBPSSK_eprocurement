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


/* =========================================================
   WORK ENQUIRY MODEL
   (table: work_enquiries)
========================================================= */

export interface WorkEnquiry {

  work_enquiry_id: number;

  enquiry_number: string;

  division: string;

  enquiry_date: string;

  valid_up_to: string;

  pdf_file_name?: string;

  pdf_storage_path?: string;

  status: string;

  created_by?: number;

  created_at: string;

  updated_at?: string;

  /* list API only */
  item_count?: number;

  supplier_count?: number;

  /* details API only */
  items?: WorkEnquiryItem[];
}


/* =========================================================
   WORK ITEM MODEL
   (table: work_enquiry_items)
========================================================= */

export interface WorkEnquiryItem {

  work_item_id: number;

  work_enquiry_id: number;

  serial_number: number;

  work_description: string;

  unit: string | null;

  quantity: number;

  created_at?: string;
}


/* =========================================================
   CONFIRM REQUEST
   (same item shape the PDF parser returns)
========================================================= */

export interface WorkEnquiryConfirmItem {

  serialNumber: number;

  itemCode: string;

  itemName: string;

  unit: string;

  enquiryQuantity: number;
}


export interface WorkEnquiryConfirmRequest {

  enquiryNumber: string;

  division: string;

  enquiryDate: string;

  validUpTo: string;

  pdfFileName: string;

  pdfStoragePath: string;

  items: WorkEnquiryConfirmItem[];
}


/* =========================================================
   API RESPONSES
========================================================= */

export interface WorkEnquiryListResponse {

  success: boolean;

  message?: string;

  data: WorkEnquiry[];
}


export interface WorkEnquiryUploadResponse {

  success: boolean;

  message: string;

  data?: any;
}


export interface WorkEnquiryConfirmResponse {

  success: boolean;

  message: string;

  data?: {

    workEnquiryId: number;

    enquiryNumber: string;

    division: string;

    enquiryDate: string;

    validUpTo: string;

    pdfFileName: string;

    pdfStoragePath: string;

    status: string;

    itemCount: number;
  };
}


/* =========================================================
   ASSIGNED SUPPLIER
   (table: work_enquiry_suppliers)
========================================================= */

export interface WorkAssignedSupplier {

  work_enquiry_supplier_id: number;

  work_enquiry_id: number;

  supplier_id: number;

  supplier_code: string;

  supplier_name: string;

  address?: string;

  city?: string;

  state?: string;

  pincode?: string;

  contact_person?: string;

  phone?: string;

  email?: string;

  gst_number?: string;

  shared_at?: string;

  response_status:
    | 'PENDING'
    | 'DRAFT'
    | 'SUBMITTED'
    | 'LOCKED';

  submitted_at?: string;

  created_at?: string;
}


export interface WorkAssignedSupplierResponse {

  success: boolean;

  message?: string;

  data: WorkAssignedSupplier[];
}


export interface WorkAssignSuppliersResponse {

  success: boolean;

  message: string;

  data: {

    workEnquiryId: number;

    enquiryNumber: string;

    status: string;

    assignedCount: number;

    newlyAssigned: {

      assignmentId: number;

      supplierId: number;

    }[];

    alreadyAssigned: number[];
  };
}


export interface WorkRemoveAssignmentResponse {

  success: boolean;

  message?: string;

  data: {

    assignmentId: number;

    removed: boolean;
  };
}


/* =========================================================
   SERVICE
   Base path: /api/v1/work-enquiries
========================================================= */

@Injectable({
  providedIn: 'root'
})
export class WorkEnquiryService {

  private readonly http =
    inject(HttpClient);

  private readonly baseUrl =
    `${API_CONSTANTS.BASE_URL}` +
    `${API_CONSTANTS.WORK_ENQUIRIES.BASE}`;


  /* =======================================================
     GET ALL
  ======================================================= */

  getAll():
    Observable<WorkEnquiryListResponse> {

    return this.http.get<WorkEnquiryListResponse>(
      this.baseUrl
    );
  }


  /* =======================================================
     GET BY ID  (header + work items)
  ======================================================= */

  getById(
    id: number
  ): Observable<any> {

    return this.http.get(
      `${this.baseUrl}/${id}`
    );
  }


  /* =======================================================
     UPLOAD PDF  (parse only, nothing is saved)
  ======================================================= */

  uploadPdf(
    file: File
  ): Observable<WorkEnquiryUploadResponse> {

    const formData =
      new FormData();

    formData.append(
      'pdf',
      file
    );

    return this.http.post<WorkEnquiryUploadResponse>(
      `${this.baseUrl}/upload-pdf`,
      formData
    );
  }


  /* =======================================================
     CONFIRM & SAVE
  ======================================================= */

  confirmEnquiry(
    payload: WorkEnquiryConfirmRequest
  ): Observable<WorkEnquiryConfirmResponse> {

    return this.http.post<WorkEnquiryConfirmResponse>(
      `${this.baseUrl}/confirm`,
      payload
    );
  }


  /* =======================================================
     ASSIGNED SUPPLIERS
  ======================================================= */

  getAssignedSuppliers(
    workEnquiryId: number
  ): Observable<WorkAssignedSupplierResponse> {

    return this.http.get<WorkAssignedSupplierResponse>(
      `${this.baseUrl}/${workEnquiryId}/suppliers`
    );
  }


  /* =======================================================
     ASSIGN SUPPLIERS
  ======================================================= */

  assignSuppliers(
    workEnquiryId: number,
    supplierIds: number[]
  ): Observable<WorkAssignSuppliersResponse> {

    return this.http.post<WorkAssignSuppliersResponse>(
      `${this.baseUrl}/${workEnquiryId}/suppliers`,
      {
        supplierIds
      }
    );
  }


  /* =======================================================
     REMOVE SUPPLIER ASSIGNMENT
  ======================================================= */

  removeSupplierAssignment(
    assignmentId: number
  ): Observable<WorkRemoveAssignmentResponse> {

    return this.http.delete<WorkRemoveAssignmentResponse>(
      `${this.baseUrl}/suppliers/${assignmentId}`
    );
  }

}
