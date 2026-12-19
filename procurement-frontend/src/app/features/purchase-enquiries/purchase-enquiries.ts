import {
  Component,
  OnInit,
  inject
} from '@angular/core';

import {
  DatePipe
} from '@angular/common';

import {
  FormsModule
} from '@angular/forms';

import {
  PurchaseEnquiry,
  PurchaseEnquiryService,
  AssignedSupplier
} from '../../core/services/purchase-enquiry';

import {
  Supplier,
  SupplierService
} from '../../core/services/supplier';


/* =========================================================
   PREVIEW MODEL
========================================================= */

interface PurchaseEnquiryPreview {

  enquiryNumber: string;

  division: string;

  enquiryDate: string;

  validUpTo: string;

  items: PurchaseEnquiryPreviewItem[];

  originalFileName: string;

  storedFileName: string;

  filePath: string;

  fileSize: number;

  pages: number;

}


interface PurchaseEnquiryPreviewItem {

  serialNumber: number;

  itemCode: string;

  itemName: string;

  unit: string;

  enquiryQuantity: number;

}


/* =========================================================
   COMPONENT
========================================================= */

@Component({

  selector: 'app-purchase-enquiries',

  standalone: true,

  imports: [
    DatePipe,
    FormsModule
  ],

  templateUrl: './purchase-enquiries.html',

  styleUrl: './purchase-enquiries.scss'

})

export class PurchaseEnquiries implements OnInit {


  /* =========================================================
     SERVICES
  ========================================================= */

  private readonly enquiryService =
    inject(PurchaseEnquiryService);


  private readonly supplierService =
    inject(SupplierService);


  /* =========================================================
     DATA
  ========================================================= */

  enquiries: PurchaseEnquiry[] = [];

  filteredEnquiries: PurchaseEnquiry[] = [];


  /* =========================================================
     STATE
  ========================================================= */

  loading = false;

  uploading = false;

  confirming = false;

  assigningSuppliers = false;

  loadingSuppliers = false;

  loadingAssignedSuppliers = false;

  errorMessage = '';

  uploadMessage = '';

  confirmMessage = '';

  supplierMessage = '';


  /* =========================================================
     FILTERS
  ========================================================= */

  searchTerm = '';

  selectedStatus = 'ALL';


  /* =========================================================
     UPLOAD
  ========================================================= */

  selectedFile: File | null = null;

  showUploadModal = false;


  /* =========================================================
     PREVIEW
  ========================================================= */

  showPreviewModal = false;

  previewData: PurchaseEnquiryPreview | null = null;


  /* =========================================================
     SUPPLIER SELECTION
  ========================================================= */

  showSupplierModal = false;

  selectedEnquiry: PurchaseEnquiry | null = null;

  /* =========================================================
     VIEW ENQUIRY
  ========================================================= */

  showViewModal = false;

  viewLoading = false;

  viewErrorMessage = '';

  viewEnquiry: PurchaseEnquiry | null = null;

  viewAssignedSuppliers: AssignedSupplier[] = [];

  viewLoadingSuppliers = false;

  suppliers: Supplier[] = [];

  filteredSuppliers: Supplier[] = [];

  assignedSuppliers: AssignedSupplier[] = [];

  selectedSupplierIds: number[] = [];

  supplierSearchTerm = '';


  /* =========================================================
     NEW 3-STEP FLOW
     
     STEP 1 = Upload
     STEP 2 = Review
     STEP 3 = Select Suppliers
  ========================================================= */

  currentStep: 1 | 2 | 3 = 1;

  sharing = false;

  shareSuccessMessage = '';

  showShareConfirmation = false;


  /* =========================================================
     INIT
  ========================================================= */

  ngOnInit(): void {

    this.loadEnquiries();

  }


  /* =========================================================
     LOAD ENQUIRIES
  ========================================================= */

  loadEnquiries(): void {

    this.loading = true;

    this.errorMessage = '';


    this.enquiryService
      .getAll()
      .subscribe({

        next: (response) => {

          if (response.success) {

            this.enquiries =
              response.data || [];

            this.applyFilters();

          } else {

            this.errorMessage =
              response.message ||
              'Unable to load purchase enquiries.';

          }

          this.loading = false;

        },


        error: (error) => {

          console.error(
            'Purchase enquiries API error:',
            error
          );


          this.errorMessage =
            error?.error?.message ||
            'Unable to load purchase enquiries.';


          this.loading = false;

        }

      });

  }


