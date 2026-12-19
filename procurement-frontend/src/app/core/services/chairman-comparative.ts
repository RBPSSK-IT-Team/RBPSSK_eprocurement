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
   ENQUIRY
========================================================= */

export interface ComparativeEnquiry {

  enquiryId: number;

  enquiryNumber: string;

  division: string;

  enquiryDate: string;

  validUpTo: string;

  pdfFileName: string;

  status: string;

}


/* =========================================================
   SUMMARY
========================================================= */

export interface ComparativeSummary {

  totalItems: number;

  submittedSuppliers: number;

  totalAssignedSuppliers: number;

}


/* =========================================================
   FINAL RATE
========================================================= */

export interface ComparativeFinalRate {

  id?: number;

  meetingId?: number;

  enquiryId: number;

  supplierId: number;

  enquiryItemId: number;

  finalRate: string | number;

  finalQuantity: string | number;

  finalAmount: string | number;

  differenceAmount: string | number;

  createdBy?: number;

  createdAt?: string;

  updatedAt?: string;

}


/* =========================================================
   ITEM → SUPPLIER COMPARISON
========================================================= */

export interface ComparativeItemSupplier {

  rate: string | number;

  quantity: string | number;

  amount: string | number;

  /*
   * Final values
   *
   * These are optional because an item may not
   * have been finalized by Chairman yet.
   */

  finalRate?: string | number | null;

  finalQuantity?: string | number | null;

  finalAmount?: string | number | null;

  differenceAmount?: string | number | null;

}


/* =========================================================
   SUPPLIER ITEM
========================================================= */

export interface ComparativeSupplierItem {

  enquiryItemId: number;

  serialNumber: number;

  itemCode: string;

  itemName: string;

  unit: string;

  enquiryQuantity: string | number;


  /*
   * Supplier quotation
   */

  quotedQuantity: string | number;

  quotedRate: string | number;

  quotedAmount: string | number;


  /*
   * Chairman finalization
   */

  finalRate: string | number | null;

  finalQuantity: string | number | null;

  finalAmount: string | number | null;

  differenceAmount: string | number | null;


  /*
   * Supplier remarks
   */

  remarks: string | null;

}


/* =========================================================
   SUPPLIER
========================================================= */

export interface ComparativeSupplier {

  supplierId: number;

  enquirySupplierId: number;

  supplierCode: string;

  supplierName: string;

  contactPerson: string | null;

  phone: string | null;

  email: string | null;

  responseStatus: string;

  submittedAt: string | null;


  /*
   * Commercial totals
   */

  quotedTotal: string | number;

  finalTotal: string | number | null;

  differenceTotal?: string | number | null;


  /*
   * Item statistics
   */

  quotedItemsCount: number;

  totalItems: number;


  /*
   * Item-wise quotation details
   */

  items: ComparativeSupplierItem[];

}


/* =========================================================
   ITEM COMPARISON
========================================================= */

export interface ComparativeItem {

  enquiryItemId: number;

  serialNumber: number;

  itemCode: string;

  itemName: string;

  unit: string;

  enquiryQuantity: string | number;


  /*
   * Supplier-wise comparison
   */

  suppliers: {
    [supplierId: string]:
      ComparativeItemSupplier;
  };

}


/* =========================================================
   COMPLETE COMPARATIVE DATA
========================================================= */

export interface ComparativeData {

  /*
   * Meeting resolved by backend.
   *
   * This can be returned even when the frontend
   * opens the comparative page without meetingId
   * in the URL.
   */

  meetingId?: number | null;

  enquiry: ComparativeEnquiry;

  summary: ComparativeSummary;

  suppliers: ComparativeSupplier[];

  itemComparison: ComparativeItem[];


  /*
   * Chairman final-rate records
   */

  finalRates: ComparativeFinalRate[];

}


/* =========================================================
   API RESPONSE
========================================================= */

export interface ComparativeResponse {

  success: boolean;

  message: string;

  data: ComparativeData;

}


/* =========================================================
   SERVICE
========================================================= */

@Injectable({
  providedIn: 'root'
})
export class ChairmanComparativeService {


  private readonly http =
    inject(HttpClient);


  /*
   * Backend Comparative API
   */

  private readonly apiUrl =
    `${API_CONSTANTS.BASE_URL}/chairman/comparative`;


  /* =======================================================
     GET COMPARATIVE

     Without meetingId:

     GET
     /chairman/comparative/1

     With meetingId:

     GET
     /chairman/comparative/1?meetingId=2

     Backend can resolve the meetingId from the
     enquiry when it is not supplied by frontend.
  ======================================================= */

  getComparative(
    enquiryId: number,
    meetingId: number | null = null
  ): Observable<ComparativeResponse> {


    let params =
      new HttpParams();


    /*
     * Add meetingId only when available.
     */

    if (
      meetingId !== null &&
      meetingId !== undefined
    ) {

      params =
        params.set(
          'meetingId',
          meetingId.toString()
        );

    }


    return this.http.get<ComparativeResponse>(

      `${this.apiUrl}/${enquiryId}`,

      {
        params
      }

    );

  }


  /* =======================================================
     EXPORT MEETING COMPARATIVE PDF

     GET
     /chairman/comparative/meeting/:meetingId/pdf

     Backend generates the complete meeting comparative
     PDF and returns it as a Blob.
  ======================================================= */

  exportMeetingPdf(
    meetingId: number
  ): Observable<Blob> {

    return this.http.get(

      `${API_CONSTANTS.BASE_URL}/chairman/comparative/meeting/${meetingId}/pdf`,

      {
        responseType: 'blob'
      }

    );

  }

}
