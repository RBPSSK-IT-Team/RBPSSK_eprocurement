
import {
  Component,
  OnInit,
  inject
} from '@angular/core';

import {
  CommonModule
} from '@angular/common';

import {
  FormsModule
} from '@angular/forms';

import {
  Supplier,
  SupplierService
} from '../../core/services/supplier';


/* =========================================================
   SUPPLIER FORM MODEL
========================================================= */

interface SupplierForm {

  supplier_code: string;

  supplier_name: string;

  address: string;

  city: string;

  state: string;

  pincode: string;

  contact_person: string;

  phone: string;

  email: string;

  gst_number: string;

  is_active: boolean;

}


@Component({
  selector: 'app-suppliers',

  standalone: true,

  imports: [
    CommonModule,
    FormsModule
  ],

  templateUrl: './suppliers.html',

  styleUrl: './suppliers.scss'
})
export class Suppliers implements OnInit {


  /* =========================================================
     SERVICE
  ========================================================= */

  private readonly supplierService =
    inject(SupplierService);


  /* =========================================================
     DATA
  ========================================================= */

  suppliers: Supplier[] = [];

  filteredSuppliers: Supplier[] = [];


  /* =========================================================
     PAGE STATE
  ========================================================= */

  loading = false;

  errorMessage = '';


  /* =========================================================
     SEARCH
  ========================================================= */

  searchTerm = '';


  /* =========================================================
     MODAL STATE
  ========================================================= */

  showFormModal = false;

  showViewModal = false;


  /* =========================================================
     MODAL MODE
  ========================================================= */

  formMode: 'add' | 'edit' = 'add';


  /* =========================================================
     FORM STATE
  ========================================================= */

  saving = false;

  formError = '';

  formSuccess = '';


  /* =========================================================
     CURRENT SUPPLIER
  ========================================================= */

  selectedSupplier: Supplier | null = null;

  editingSupplierId: number | null = null;


  /* =========================================================
     VIEW STATE
  ========================================================= */

  viewLoading = false;

  viewError = '';


  /* =========================================================
     SUPPLIER FORM
  ========================================================= */

  supplierForm: SupplierForm =
    this.getEmptyForm();


  /* =========================================================
     INIT
  ========================================================= */

  ngOnInit(): void {

    this.loadSuppliers();

  }


  /* =========================================================
     EMPTY FORM
  ========================================================= */

  private getEmptyForm(): SupplierForm {

    return {

      supplier_code: '',

      supplier_name: '',

      address: '',

      city: '',

      state: '',

      pincode: '',

      contact_person: '',

      phone: '',

      email: '',

      gst_number: '',

      is_active: true

    };

  }


  /* =========================================================
     LOAD SUPPLIERS
  ========================================================= */

  loadSuppliers(): void {

    this.loading = true;

    this.errorMessage = '';


    this.supplierService
      .getAll()
      .subscribe({

        next: (response) => {

          this.loading = false;


          if (response.success) {

            this.suppliers =
              response.data || [];

            this.applyFilters();

          } else {

            this.suppliers = [];

            this.filteredSuppliers = [];

            this.errorMessage =
              response.message ||
              'Unable to load suppliers.';

          }

        },


        error: (error) => {

          console.error(
            'Suppliers API error:',
            error
          );


          this.loading = false;

          this.suppliers = [];

          this.filteredSuppliers = [];


          this.errorMessage =
            error?.error?.message ||
            'Unable to load suppliers.';

        }

      });

  }


  /* =========================================================
     FILTER SUPPLIERS
  ========================================================= */

  applyFilters(): void {

    const search =
      this.searchTerm
        .trim()
        .toLowerCase();


    if (!search) {

      this.filteredSuppliers =
        [...this.suppliers];

      return;

    }


    this.filteredSuppliers =
      this.suppliers.filter(
        (supplier) => {

          const supplierName =
            supplier.supplier_name
              ?.toLowerCase() || '';

          const supplierCode =
            supplier.supplier_code
              ?.toLowerCase() || '';

          const contactPerson =
            supplier.contact_person
              ?.toLowerCase() || '';

          const phone =
            supplier.phone
              ?.toLowerCase() || '';

          const email =
            supplier.email
              ?.toLowerCase() || '';

          const city =
            supplier.city
              ?.toLowerCase() || '';

          const state =
            supplier.state
              ?.toLowerCase() || '';


          return (

            supplierName.includes(search) ||

            supplierCode.includes(search) ||

            contactPerson.includes(search) ||

            phone.includes(search) ||

            email.includes(search) ||

            city.includes(search) ||

            state.includes(search)

          );

        }
      );

  }


