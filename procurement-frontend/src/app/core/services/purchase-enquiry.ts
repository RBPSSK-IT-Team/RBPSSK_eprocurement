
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
   PURCHASE ENQUIRY MODEL
========================================================= */

export interface PurchaseEnquiry {

  enquiry_id: number;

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

  items?: PurchaseEnquiryItem[];
}


/* =========================================================
   ITEM MODEL
========================================================= */

export interface PurchaseEnquiryItem {

  enquiry_item_id: number;

  enquiry_id: number;

  serial_number: number;

  item_code: string;

  item_name: string;

  unit: string;

  enquiry_quantity: number;

  created_at?: string;
}


/* =========================================================
   CONFIRM ITEM MODEL
========================================================= */

export interface PurchaseEnquiryConfirmItem {

  serialNumber: number;

  itemCode: string;

  itemName: string;

  unit: string;

  enquiryQuantity: number;
}


/* =========================================================
   CONFIRM ENQUIRY REQUEST
========================================================= */

export interface PurchaseEnquiryConfirmRequest {

  enquiryNumber: string;

  division: string;

  enquiryDate: string;

  validUpTo: string;

  pdfFileName: string;

  pdfStoragePath: string;

  items: PurchaseEnquiryConfirmItem[];
}


/* =========================================================
   API RESPONSE
========================================================= */

export interface PurchaseEnquiryListResponse {

  success: boolean;

  message: string;

  data: PurchaseEnquiry[];
}


/* =========================================================
   UPLOAD RESPONSE
========================================================= */

export interface PurchaseEnquiryUploadResponse {

  success: boolean;

  message: string;

  data?: any;
}


/* =========================================================
   CONFIRM RESPONSE
========================================================= */

export interface PurchaseEnquiryConfirmResponse {

  success: boolean;

  message: string;

  data?: {

    enquiryId: number;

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
   ASSIGNED SUPPLIER MODEL
========================================================= */

export interface AssignedSupplier {

  enquiry_supplier_id: number;

  enquiry_id: number;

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


/* =========================================================
   ASSIGNED SUPPLIERS RESPONSE
========================================================= */

export interface AssignedSupplierResponse {

  success: boolean;

  message: string;

  data: AssignedSupplier[];
}


/* =========================================================
   ASSIGN SUPPLIERS RESPONSE
========================================================= */

export interface AssignSuppliersResponse {

  success: boolean;

  message: string;

  data: {

    enquiryId: string;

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


/* =========================================================
   REMOVE ASSIGNMENT RESPONSE
========================================================= */

export interface RemoveSupplierAssignmentResponse {

  success: boolean;

  message: string;

  data: {

    assignmentId: string;

    removed: boolean;
  };
}


/* =========================================================
   SERVICE
========================================================= */

@Injectable({
  providedIn: 'root'
})
export class PurchaseEnquiryService {

  private readonly http =
    inject(HttpClient);


  /* =======================================================
     GET ALL
  ======================================================= */

  getAll():
    Observable<PurchaseEnquiryListResponse> {

    return this.http.get<PurchaseEnquiryListResponse>(
      `${API_CONSTANTS.BASE_URL}${API_CONSTANTS.ENQUIRIES.BASE}`
    );
  }


  /* =======================================================
     GET BY ID
  ======================================================= */

  getById(
    id: number
  ): Observable<any> {

    return this.http.get(
      `${API_CONSTANTS.BASE_URL}` +
      `${API_CONSTANTS.ENQUIRIES.BASE}/${id}`
    );
  }


  /* =======================================================
     UPLOAD PDF
  ======================================================= */

  uploadPdf(
    file: File
  ): Observable<PurchaseEnquiryUploadResponse> {

    const formData =
      new FormData();


    formData.append(
      'pdf',
      file
    );


    return this.http.post<PurchaseEnquiryUploadResponse>(
      `${API_CONSTANTS.BASE_URL}` +
      `${API_CONSTANTS.ENQUIRIES.BASE}/upload-pdf`,
      formData
    );
  }


  /* =======================================================
     CONFIRM & SAVE ENQUIRY
  ======================================================= */

  confirmEnquiry(
    payload: PurchaseEnquiryConfirmRequest
  ): Observable<PurchaseEnquiryConfirmResponse> {

    return this.http.post<PurchaseEnquiryConfirmResponse>(
      `${API_CONSTANTS.BASE_URL}` +
      `${API_CONSTANTS.ENQUIRIES.BASE}/confirm`,
      payload
    );
  }


  /* =======================================================
     GET ASSIGNED SUPPLIERS
  ======================================================= */

  getAssignedSuppliers(
    enquiryId: number
  ): Observable<AssignedSupplierResponse> {

    return this.http.get<AssignedSupplierResponse>(
      `${API_CONSTANTS.BASE_URL}` +
      `/enquiry-suppliers/${enquiryId}`
    );
  }


  /* =======================================================
     ASSIGN SUPPLIERS
  ======================================================= */

  assignSuppliers(
    enquiryId: number,
    supplierIds: number[]
  ): Observable<AssignSuppliersResponse> {

    return this.http.post<AssignSuppliersResponse>(
      `${API_CONSTANTS.BASE_URL}` +
      `/enquiry-suppliers/${enquiryId}`,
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
  ): Observable<RemoveSupplierAssignmentResponse> {

    return this.http.delete<RemoveSupplierAssignmentResponse>(
      `${API_CONSTANTS.BASE_URL}` +
      `/enquiry-suppliers/${assignmentId}`
    );
  }

}