  /* =========================================================
     FILTER
  ========================================================= */

  applyFilters(): void {

    const search =
      this.searchTerm
        .trim()
        .toLowerCase();


    this.filteredEnquiries =
      this.enquiries.filter(
        (enquiry) => {

          const matchesSearch =
            !search ||
            enquiry.enquiry_number
              ?.toLowerCase()
              .includes(search) ||
            enquiry.division
              ?.toLowerCase()
              .includes(search);


          const matchesStatus =
            this.selectedStatus === 'ALL' ||
            enquiry.status ===
              this.selectedStatus;


          return (
            matchesSearch &&
            matchesStatus
          );

        }
      );

  }


  /* =========================================================
     SEARCH
  ========================================================= */

  onSearchChange(): void {

    this.applyFilters();

  }


  /* =========================================================
     STATUS
  ========================================================= */

  onStatusChange(): void {

    this.applyFilters();

  }


  /* =========================================================
     FORMAT STATUS
  ========================================================= */

  formatStatus(
    status: string
  ): string {

    return status
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(
        /\b\w/g,
        (letter) =>
          letter.toUpperCase()
      );

  }


  /* =========================================================
     STATUS CLASS
  ========================================================= */

  getStatusClass(
    status: string
  ): string {

    switch (status) {

      case 'PENDING_REVIEW':
        return 'pending';

      case 'READY_TO_SHARE':
        return 'ready';

      case 'SHARED':
        return 'shared';

      case 'RESPONSE_IN_PROGRESS':
        return 'progress';

      case 'RESPONSE_CLOSED':
        return 'closed';

      case 'UNDER_REVIEW':
        return 'review';

      case 'COMPLETED':
        return 'completed';

      case 'CANCELLED':
        return 'cancelled';

      default:
        return 'default';

    }

  }


  /* =========================================================
     VIEW ENQUIRY DETAILS
  ========================================================= */

  openViewEnquiry(
    enquiry: PurchaseEnquiry
  ): void {

    this.showViewModal = true;

    this.viewLoading = true;

    this.viewErrorMessage = '';

    this.viewEnquiry = null;

    this.viewAssignedSuppliers = [];

    this.viewLoadingSuppliers = false;

    this.enquiryService
      .getById(enquiry.enquiry_id)
      .subscribe({

        next: (response) => {

          if (response?.success) {

            this.viewEnquiry =
              response.data;

            this.loadViewAssignedSuppliers(
              enquiry.enquiry_id
            );

          } else {

            this.viewErrorMessage =
              response?.message ||
              'Unable to load enquiry details.';

          }

          this.viewLoading = false;

        },

        error: (error) => {

          console.error(
            'View enquiry API error:',
            error
          );

          this.viewErrorMessage =
            error?.error?.message ||
            'Unable to load enquiry details.';

          this.viewLoading = false;

        }

      });
  }


  /* =========================================================
     LOAD ASSIGNED SUPPLIERS FOR VIEW
  ========================================================= */

  private loadViewAssignedSuppliers(
    enquiryId: number
  ): void {

    this.viewLoadingSuppliers = true;

    this.enquiryService
      .getAssignedSuppliers(enquiryId)
      .subscribe({

        next: (response) => {

          if (response?.success) {

            this.viewAssignedSuppliers =
              response.data || [];

          } else {

            this.viewAssignedSuppliers = [];

          }

          this.viewLoadingSuppliers = false;

        },

        error: (error) => {

          console.error(
            'View assigned suppliers API error:',
            error
          );

          this.viewAssignedSuppliers = [];

          this.viewLoadingSuppliers = false;

        }

      });
  }


  /* =========================================================
     CLOSE VIEW MODAL
  ========================================================= */

  closeViewEnquiry(): void {

    if (this.viewLoading) {
      return;
    }

    this.showViewModal = false;

    this.viewEnquiry = null;

    this.viewAssignedSuppliers = [];

    this.viewErrorMessage = '';

  }


  /* =========================================================
     OPEN UPLOAD MODAL
  ========================================================= */

  openUploadModal(): void {

    this.resetUploadFlow();

    this.currentStep = 1;

    this.showUploadModal = true;

  }