  /* =========================================================
     SEARCH CHANGE
  ========================================================= */

  onSearchChange(): void {

    this.applyFilters();

  }


  /* =========================================================
     CLEAR SEARCH
  ========================================================= */

  clearSearch(): void {

    this.searchTerm = '';

    this.applyFilters();

  }


  /* =========================================================
     ADD SUPPLIER
  ========================================================= */

  openAddSupplier(): void {

    this.formMode = 'add';

    this.editingSupplierId = null;

    this.selectedSupplier = null;

    this.supplierForm =
      this.getEmptyForm();

    this.formError = '';

    this.formSuccess = '';

    this.showFormModal = true;

  }


  /* =========================================================
     EDIT SUPPLIER
  ========================================================= */

  openEditSupplier(
    supplier: Supplier
  ): void {

    this.formMode = 'edit';

    this.editingSupplierId =
      supplier.supplier_id;

    this.formError = '';

    this.formSuccess = '';

    this.saving = false;

    this.showFormModal = true;


    /*
     * First clear the form.
     */

    this.supplierForm =
      this.getEmptyForm();


    /*
     * Load latest information
     * from backend.
     */

    this.supplierService
      .getById(
        supplier.supplier_id
      )
      .subscribe({

        next: (response) => {

          if (
            response.success &&
            response.data
          ) {

            this.selectedSupplier =
              response.data;


            this.supplierForm = {

              supplier_code:
                response.data.supplier_code || '',

              supplier_name:
                response.data.supplier_name || '',

              address:
                response.data.address || '',

              city:
                response.data.city || '',

              state:
                response.data.state || '',

              pincode:
                response.data.pincode || '',

              contact_person:
                response.data.contact_person || '',

              phone:
                response.data.phone || '',

              email:
                response.data.email || '',

              gst_number:
                response.data.gst_number || '',

              is_active:
                response.data.is_active === true ||
                response.data.is_active === 1

            };

          } else {

            this.formError =
              response.message ||
              'Unable to load supplier details.';

          }

        },


        error: (error) => {

          console.error(
            'Get supplier error:',
            error
          );


          this.formError =
            error?.error?.message ||
            'Unable to load supplier details.';

        }

      });

  }


  /* =========================================================
     VIEW SUPPLIER
  ========================================================= */

  openViewSupplier(
    supplier: Supplier
  ): void {

    this.selectedSupplier = null;

    this.viewError = '';

    this.viewLoading = true;

    this.showViewModal = true;


    this.supplierService
      .getById(
        supplier.supplier_id
      )
      .subscribe({

        next: (response) => {

          this.viewLoading = false;


          if (
            response.success &&
            response.data
          ) {

            this.selectedSupplier =
              response.data;

          } else {

            this.viewError =
              response.message ||
              'Unable to load supplier details.';

          }

        },


        error: (error) => {

          console.error(
            'View supplier error:',
            error
          );


          this.viewLoading = false;

          this.viewError =
            error?.error?.message ||
            'Unable to load supplier details.';

        }

      });

  }


  /* =========================================================
     CLOSE FORM MODAL
  ========================================================= */

  closeFormModal(): void {

    if (this.saving) {

      return;

    }


    this.showFormModal = false;

    this.formError = '';

    this.formSuccess = '';

    this.editingSupplierId = null;

    this.selectedSupplier = null;

    this.supplierForm =
      this.getEmptyForm();

  }


  /* =========================================================
     CLOSE VIEW MODAL
  ========================================================= */

  closeViewModal(): void {

    this.showViewModal = false;

    this.selectedSupplier = null;

    this.viewError = '';

    this.viewLoading = false;

  }


  /* =========================================================
     SAVE SUPPLIER
  ========================================================= */

