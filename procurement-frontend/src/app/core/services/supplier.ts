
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

import {
  API_CONSTANTS
} from '../constants/api.constants';


/* =========================================================
   SUPPLIER MODEL
========================================================= */

export interface Supplier {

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

  is_active: boolean | number;

  created_at?: string;

  updated_at?: string;

}


/* =========================================================
   SUPPLIER LIST RESPONSE
========================================================= */

export interface SupplierListResponse {

  success: boolean;

  message?: string;

  data: Supplier[];

}


/* =========================================================
   SUPPLIER RESPONSE
========================================================= */

export interface SupplierResponse {

  success: boolean;

  message?: string;

  data?: Supplier;

}


/* =========================================================
   SUPPLIER SERVICE
========================================================= */

@Injectable({
  providedIn: 'root'
})
export class SupplierService {

  private readonly http =
    inject(HttpClient);


  /* =======================================================
     GET ALL SUPPLIERS
  ======================================================= */

  getAll(activeOnly = false):
    Observable<SupplierListResponse> {

    let params = new HttpParams();
    if (activeOnly) {
      params = params.set('activeOnly', 'true');
    }

    return this.http.get<SupplierListResponse>(
      `${API_CONSTANTS.BASE_URL}` +
      `${API_CONSTANTS.SUPPLIERS.BASE}`,
      { params }
    );

  }


  /* =======================================================
     GET SUPPLIER BY ID
  ======================================================= */

  getById(
    supplierId: number
  ): Observable<SupplierResponse> {

    return this.http.get<SupplierResponse>(
      `${API_CONSTANTS.BASE_URL}` +
      `${API_CONSTANTS.SUPPLIERS.BASE}/${supplierId}`
    );

  }


  /* =======================================================
     CREATE SUPPLIER
  ======================================================= */

  create(
    supplier: Partial<Supplier>
  ): Observable<SupplierResponse> {

    return this.http.post<SupplierResponse>(
      `${API_CONSTANTS.BASE_URL}` +
      `${API_CONSTANTS.SUPPLIERS.BASE}`,
      supplier
    );

  }


  /* =======================================================
     UPDATE SUPPLIER
  ======================================================= */

  update(
    supplierId: number,
    supplier: Partial<Supplier>
  ): Observable<SupplierResponse> {

    return this.http.put<SupplierResponse>(
      `${API_CONSTANTS.BASE_URL}` +
      `${API_CONSTANTS.SUPPLIERS.BASE}/${supplierId}`,
      supplier
    );

  }

}