  /* =========================================================
     RESET UPLOAD FLOW
  ========================================================= */

  private resetUploadFlow(): void {

    this.selectedFile = null;

    this.previewData = null;

    this.selectedSupplierIds = [];

    this.suppliers = [];

    this.filteredSuppliers = [];

    this.assignedSuppliers = [];

    this.supplierSearchTerm = '';

    this.uploadMessage = '';

    this.confirmMessage = '';

    this.supplierMessage = '';

    this.shareSuccessMessage = '';

    this.showShareConfirmation = false;

    this.showPreviewModal = false;

    this.showSupplierModal = false;

    this.uploading = false;

    this.confirming = false;

    this.assigningSuppliers = false;

    this.sharing = false;

  }


  /* =========================================================
     CLOSE UPLOAD MODAL
  ========================================================= */

  closeUploadModal(): void {

    if (this.uploading) {

      return;

    }


    this.showUploadModal = false;

    this.selectedFile = null;

    this.uploadMessage = '';

  }


  /* =========================================================
     FILE SELECT
  ========================================================= */

  onFileSelected(
    event: Event
  ): void {

    const input =
      event.target as HTMLInputElement;


    if (
      !input.files ||
      input.files.length === 0
    ) {

      this.selectedFile = null;

      return;

    }


    const file =
      input.files[0];


    this.validateAndSetFile(file);

  }


  /* =========================================================
     VALIDATE FILE
  ========================================================= */

  private validateAndSetFile(
    file: File
  ): void {

    if (
      file.type !== 'application/pdf'
    ) {

      this.uploadMessage =
        'Only PDF files are allowed.';

      this.selectedFile = null;

      return;

    }


    /*
     * Backend currently supports PDF files
     * up to 50 MB.
     */

    const maxSize =
      50 * 1024 * 1024;


    if (file.size > maxSize) {

      this.uploadMessage =
        'PDF file size must not exceed 50 MB.';

      this.selectedFile = null;

      return;

    }


    this.selectedFile = file;

    this.uploadMessage = '';

  }


  /* =========================================================
     DRAG & DROP
  ========================================================= */

  onDrop(
    event: DragEvent
  ): void {

    event.preventDefault();


    if (
      !event.dataTransfer ||
      event.dataTransfer.files.length === 0
    ) {

      return;

    }


    const file =
      event.dataTransfer.files[0];


    this.validateAndSetFile(file);

  }


  /* =========================================================
     DRAG OVER
  ========================================================= */

  onDragOver(
    event: DragEvent
  ): void {

    event.preventDefault();

  }


  /* =========================================================
     REMOVE SELECTED FILE
  ========================================================= */

  removeSelectedFile(): void {

    if (this.uploading) {

      return;

    }


    this.selectedFile = null;

    this.uploadMessage = '';

  }


  /* =========================================================
     UPLOAD PDF
     
     IMPORTANT:
     Upload only extracts and parses PDF.
     It does NOT save enquiry to DB.
  ========================================================= */

  uploadPdf(): void {

    if (!this.selectedFile) {

      this.uploadMessage =
        'Please select a PDF file first.';

      return;

    }


    this.uploading = true;

    this.uploadMessage = '';


    this.enquiryService
      .uploadPdf(this.selectedFile)
      .subscribe({

        next: (response) => {

          if (!response.success) {

            this.uploadMessage =
              response.message ||
              'Unable to process PDF.';

            this.uploading = false;

            return;

          }


          const data =
            response.data;


          if (
            !data ||
            !data.purchaseEnquiry
          ) {

            this.uploadMessage =
              'PDF processed, but purchase enquiry data was not found.';

            this.uploading = false;

            return;

          }


          const parsed =
            data.purchaseEnquiry;


          if (
            !parsed.enquiryNumber ||
            !parsed.division ||
            !parsed.enquiryDate ||
            !parsed.validUpTo
          ) {

            this.uploadMessage =
              'Purchase enquiry details could not be extracted completely. Please verify the PDF.';

            this.uploading = false;

            return;

          }


          this.previewData = {

            enquiryNumber:
              parsed.enquiryNumber,

            division:
              parsed.division,

            enquiryDate:
              parsed.enquiryDate,

            validUpTo:
              parsed.validUpTo,

            items:
              parsed.items || [],

            originalFileName:
              data.originalFileName,

            storedFileName:
              data.storedFileName,

            filePath:
              data.filePath,

            fileSize:
              data.fileSize,

            pages:
              data.pages

          };


          /*
           * Move to Review step.
           */

          this.currentStep = 2;

          this.showUploadModal = false;

          this.showPreviewModal = true;

          this.selectedFile = null;

          this.uploading = false;

        },


        error: (error) => {

          console.error(
            'PDF upload error:',
            error
          );


          this.uploadMessage =
            error?.error?.message ||
            'Unable to upload PDF.';

          this.uploading = false;

        }

      });

  }


