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
  Router
} from '@angular/router';



import {
  SupplierResponseService,
  SupplierEnquiry,
  SupplierResponseItem,
  SaveSupplierResponseRequest
} from '../../core/services/supplier-response';
import Swal from 'sweetalert2';


@Component({
  selector: 'app-supplier-response',

  standalone: true,

  imports: [
    CommonModule,
    FormsModule
  ],

  templateUrl: './supplier-response.html',

  styleUrl: './supplier-response.scss'
})
export class SupplierResponseComponent
  implements OnInit {


  // =========================================================
  // SERVICE
  // =========================================================

  private readonly supplierResponseService =
    inject(SupplierResponseService);

  private readonly router =
    inject(Router);


  // =========================================================
  // ENQUIRIES
  // =========================================================

  enquiries: SupplierEnquiry[] = [];

  selectedEnquiry: SupplierEnquiry | null = null;


  // =========================================================
  // LOADING
  // =========================================================

  loadingEnquiries = false;

  loadingEnquiry = false;

  savingDraft = false;

  submitting = false;


  // =========================================================
  // MESSAGES
  // =========================================================

  errorMessage = '';

  successMessage = '';


  // =========================================================
  // SEARCH
  // =========================================================

  searchTerm = '';


  // =========================================================
  // VIEW MODE
  // =========================================================

  viewMode:
    | 'list'
    | 'details' = 'list';


  // =========================================================
  // SUBMIT CONFIRMATION
  // =========================================================

  showSubmitConfirmation = false;

  submitPassword = '';

  submitPasswordError = '';

  authenticatingSubmit = false;

  submitPasswordAttempts = 0;

  readonly maxSubmitPasswordAttempts = 3;


  // =========================================================
  // INIT
  // =========================================================

  ngOnInit(): void {

    this.loadMyEnquiries();

  }


  // =========================================================
  // LOAD MY ENQUIRIES
  // =========================================================

  loadMyEnquiries(): void {

    this.loadingEnquiries = true;

    this.errorMessage = '';

    this.supplierResponseService
      .getMyEnquiries()
      .subscribe({

        next: (response) => {

          this.loadingEnquiries = false;

          if (response.success) {

            this.enquiries =
              response.data || [];

          } else {

            this.enquiries = [];

            this.errorMessage =
              response.message ||
              'Unable to load enquiries.';

          }

        },

        error: (error) => {

          this.loadingEnquiries = false;

          this.enquiries = [];

          this.errorMessage =
            error?.error?.message ||
            'Unable to load assigned enquiries.';

        }

      });

  }


  // =========================================================
  // FILTERED ENQUIRIES
  // =========================================================

  get filteredEnquiries(): SupplierEnquiry[] {

    const search =
      this.searchTerm
        .trim()
        .toLowerCase();


    if (!search) {

      return this.enquiries;

    }


    return this.enquiries.filter(
      (enquiry) => {

        return (

          enquiry.enquiry_number
            ?.toLowerCase()
            .includes(search)

          ||

          enquiry.division
            ?.toLowerCase()
            .includes(search)

          ||

          enquiry.status
            ?.toLowerCase()
            .includes(search)

          ||

          enquiry.response_status
            ?.toLowerCase()
            .includes(search)

        );

      }
    );

  }


  // =========================================================
  // OPEN ENQUIRY
  // =========================================================

  openEnquiry(
    enquiryId: number
  ): void {

    this.loadingEnquiry = true;

    this.errorMessage = '';

    this.successMessage = '';

    this.selectedEnquiry = null;

    this.viewMode = 'details';


    this.supplierResponseService
      .getEnquiry(enquiryId)
      .subscribe({

        next: (response) => {

          this.loadingEnquiry = false;


          if (!response.success) {

            this.viewMode = 'list';

            this.errorMessage =
              response.message ||
              'Unable to load enquiry.';

            return;

          }


          const data: any =
            response.data as any;


          // =================================================
          // ENQUIRY ITEMS
          // =================================================

          const enquiryItems: any[] =
            Array.isArray(data?.items)
              ? data.items
              : [];


          // =================================================
          // SAVED RESPONSE ITEMS
          // =================================================

          const savedResponseItems: any[] =
            Array.isArray(data?.response?.items)
              ? data.response.items
              : [];


          // =================================================
          // RESPONSE LOOKUP
                                                                                                                                                                                                                                                                                        

          const responseMap =
            new Map<number, any>();


          for (
            const responseItem
            of savedResponseItems
          ) {

            const enquiryItemId =
              Number(
                responseItem?.enquiryItemId
                ??
                responseItem?.enquiry_item_id
              );


            if (
              Number.isInteger(enquiryItemId) &&
              enquiryItemId > 0
            ) {

              responseMap.set(
                enquiryItemId,
                responseItem
              );

            }

          }


          // =================================================
          // MERGE ENQUIRY + SAVED RESPONSE
          // =================================================

          const mergedItems =
            enquiryItems.map(
              (item: any) => {

                const enquiryItemId =
                  Number(
                    item?.enquiry_item_id
                  );


                const savedResponse =
                  responseMap.get(
                    enquiryItemId
                  );


                return {

                  ...item,

                  response_quantity:
                    savedResponse?.response_quantity
                    ??
                    savedResponse?.responseQuantity
                    ??
                    null,

                  rate:
                    savedResponse?.rate
                    ??
                    null,

                  remarks:
                    savedResponse?.remarks
                    ??
                    ''

                };

              }
            );


          // =================================================
          // RESPONSE STATUS
          // =================================================

          const responseStatus =
            data?.response?.status
            ??
            data?.response_status
            ??
            'PENDING';


          // =================================================
          // BUILD FRONTEND MODEL
          // =================================================

          this.selectedEnquiry = {

            ...data,

            enquiry_id:
              data?.enquiry_id
              ??
              data?.enquiry?.enquiry_id
              ??
              enquiryId,

            enquiry_number:
              data?.enquiry_number
              ??
              data?.enquiry?.enquiry_number
              ??
              '',

            division:
              data?.division
              ??
              data?.enquiry?.division
              ??
              '',

            enquiry_date:
              data?.enquiry_date
              ??
              data?.enquiry?.enquiry_date
              ??
              '',

            valid_up_to:
              data?.valid_up_to
              ??
              data?.enquiry?.valid_up_to
              ??
              '',


            // -------------------------------------------------
            // DEADLINE
            // -------------------------------------------------

            response_deadline_expired:
              data?.response_deadline_expired
              ??
              data?.enquiry?.response_deadline_expired
              ??
              0,

            response_days_remaining:
              data?.response_days_remaining
              ??
              data?.enquiry?.response_days_remaining
              ??
              0,


            pdf_file_name:
              data?.pdf_file_name
              ??
              data?.enquiry?.pdf_file_name
              ??
              '',

            status:
              data?.status
              ??
              data?.enquiry?.status
              ??
              '',

            response_status:
              String(
                responseStatus
              ).toUpperCase(),


            // -------------------------------------------------
            // IMPORTANT
            //
            // HTML uses selectedEnquiry.items
            //
            // Therefore saved Quantity,
            // Rate and Remarks are merged here.
            // -------------------------------------------------

            items:
              mergedItems,


            // -------------------------------------------------
            // KEEP RESPONSE OBJECT
            // -------------------------------------------------

            response:
              data?.response
              ??
              null

          } as SupplierEnquiry;

        },


        error: (error) => {

          this.loadingEnquiry = false;

          this.viewMode = 'list';

          this.errorMessage =
            error?.error?.message ||
            'Unable to load enquiry details.';

        }

      });

  }


  // =========================================================
  // BACK TO LIST
  // =========================================================

  backToList(): void {

    this.selectedEnquiry = null;

    this.viewMode = 'list';

    this.errorMessage = '';

    this.successMessage = '';

  }


  // =========================================================
  // RESPONSE ITEMS
  // =========================================================

  get responseItems():
    SupplierResponseItem[] {

    return this.selectedEnquiry?.items || [];

  }


  // =========================================================
  // CHECK RESPONSE DEADLINE
  // =========================================================

  get isResponseExpired(): boolean {

    if (!this.selectedEnquiry) {

      return false;

    }


    const backendExpired =
      Number(
        this.selectedEnquiry
          .response_deadline_expired
        ?? 0
      ) === 1;


    if (backendExpired) {

      return true;

    }


    const validUpTo =
      this.selectedEnquiry.valid_up_to;


    if (!validUpTo) {

      return false;

    }


    const deadline =
      this.parseDateOnly(
        validUpTo
      );


    const today =
      this.getTodayDateOnly();


    return today > deadline;

  }


  // =========================================================
  // GET REMAINING DAYS
  // =========================================================

  get responseDaysRemaining(): number {

    if (!this.selectedEnquiry) {

      return 0;

    }


    const backendDays =
      Number(
        this.selectedEnquiry
          .response_days_remaining
        ?? 0
      );


    if (
      Number.isFinite(backendDays) &&
      backendDays >= 0
    ) {

      return backendDays;

    }


    return 0;

  }


  // =========================================================
  // DEADLINE DATE PARSER
  // =========================================================

  private parseDateOnly(
    value: string
  ): Date {

    const datePart =
      String(value)
        .substring(0, 10);


    const parts =
      datePart.split('-');


    if (parts.length !== 3) {

      return new Date(value);

    }


    return new Date(

      Number(parts[0]),

      Number(parts[1]) - 1,

      Number(parts[2])

    );

  }


  // =========================================================
  // TODAY DATE ONLY
  // =========================================================

  private getTodayDateOnly(): Date {

    const now =
      new Date();


    return new Date(

      now.getFullYear(),

      now.getMonth(),

      now.getDate()

    );

  }


  // =========================================================
  // CAN EDIT
  // =========================================================

  get canEditResponse(): boolean {

    const status =
      this.selectedEnquiry
        ?.response_status;


    if (
      status === 'SUBMITTED' ||
      status === 'LOCKED'
    ) {

      return false;

    }


    if (
      this.isResponseExpired
    ) {

      return false;

    }


    return true;

  }


  // =========================================================
  // RESPONSE STATUS
  // =========================================================

  get responseStatus(): string {

    return (

      this.selectedEnquiry
        ?.response_status

      ||

      'PENDING'

    );

  }


  // =========================================================
  // TOTAL ITEMS
  // =========================================================

  get totalItems(): number {

    return this.responseItems.length;

  }


  // =========================================================
  // COMPLETED ITEMS
  // =========================================================

  get completedItems(): number {

    return this.responseItems.filter(
      (item) => {

        return (

          item.response_quantity !==
            undefined

          &&

          item.response_quantity !==
            null

          &&

          Number(
            item.response_quantity
          ) > 0

        );

      }
    ).length;

  }


  // =========================================================
  // ITEM COMPLETED
  // =========================================================

  isItemCompleted(
    item: SupplierResponseItem
  ): boolean {

    return (

      item.response_quantity !==
        undefined

      &&

      item.response_quantity !==
        null

      &&

      Number(
        item.response_quantity
      ) > 0

    );

  }


  // =========================================================
  // VALIDATE FINAL RESPONSE
  // =========================================================

  validateResponse(): boolean {

    this.errorMessage = '';


    if (!this.selectedEnquiry) {

      this.errorMessage =
        'Please select an enquiry.';

      return false;

    }


    // -------------------------------------------------------
    // EXPIRY
    // -------------------------------------------------------

    if (this.isResponseExpired) {

      this.errorMessage =
        'Quotation response period has expired. Supplier response can no longer be submitted or modified.';

      return false;

    }


    // -------------------------------------------------------
    // STATUS
    // -------------------------------------------------------

    if (
      this.selectedEnquiry.response_status ===
        'SUBMITTED' ||

      this.selectedEnquiry.response_status ===
        'LOCKED'
    ) {

      this.errorMessage =
        'Supplier response has already been submitted and cannot be modified.';

      return false;

    }


    // -------------------------------------------------------
    // ITEMS
    // -------------------------------------------------------

    if (!this.responseItems.length) {

      this.errorMessage =
        'No enquiry items available.';

      return false;

    }


    // -------------------------------------------------------
    // VALIDATE EVERY ITEM
    // -------------------------------------------------------

    for (
      const item of this.responseItems
    ) {

      // Quantity

      if (
        item.response_quantity ===
          undefined

        ||

        item.response_quantity ===
          null

        ||

        !Number.isFinite(
          Number(
            item.response_quantity
          )
        )

        ||

        Number(
          item.response_quantity
        ) <= 0
      ) {

        this.errorMessage =
          `Please enter response quantity for item ${
            item.serial_number || ''
          }.`;

        return false;

      }


      // Rate

      if (
        item.rate ===
          undefined

        ||

        item.rate ===
          null

        ||

        !Number.isFinite(
          Number(item.rate)
        )

        ||

        Number(item.rate) < 0
      ) {

        this.errorMessage =
          `Please enter a valid rate for item ${
            item.serial_number || ''
          }.`;

        return false;

      }

    }


    return true;

  }


  // =========================================================
  // VALIDATE DRAFT
  // =========================================================

  validateDraftResponse(): boolean {

    this.errorMessage = '';


    if (!this.selectedEnquiry) {

      this.errorMessage =
        'Please select an enquiry.';

      return false;

    }


    // -------------------------------------------------------
    // EXPIRY
    // -------------------------------------------------------

    if (this.isResponseExpired) {

      this.errorMessage =
        'Quotation response period has expired. You can no longer save changes.';

      return false;

    }


    // -------------------------------------------------------
    // EDIT PERMISSION
    // -------------------------------------------------------

    if (!this.canEditResponse) {

      this.errorMessage =
        'This supplier response cannot be modified.';

      return false;

    }


    // -------------------------------------------------------
    // ITEMS
    // -------------------------------------------------------

    if (!this.responseItems.length) {

      this.errorMessage =
        'No enquiry items available.';

      return false;

    }


    // -------------------------------------------------------
    // VALIDATE ENTERED DRAFT ROWS
    //
    // Completely blank rows are allowed.
    // -------------------------------------------------------

    for (
      const item
      of this.responseItems
    ) {

      const quantityValue =
        item.response_quantity;

      const rateValue =
        item.rate;


      const quantityEntered =
        quantityValue !==
          undefined

        &&

        quantityValue !==
          null

        &&

        String(
          quantityValue
        ).trim() !== '';


      const rateEntered =
        rateValue !==
          undefined

        &&

        rateValue !==
          null

        &&

        String(
          rateValue
        ).trim() !== '';


      // Completely blank row

      if (
        !quantityEntered &&
        !rateEntered
      ) {

        continue;

      }


      // Quantity without Rate

      if (
        quantityEntered &&
        !rateEntered
      ) {

        this.errorMessage =
          `Please enter rate for item ${
            item.serial_number || ''
          }.`;

        return false;

      }


      // Rate without Quantity

      if (
        !quantityEntered &&
        rateEntered
      ) {

        this.errorMessage =
          `Please enter response quantity for item ${
            item.serial_number || ''
          }.`;

        return false;

      }


      const quantity =
        Number(
          quantityValue
        );

      const rate =
        Number(
          rateValue
        );


      if (
        !Number.isFinite(quantity) ||
        quantity <= 0
      ) {

        this.errorMessage =
          `Please enter a valid response quantity for item ${
            item.serial_number || ''
          }.`;

        return false;

      }


      if (
        !Number.isFinite(rate) ||
        rate < 0
      ) {

        this.errorMessage =
          `Please enter a valid rate for item ${
            item.serial_number || ''
          }.`;

        return false;

      }

    }


    return true;

  }


  // =========================================================
  // BUILD FINAL REQUEST
  // =========================================================

  private buildRequest():
    SaveSupplierResponseRequest {

    return {

      items:

        this.responseItems.map(
          (item) => ({

            enquiryItemId:
              Number(
                item.enquiry_item_id
              ),

            responseQuantity:
              Number(
                item.response_quantity
              ),

            rate:
              Number(
                item.rate
              ),

            remarks:
              item.remarks?.trim()
              ||
              ''

          })
        )

    };

  }


  // =========================================================
  // BUILD DRAFT REQUEST
  //
  // IMPORTANT:
  //
  // Only rows having BOTH quantity and rate
  // are sent to backend.
  //
  // This matches backend validation.
  //
  // Remarks are also sent with the row.
  // =========================================================

  private buildDraftRequest():
    SaveSupplierResponseRequest {

    return {

      items:

        this.responseItems

          .filter(
            (item) => {

              const hasQuantity =
                item.response_quantity !==
                  undefined

                &&

                item.response_quantity !==
                  null

                &&

                String(
                  item.response_quantity
                ).trim() !== '';


              const hasRate =
                item.rate !==
                  undefined

                &&

                item.rate !==
                  null

                &&

                String(
                  item.rate
                ).trim() !== '';


              return (
                hasQuantity &&
                hasRate
              );

            }
          )

          .map(
            (item) => ({

              enquiryItemId:
                Number(
                  item.enquiry_item_id
                ),

              responseQuantity:
                Number(
                  item.response_quantity
                ),

              rate:
                Number(
                  item.rate
                ),

              remarks:
                item.remarks?.trim()
                ||
                ''

            })
          )

    };

  }


  // =========================================================
  // SAVE DRAFT
  // =========================================================

  saveDraft(): void {

    if (!this.selectedEnquiry) {

      return;

    }


    // -------------------------------------------------------
    // EXPIRY
    // -------------------------------------------------------

    if (this.isResponseExpired) {

      this.errorMessage =
        'Quotation response period has expired. You can no longer save changes.';

      return;

    }


    // -------------------------------------------------------
    // EDIT PERMISSION
    // -------------------------------------------------------

    if (!this.canEditResponse) {

      this.errorMessage =
        'This supplier response cannot be modified.';

      return;

    }


    // -------------------------------------------------------
    // VALIDATION
    // -------------------------------------------------------

    if (
      !this.validateDraftResponse()
    ) {

      return;

    }


    this.savingDraft = true;

    this.errorMessage = '';

    this.successMessage = '';


    const request =
      this.buildDraftRequest();


    // -------------------------------------------------------
    // DEBUG
    // -------------------------------------------------------

    console.log(
      'SAVE DRAFT REQUEST:',
      {
        enquiryId:
          this.selectedEnquiry.enquiry_id,

        request
      }
    );


    // -------------------------------------------------------
    // API
    // -------------------------------------------------------

    this.supplierResponseService
      .saveDraft(
        this.selectedEnquiry.enquiry_id,
        request
      )
      .subscribe({

        next: (response) => {

          console.log(
            'SAVE DRAFT RESPONSE:',
            response
          );


          this.savingDraft = false;


          if (response.success) {

            // ------------------------------------------------
            // UPDATE CURRENT FRONTEND STATE
            // ------------------------------------------------

            const currentItems =
              this.selectedEnquiry?.items
              ??
              [];


            this.selectedEnquiry = {

              ...this.selectedEnquiry!,

              response_status:
                'DRAFT',

              /*
               * Keep current entered items.
               *
               * Backend save response may only return:
               *
               * responseId
               * enquiryId
               * status
               * message
               *
               * Therefore we DO NOT overwrite
               * selectedEnquiry.items here.
               */

              items:
                currentItems,

              response: {

                ...(this.selectedEnquiry!
                  .response || {}),

                response_id:
                  this.getResponseIdFromApi(
                    response
                  ),

                status:
                  'DRAFT',

                items:
                  currentItems

              }

            };


            this.successMessage =
              '';


            // ------------------------------------------------
            // SUCCESS SWEETALERT
            // ------------------------------------------------

            Swal.fire({

              icon: 'success',

              title: 'Draft Saved',

              text:
                'Your response draft has been saved successfully.',

              confirmButtonText: 'OK',

              confirmButtonColor: '#7c3aed',

              heightAuto: false

            });

          } else {

            this.errorMessage =
              response.message ||
              'Unable to save draft.';

          }

        },


        error: (error) => {

          console.error(
            'SAVE DRAFT ERROR:',
            error
          );


          this.savingDraft = false;


          const backendMessage =
            error?.error?.message;


          // -------------------------------------------------
          // EXPIRY
          // -------------------------------------------------

          if (
            backendMessage
              ?.toLowerCase()
              .includes('expired')
          ) {

            this.errorMessage =
              backendMessage;

          }


          // -------------------------------------------------
          // ALREADY SUBMITTED
          // -------------------------------------------------

          else if (
            backendMessage
              ?.toLowerCase()
              .includes(
                'already been submitted'
              )
          ) {

            this.errorMessage =
              backendMessage;

          }


          // -------------------------------------------------
          // OTHER ERROR
          // -------------------------------------------------

          else {

            this.errorMessage =
              backendMessage ||
              'Unable to save response draft.';

          }

        }

      });

  }


  // =========================================================
  // GET RESPONSE ID FROM API
  // =========================================================

  private getResponseIdFromApi(
    response: any
  ): number | undefined {

    return (

      response?.data?.responseId

      ??

      response?.data?.response_id

      ??

      undefined

    );

  }


  // =========================================================
  // OPEN SUBMIT CONFIRMATION
  // =========================================================

  openSubmitConfirmation(): void {

    if (!this.selectedEnquiry) {

      return;

    }


    if (this.isResponseExpired) {

      this.errorMessage =
        'Quotation response period has expired. You can no longer submit a response.';

      return;

    }


    if (!this.canEditResponse) {

      this.errorMessage =
        'This supplier response cannot be modified.';

      return;

    }


    if (!this.validateResponse()) {

      return;

    }


    this.submitPassword = '';

    this.submitPasswordError = '';

    this.submitPasswordAttempts = 0;

    this.errorMessage = '';

    this.successMessage = '';

    this.authenticatingSubmit = false;

    this.showSubmitConfirmation = true;

  }


  // =========================================================
  // CLOSE SUBMIT CONFIRMATION
  // =========================================================

  closeSubmitConfirmation(): void {

    if (
      this.authenticatingSubmit
    ) {

      return;

    }


    this.showSubmitConfirmation = false;

    this.submitPassword = '';

    this.submitPasswordError = '';

  }


  // =========================================================
  // SUBMIT RESPONSE
  // =========================================================

  submitResponse(): void {

    if (!this.selectedEnquiry) {

      return;

    }


    // -------------------------------------------------------
    // EXPIRY
    // -------------------------------------------------------

    if (this.isResponseExpired) {

      this.showSubmitConfirmation =
        false;

      this.errorMessage =
        'Quotation response period has expired. Supplier response can no longer be submitted.';

      return;

    }


    // -------------------------------------------------------
    // EDIT PERMISSION
    // -------------------------------------------------------

    if (!this.canEditResponse) {

      this.showSubmitConfirmation =
        false;

      this.errorMessage =
        'This supplier response cannot be modified.';

      return;

    }


    // -------------------------------------------------------
    // VALIDATE
    // -------------------------------------------------------

    if (
      !this.validateResponse()
    ) {

      this.showSubmitConfirmation =
        false;

      return;

    }


    // -------------------------------------------------------
    // PASSWORD REQUIRED
    // -------------------------------------------------------

    if (
      !this.submitPassword ||
      !this.submitPassword.trim()
    ) {

      this.submitPasswordError =
        'Please enter your password.';

      return;

    }


    this.authenticatingSubmit = true;

    this.submitting = true;

    this.submitPasswordError = '';

    this.errorMessage = '';

    this.successMessage = '';


    // -------------------------------------------------------
    // BUILD REQUEST
    // -------------------------------------------------------

    const request =
      this.buildRequest();


    const submitRequest:
      SaveSupplierResponseRequest = {

      ...request,

      password:
        this.submitPassword

    };


    console.log(
      'SUBMIT RESPONSE REQUEST:',
      {
        enquiryId:
          this.selectedEnquiry.enquiry_id,

        itemCount:
          submitRequest.items.length
      }
    );


    // -------------------------------------------------------
    // API
    // -------------------------------------------------------

    this.supplierResponseService
      .submitResponse(
        this.selectedEnquiry.enquiry_id,
        submitRequest
      )
      .subscribe({

        next: (response) => {

          this.authenticatingSubmit =
            false;

          this.submitting =
            false;


          if (response.success) {

            this.showSubmitConfirmation =
              false;

            this.submitPassword = '';

            this.submitPasswordError = '';


            // ------------------------------------------------
            // UPDATE FRONTEND STATE
            // ------------------------------------------------

            const currentItems =
              this.selectedEnquiry?.items
              ??
              [];


            this.selectedEnquiry = {

              ...this.selectedEnquiry!,

              response_status:
                'LOCKED',

              items:
                currentItems,

              response: {

                ...(this.selectedEnquiry!
                  .response || {}),

                response_id:
                  this.getResponseIdFromApi(
                    response
                  ),

                status:
                  'LOCKED',

                items:
                  currentItems

              }

            };


            this.successMessage = '';


            // ------------------------------------------------
            // SUCCESS SWEETALERT
            // ------------------------------------------------

            Swal.fire({

              icon: 'success',

              title: 'Response Submitted',

              text:
                'Your supplier response has been submitted successfully.',

              confirmButtonText: 'OK',

              confirmButtonColor: '#7c3aed',

              heightAuto: false

            });

          } else {

            this.submitPasswordError =
              response.message ||
              'Unable to authenticate and submit response.';

          }

        },


        error: (error) => {

          this.authenticatingSubmit =
            false;

          this.submitting =
            false;


          const backendMessage =
            error?.error?.message;


          // =================================================
          // WRONG PASSWORD
          // =================================================

          if (

            error?.status === 403

            &&

            backendMessage
              ?.toLowerCase()
              .includes(
                'invalid password'
              )

          ) {

            this.submitPasswordAttempts += 1;

            this.submitPassword = '';


            const attemptsLeft =
              this.maxSubmitPasswordAttempts
              -
              this.submitPasswordAttempts;


            // ------------------------------------------------
            // ATTEMPTS REMAINING
            // ------------------------------------------------

            if (attemptsLeft > 0) {

              this.submitPasswordError =
                `You entered the wrong password. ` +
                `${attemptsLeft} attempt${
                  attemptsLeft === 1
                    ? ''
                    : 's'
                } remaining.`;


              return;

            }


            // ------------------------------------------------
            // 3 WRONG ATTEMPTS
            // ------------------------------------------------

            this.submitPasswordError =
              'You entered the wrong password 3 times. Please login again.';


            this.authenticatingSubmit =
              true;


            setTimeout(() => {

              localStorage.removeItem(
                'pdf_project_token'
              );

              localStorage.removeItem(
                'pdf_project_user'
              );


              this.showSubmitConfirmation =
                false;

              this.submitPassword = '';

              this.submitPasswordError =
                '';

              this.authenticatingSubmit =
                false;

              this.submitting =
                false;


              this.router.navigate([
                '/login'
              ]);

            }, 1200);


            return;

          }


          // =================================================
          // EXPIRED
          // =================================================

          if (

            backendMessage
              ?.toLowerCase()
              .includes(
                'expired'
              )

          ) {

            this.showSubmitConfirmation =
              false;

            this.errorMessage =
              backendMessage;

            return;

          }


          // =================================================
          // ALREADY SUBMITTED
          // =================================================

          if (

            backendMessage
              ?.toLowerCase()
              .includes(
                'already been submitted'
              )

          ) {

            this.showSubmitConfirmation =
              false;

            this.errorMessage =
              backendMessage;

            return;

          }


          // =================================================
          // OTHER ERROR
          // =================================================

          this.submitPasswordError =
            backendMessage ||
            'Unable to authenticate and submit response.';

        }

      });

  }


  // =========================================================
  // CLEAR MESSAGES
  // =========================================================

  clearMessages(): void {

    this.errorMessage = '';

    this.successMessage = '';

  }


  // =========================================================
  // STATUS CLASS
  // =========================================================

  getStatusClass(
    status?: string
  ): string {

    switch (
      status?.toUpperCase()
    ) {

      case 'SUBMITTED':

        return 'status-submitted';


      case 'LOCKED':

        return 'status-locked';


      case 'DRAFT':

        return 'status-draft';


      case 'PENDING':

        return 'status-pending';


      default:

        return 'status-default';

    }

  }


  // ========================================================
  // TRACK ENQUIRY
  // ========================================================

  trackByEnquiryId(
    index: number,
    enquiry: SupplierEnquiry
  ): number {

    return enquiry.enquiry_id;

  }


  // =========================================================
  // TRACK ITEM
  // =========================================================

  trackByItemId(
    index: number,
    item: SupplierResponseItem
  ): number {

    return item.enquiry_item_id;

  }

}