  saveSupplier(): void {

    this.formError = '';

    this.formSuccess = '';


    /*
     * BASIC VALIDATION
     */

    if (
      !this.supplierForm.supplier_name.trim()
    ) {

      this.formError =
        'Supplier name is required.';

      return;

    }


    if (
      !this.supplierForm.supplier_code.trim()
    ) {

      this.formError =
        'Supplier code is required.';

      return;

    }


    if (
      this.supplierForm.email &&
      !this.isValidEmail(
        this.supplierForm.email
      )
    ) {

      this.formError =
        'Please enter a valid email address.';

      return;

    }


    if (
      this.supplierForm.pincode &&
      !/^\d{6}$/.test(
        this.supplierForm.pincode.trim()
      )
    ) {

      this.formError =
        'Pincode must contain 6 digits.';

      return;

    }


    if (
      this.supplierForm.phone &&
      !/^[0-9+\-\s]{7,15}$/.test(
        this.supplierForm.phone.trim()
      )
    ) {

      this.formError =
        'Please enter a valid phone number.';

      return;

    }


    const payload: Partial<Supplier> = {

      supplier_code:
        this.supplierForm.supplier_code.trim(),

      supplier_name:
        this.supplierForm.supplier_name.trim(),

      address:
        this.supplierForm.address.trim(),

      city:
        this.supplierForm.city.trim(),

      state:
        this.supplierForm.state.trim(),

      pincode:
        this.supplierForm.pincode.trim(),

      contact_person:
        this.supplierForm.contact_person.trim(),

      phone:
        this.supplierForm.phone.trim(),

      email:
        this.supplierForm.email.trim(),

      gst_number:
        this.supplierForm.gst_number.trim(),

      is_active:
        this.supplierForm.is_active

    };


    this.saving = true;


    /* =======================================================
       EDIT
    ======================================================= */

    if (
      this.formMode === 'edit' &&
      this.editingSupplierId !== null
    ) {

      this.supplierService
        .update(
          this.editingSupplierId,
          payload
        )
        .subscribe({

          next: (response) => {

            this.saving = false;


            if (response.success) {

              this.formSuccess =
                response.message ||
                'Supplier updated successfully.';


              /*
               * Refresh list from DB.
               */

              this.loadSuppliers();


              setTimeout(() => {

                this.closeFormModal();

              }, 700);

            } else {

              this.formError =
                response.message ||
                'Unable to update supplier.';

            }

          },


          error: (error) => {

            console.error(
              'Update supplier error:',
              error
            );


            this.saving = false;

            this.formError =
              error?.error?.message ||
              'Unable to update supplier.';

          }

        });


      return;

    }


    /* =======================================================
       CREATE
    ======================================================= */

    this.supplierService
      .create(payload)
      .subscribe({

        next: (response) => {

          this.saving = false;


          if (response.success) {

            this.formSuccess =
              response.message ||
              'Supplier created successfully.';


            /*
             * Refresh supplier list.
             */

            this.loadSuppliers();


            setTimeout(() => {

              this.closeFormModal();

            }, 700);

          } else {

            this.formError =
              response.message ||
              'Unable to create supplier.';

          }

        },


        error: (error) => {

          console.error(
            'Create supplier error:',
            error
          );


          this.saving = false;

          this.formError =
            error?.error?.message ||
            'Unable to create supplier.';

        }

      });

  }


  /* =========================================================
     EMAIL VALIDATION
  ========================================================= */

  private isValidEmail(
    email: string
  ): boolean {

    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      .test(
        email.trim()
      );

  }


  /* =========================================================
     SUPPLIER INITIALS
  ========================================================= */

  getSupplierInitials(
    supplier: Supplier
  ): string {

    const name =
      supplier.supplier_name?.trim() ||
      'Supplier';


    const words =
      name
        .split(/\s+/)
        .filter(Boolean);


    if (words.length === 1) {

      return words[0]
        .substring(0, 2)
        .toUpperCase();

    }


    return (
      words[0][0] +
      words[1][0]
    ).toUpperCase();

  }


  /* =========================================================
     SUPPLIER STATUS
  ========================================================= */

  isActive(
    supplier: Supplier
  ): boolean {

    return (
      supplier.is_active === true ||
      supplier.is_active === 1
    );

  }


  /* =========================================================
     STATUS LABEL
  ========================================================= */

  getStatusLabel(
    supplier: Supplier
  ): string {

    return this.isActive(supplier)
      ? 'Active'
      : 'Inactive';

  }


  /* =========================================================
     LOCATION
  ========================================================= */

  getLocation(
    supplier: Supplier
  ): string {

    const parts = [

      supplier.city,

      supplier.state

    ].filter(Boolean);


    return parts.length
      ? parts.join(', ')
      : '—';

  }


  /* =========================================================
     RELOAD
  ========================================================= */

  reloadSuppliers(): void {

    this.loadSuppliers();

  }


  /* =========================================================
     TRACK BY
  ========================================================= */

  trackBySupplierId(
    index: number,
    supplier: Supplier
  ): number {

    return supplier.supplier_id;

  }

}