  /* =========================================================
     CLOSE PREVIEW
  ========================================================= */

  closePreview(): void {

    if (
      this.confirming ||
      this.sharing
    ) {

      return;

    }


    this.showPreviewModal = false;

    this.previewData = null;

    this.confirmMessage = '';

    this.currentStep = 1;

  }


  /* =========================================================
     BACK TO UPLOAD
  ========================================================= */

  backToUpload(): void {

    if (
      this.confirming ||
      this.sharing
    ) {

      return;

    }


    this.showPreviewModal = false;

    this.showUploadModal = true;

    this.currentStep = 1;

    this.confirmMessage = '';

  }


  /* =========================================================
     GO TO SUPPLIER SELECTION
     
     This is the new Step 3.
  ========================================================= */

  goToSupplierSelection(): void {

    if (!this.previewData) {

      return;

    }


    if (
      !this.previewData.enquiryNumber ||
      !this.previewData.division
    ) {

      this.confirmMessage =
        'Please verify the extracted enquiry details before continuing.';

      return;

    }


    if (
      !this.previewData.items ||
      this.previewData.items.length === 0
    ) {

      this.confirmMessage =
        'No enquiry items were extracted from the PDF. Please verify the PDF before continuing.';

      return;

    }


    this.confirmMessage = '';

    this.currentStep = 3;

    this.selectedSupplierIds = [];

    this.supplierSearchTerm = '';

    this.supplierMessage = '';

    this.shareSuccessMessage = '';

    this.showPreviewModal = false;

    this.showSupplierModal = true;

    this.loadSuppliers();

  }


  /* =========================================================
     BACK TO REVIEW
  ========================================================= */

  backToReview(): void {

    if (this.sharing) {

      return;

    }


    this.showSupplierModal = false;

    this.showPreviewModal = true;

    this.currentStep = 2;

    this.supplierMessage = '';

  }


  /* =========================================================
     DATE CONVERSION
  ========================================================= */

  private convertDateToMySqlFormat(
    date: string
  ): string {

    if (!date) {

      return date;

    }


    /*
     * Already YYYY-MM-DD.
     */

    if (
      /^\d{4}-\d{2}-\d{2}$/.test(date)
    ) {

      return date;

    }


    /*
     * DD/MM/YYYY
     */

    const parts =
      date.split('/');


    if (
      parts.length === 3
    ) {

      const [
        day,
        month,
        year
      ] = parts;


      return `${year}-${month}-${day}`;

    }


    /*
     * DD-MM-YYYY
     */

    const hyphenParts =
      date.split('-');


    if (
      hyphenParts.length === 3 &&
      hyphenParts[0].length === 2
    ) {

      const [
        day,
        month,
        year
      ] = hyphenParts;


      return `${year}-${month}-${day}`;

    }


    return date;

  }


  /* =========================================================
     CONFIRM & SAVE
     
     Kept for backward compatibility.
     
     New UI should use:
     goToSupplierSelection()
     +
     confirmAndShare()
  ========================================================= */

  confirmAndSave(): void {

    if (!this.previewData) {

      return;

    }


    this.confirming = true;

    this.confirmMessage = '';


    const payload = {

      enquiryNumber:
        this.previewData.enquiryNumber,

      division:
        this.previewData.division,

      enquiryDate:
        this.convertDateToMySqlFormat(
          this.previewData.enquiryDate
        ),

      validUpTo:
        this.convertDateToMySqlFormat(
          this.previewData.validUpTo
        ),

      pdfFileName:
        this.previewData.originalFileName,

      pdfStoragePath:
        this.previewData.filePath,

      items:
        this.previewData.items

    };


    this.enquiryService
      .confirmEnquiry(payload)
      .subscribe({

        next: (response) => {

          if (response.success) {

            this.confirmMessage =
              'Purchase enquiry saved successfully.';

            this.confirming = false;

            this.showPreviewModal = false;

            this.previewData = null;

            this.currentStep = 1;

            this.loadEnquiries();

          } else {

            this.confirmMessage =
              response.message ||
              'Unable to save purchase enquiry.';

            this.confirming = false;

          }

        },


        error: (error) => {

          console.error(
            'Confirm enquiry error:',
            error
          );


          this.confirmMessage =
            error?.error?.message ||
            'Unable to save purchase enquiry.';


          this.confirming = false;

        }

      });

  }


  /* =========================================================
     LOAD ALL ACTIVE SUPPLIERS
  ========================================================= */

  private loadSuppliers(): void {

    this.loadingSuppliers = true;

    this.supplierMessage = '';


    this.supplierService
      .getAll(true)
      .subscribe({

        next: (response) => {

          if (response.success) {

            this.suppliers =
              (response.data || [])
                .filter(
                  supplier =>
                    supplier.is_active === true ||
                    supplier.is_active === 1
                );


            this.applySupplierSearch();

          } else {

            this.suppliers = [];

            this.filteredSuppliers = [];

            this.supplierMessage =
              response.message ||
              'Unable to load suppliers.';

          }


          this.loadingSuppliers = false;

        },


        error: (error) => {

          console.error(
            'Suppliers API error:',
            error
          );


          this.suppliers = [];

          this.filteredSuppliers = [];

          this.supplierMessage =
            error?.error?.message ||
            'Unable to load suppliers.';


          this.loadingSuppliers = false;

        }

      });

  }


  /* =========================================================
     SUPPLIER SEARCH
  ========================================================= */

  onSupplierSearchChange(): void {

    this.applySupplierSearch();

  }


  /* =========================================================
     FILTER SUPPLIERS
     
     Search by:
     - supplier name
     - supplier code
     - city
     - contact person
     - email
  ========================================================= */

  private applySupplierSearch(): void {

    const search =
      this.supplierSearchTerm
        .trim()
        .toLowerCase();


    if (!search) {

      this.filteredSuppliers =
        [...this.suppliers];

      return;

    }


    this.filteredSuppliers =
      this.suppliers.filter(
        supplier => {

          const supplierName =
            supplier.supplier_name
              ?.toLowerCase() || '';

          const supplierCode =
            supplier.supplier_code
              ?.toLowerCase() || '';

          const city =
            supplier.city
              ?.toLowerCase() || '';

          const contactPerson =
            supplier.contact_person
              ?.toLowerCase() || '';

          const email =
            supplier.email
              ?.toLowerCase() || '';


          return (
            supplierName.includes(search) ||
            supplierCode.includes(search) ||
            city.includes(search) ||
            contactPerson.includes(search) ||
            email.includes(search)
          );

        }
      );

  }


  /* =========================================================
     CLEAR SUPPLIER SEARCH
  ========================================================= */

  clearSupplierSearch(): void {

    this.supplierSearchTerm = '';

    this.applySupplierSearch();

  }


  /* =========================================================
     GET SUPPLIER INITIALS
  ========================================================= */

  getSupplierInitials(
    supplier: Supplier
  ): string {

    const name =
      supplier.supplier_name?.trim() || 'S';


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
     CHECK SUPPLIER SELECTED
  ========================================================= */

  isSupplierSelected(
    supplierId: number
  ): boolean {

    return this.selectedSupplierIds
      .includes(
        supplierId
      );

  }


  /* =========================================================
     TOGGLE SUPPLIER SELECTION
  ========================================================= */

  toggleSupplierSelection(
    supplierId: number
  ): void {

    const index =
      this.selectedSupplierIds
        .indexOf(
          supplierId
        );


    if (index >= 0) {

      this.selectedSupplierIds
        .splice(
          index,
          1
        );

    } else {

      this.selectedSupplierIds
        .push(
          supplierId
        );

    }


    this.supplierMessage = '';

  }


  /* =========================================================
     SELECT ALL VISIBLE SUPPLIERS
  ========================================================= */

  selectAllVisibleSuppliers(): void {

    const visibleSupplierIds =
      this.filteredSuppliers
        .map(
          supplier =>
            supplier.supplier_id
        );


    for (
      const supplierId
      of visibleSupplierIds
    ) {

      if (
        !this.selectedSupplierIds
          .includes(supplierId)
      ) {

        this.selectedSupplierIds
          .push(supplierId);

      }

    }


    this.supplierMessage = '';

  }


  /* =========================================================
     CLEAR ALL SUPPLIER SELECTION
  ========================================================= */

  clearSupplierSelection(): void {

    this.selectedSupplierIds = [];

    this.supplierMessage = '';

  }


  /* =========================================================
     SELECTED SUPPLIER COUNT
  ========================================================= */

  get selectedSupplierCount(): number {

    return this.selectedSupplierIds.length;

  }


  /* =========================================================
     AVAILABLE SUPPLIER COUNT
  ========================================================= */

  get availableSupplierCount(): number {

    return this.suppliers.length;

  }


  /* =========================================================
     LOAD ASSIGNED SUPPLIERS
     
     Kept for existing assignment functionality
     and backward compatibility.
  ========================================================= */

  private loadAssignedSuppliers(
    enquiryId: number
  ): void {

    this.loadingAssignedSuppliers = true;


    this.enquiryService
      .getAssignedSuppliers(
        enquiryId
      )
      .subscribe({

        next: (response) => {

          if (response.success) {

            this.assignedSuppliers =
              response.data || [];

          } else {

            this.assignedSuppliers = [];

            this.supplierMessage =
              response.message ||
              'Unable to load assigned suppliers.';

          }


          this.loadingAssignedSuppliers = false;

        },


        error: (error) => {

          console.error(
            'Assigned suppliers API error:',
            error
          );


          this.assignedSuppliers = [];

          this.supplierMessage =
            error?.error?.message ||
            'Unable to load assigned suppliers.';


          this.loadingAssignedSuppliers = false;

        }

      });

  }


  /* =========================================================
     CHECK IF SUPPLIER IS ALREADY ASSIGNED
     
     Kept for backward compatibility.
  ========================================================= */

  isSupplierAlreadyAssigned(
    supplierId: number
  ): boolean {

    return this.assignedSuppliers
      .some(
        supplier =>
          supplier.supplier_id ===
          supplierId
      );

  }


  /* =========================================================
     CONFIRM SHARE DIALOG
  ========================================================= */

  openShareConfirmation(): void {

    if (!this.previewData) {

      return;

    }


    if (
      this.selectedSupplierIds.length === 0
    ) {

      this.supplierMessage =
        'Please select at least one supplier before continuing.';

      return;

    }


    this.supplierMessage = '';

    this.showShareConfirmation = true;

  }


  /* =========================================================
     CLOSE SHARE CONFIRMATION
  ========================================================= */

  closeShareConfirmation(): void {

    if (this.sharing) {

      return;

    }


    this.showShareConfirmation = false;

  }


  /* =========================================================
     CONFIRM & SHARE
     
     CURRENT FRONTEND FLOW:
     
     1. Save enquiry
     2. Get enquiry ID
     3. Assign selected suppliers
     4. Refresh enquiry list
     
     Backend transaction can be consolidated later.
  ========================================================= */

  confirmAndShare(): void {

    if (!this.previewData) {

      return;

    }


    if (
      this.selectedSupplierIds.length === 0
    ) {

      this.supplierMessage =
        'Please select at least one supplier.';

      return;

    }


    this.sharing = true;

    this.confirming = true;

    this.showShareConfirmation = false;

    this.supplierMessage = '';

    this.confirmMessage = '';

    this.shareSuccessMessage = '';


    const payload = {

      enquiryNumber:
        this.previewData.enquiryNumber,

      division:
        this.previewData.division,

      enquiryDate:
        this.convertDateToMySqlFormat(
          this.previewData.enquiryDate
        ),

      validUpTo:
        this.convertDateToMySqlFormat(
          this.previewData.validUpTo
        ),

      pdfFileName:
        this.previewData.originalFileName,

      pdfStoragePath:
        this.previewData.filePath,

      items:
        this.previewData.items

    };


    /*
     * STEP 1
     * Save enquiry and enquiry items.
     */

    this.enquiryService
      .confirmEnquiry(payload)
      .subscribe({

        next: (response) => {

          if (!response.success) {

            this.handleShareError(
              response.message ||
              'Unable to save purchase enquiry.'
            );

            return;

          }


          const enquiryId =
            response.data?.enquiryId;


          if (!enquiryId) {

            this.handleShareError(
              'Purchase enquiry was saved, but enquiry ID was not returned.'
            );

            return;

          }


          /*
           * STEP 2
           * Assign selected suppliers.
           */

          this.assignSuppliersAfterSave(
            enquiryId
          );

        },


        error: (error) => {

          console.error(
            'Confirm and share enquiry error:',
            error
          );


          this.handleShareError(
            error?.error?.message ||
            'Unable to save purchase enquiry.'
          );

        }

      });

  }


  /* =========================================================
     ASSIGN SUPPLIERS AFTER ENQUIRY SAVE
  ========================================================= */

  private assignSuppliersAfterSave(
    enquiryId: number
  ): void {

    this.enquiryService
      .assignSuppliers(
        enquiryId,
        this.selectedSupplierIds
      )
      .subscribe({

        next: (response) => {

          if (!response.success) {

            /*
             * Enquiry was saved, but supplier assignment
             * failed. Keep the error visible.
             */

            this.handleShareError(
              response.message ||
              'Enquiry was saved, but suppliers could not be assigned.'
            );

            return;

          }


          /*
           * SUCCESS
           */

          this.confirming = false;

          this.sharing = false;

          this.shareSuccessMessage =
            'Purchase enquiry shared successfully.';


          this.showSupplierModal = false;

          this.showPreviewModal = false;

          this.previewData = null;

          this.selectedFile = null;

          this.selectedSupplierIds = [];

          this.suppliers = [];

          this.filteredSuppliers = [];

          this.supplierSearchTerm = '';

          this.currentStep = 1;


          /*
           * Refresh table from DB.
           */

          this.loadEnquiries();

        },


        error: (error) => {

          console.error(
            'Assign suppliers after save error:',
            error
          );


          this.handleShareError(
            error?.error?.message ||
            'Enquiry was saved, but suppliers could not be assigned.'
          );

        }

      });

  }


  /* =========================================================
     SHARE ERROR
  ========================================================= */

  private handleShareError(
    message: string
  ): void {

    this.confirming = false;

    this.sharing = false;

    this.supplierMessage = message;

  }


  /* =========================================================
     CLOSE SUPPLIER SELECTION
  ========================================================= */

  closeSupplierAssignment(): void {

    if (this.sharing) {

      return;

    }


    /*
     * If this is the new upload flow,
     * go back to review instead of closing everything.
     */

    if (
      this.previewData &&
      this.currentStep === 3
    ) {

      this.backToReview();

      return;

    }


    /*
     * Backward-compatible behaviour.
     */

    this.showSupplierModal = false;

    this.selectedEnquiry = null;

    this.selectedSupplierIds = [];

    this.suppliers = [];

    this.filteredSuppliers = [];

    this.assignedSuppliers = [];

    this.supplierSearchTerm = '';

    this.supplierMessage = '';

  }


  /* =========================================================
     LEGACY SUPPLIER ASSIGNMENT
     
     Kept because old HTML / future edit flow may still
     call openSupplierAssignment().
  ========================================================= */

  openSupplierAssignment(
    enquiry: PurchaseEnquiry
  ): void {

    this.selectedEnquiry =
      enquiry;

    this.selectedSupplierIds = [];

    this.suppliers = [];

    this.filteredSuppliers = [];

    this.assignedSuppliers = [];

    this.supplierSearchTerm = '';

    this.supplierMessage = '';

    this.showSupplierModal = true;

    this.currentStep = 3;


    this.loadSuppliers();

    this.loadAssignedSuppliers(
      enquiry.enquiry_id
    );

  }


  /* =========================================================
     LEGACY ASSIGN SELECTED SUPPLIERS
  ========================================================= */

  assignSelectedSuppliers(): void {

    if (!this.selectedEnquiry) {

      return;

    }


    if (
      this.selectedSupplierIds.length === 0
    ) {

      this.supplierMessage =
        'Please select at least one supplier.';

      return;

    }


    this.assigningSuppliers = true;

    this.supplierMessage = '';


    this.enquiryService
      .assignSuppliers(
        this.selectedEnquiry.enquiry_id,
        this.selectedSupplierIds
      )
      .subscribe({

        next: (response) => {

          if (response.success) {

            this.supplierMessage =
              'Supplier(s) assigned successfully.';


            this.assigningSuppliers =
              false;


            this.selectedSupplierIds = [];


            this.loadAssignedSuppliers(
              this.selectedEnquiry!
                .enquiry_id
            );


            this.loadEnquiries();

          } else {

            this.supplierMessage =
              response.message ||
              'Unable to assign suppliers.';

            this.assigningSuppliers =
              false;

          }

        },


        error: (error) => {

          console.error(
            'Assign suppliers error:',
            error
          );


          this.supplierMessage =
            error?.error?.message ||
            'Unable to assign suppliers.';


          this.assigningSuppliers =
            false;

        }

      });

  }


  /* =========================================================
     REMOVE SUPPLIER ASSIGNMENT
     
     Kept for backward compatibility.
  ========================================================= */

  removeSupplierAssignment(
    assignmentId: number
  ): void {

    const confirmed =
      window.confirm(
        'Are you sure you want to remove this supplier assignment?'
      );


    if (!confirmed) {

      return;

    }


    this.enquiryService
      .removeSupplierAssignment(
        assignmentId
      )
      .subscribe({

        next: (response) => {

          if (response.success) {

            this.supplierMessage =
              'Supplier assignment removed successfully.';


            if (this.selectedEnquiry) {

              this.loadAssignedSuppliers(
                this.selectedEnquiry
                  .enquiry_id
              );

            }


            this.loadEnquiries();

          } else {

            this.supplierMessage =
              response.message ||
              'Unable to remove supplier assignment.';

          }

        },


        error: (error) => {

          console.error(
            'Remove supplier assignment error:',
            error
          );


          this.supplierMessage =
            error?.error?.message ||
            'Unable to remove supplier assignment.';

        }

      });

  }


  /* =========================================================
     GET CURRENT STEP LABEL
  ========================================================= */

  getStepLabel(
    step: number
  ): string {

    switch (step) {

      case 1:
        return 'Upload PDF';

      case 2:
        return 'Review Enquiry';

      case 3:
        return 'Select Suppliers';

      default:
        return '';

    }

  }


  /* =========================================================
     STEP COMPLETED
  ========================================================= */

  isStepCompleted(
    step: number
  ): boolean {

    return this.currentStep > step;

  }


  /* =========================================================
     FILE SIZE
  ========================================================= */

  formatFileSize(
    bytes: number
  ): string {

    if (bytes === 0) {

      return '0 Bytes';

    }


    const units = [
      'Bytes',
      'KB',
      'MB',
      'GB'
    ];


    const index =
      Math.floor(
        Math.log(bytes) /
        Math.log(1024)
      );


    return (
      parseFloat(
        (
          bytes /
          Math.pow(
            1024,
            index
          )
        ).toFixed(2)
      ) +
      ' ' +
      units[index]
    );

  }


  /* =========================================================
     SUPPLIER LOCATION TEXT
  ========================================================= */

  getSupplierLocation(
    supplier: Supplier
  ): string {

    const parts: string[] = [];


    if (supplier.city) {

      parts.push(
        supplier.city
      );

    }


    if (supplier.state) {

      parts.push(
        supplier.state
      );

    }


    return parts.join(', ');

  }


  /* =========================================================
     SUPPLIER SECONDARY INFO
  ========================================================= */

  getSupplierSecondaryInfo(
    supplier: Supplier
  ): string {

    const parts: string[] = [];


    if (supplier.supplier_code) {

      parts.push(
        supplier.supplier_code
      );

    }


    const location =
      this.getSupplierLocation(
        supplier
      );


    if (location) {

      parts.push(
        location
      );

    }


    return parts.join(' • ');

  }


  /* =========================================================
     TRACK SUPPLIER
  ========================================================= */

  trackSupplier(
    _index: number,
    supplier: Supplier
  ): number {

    return supplier.supplier_id;

  }


  /* =========================================================
     TRACK ENQUIRY
  ========================================================= */

  trackEnquiry(
    _index: number,
    enquiry: PurchaseEnquiry
  ): number {

    return enquiry.enquiry_id;

  }

}