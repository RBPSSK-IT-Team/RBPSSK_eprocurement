import { Routes } from '@angular/router';

import { MainLayout } from './layout/main-layout/main-layout';

import { Dashboard } from './features/dashboard/dashboard';

import { PurchaseEnquiries }
  from './features/purchase-enquiries/purchase-enquiries';

import { WorkEnquiries }
  from './features/work-enquiries/work-enquiries';

import { SupplierResponseComponent }
  from './features/supplier-response/supplier-response';

import { AdminSupplierResponses }
  from './features/admin-supplier-responses/admin-supplier-responses';

import { Login }
  from './features/auth/login/login';

import { VendorRegisterComponent }
  from './features/auth/vendor-register/vendor-register';

import { ForgotPasswordComponent }
  from './features/auth/forgot-password/forgot-password';

import { ChangePasswordComponent }
  from './features/auth/change-password/change-password';

import { VendorProfileComponent }
  from './features/vendor-profile/vendor-profile';

import { VendorOnboardingComponent }
  from './features/vendor-onboarding/vendor-onboarding';

import {
  authGuard,
  passwordChangeGuard,
  roleGuard,
  approvedVendorGuard
} from './core/guards/auth.guard';

import { Suppliers }
  from './features/suppliers/suppliers';


/* =====================================================
   CHAIRMAN
===================================================== */

import { ChairmanEnquiries }
  from './features/chairman-enquiries/chairman-enquiries';

import { ChairmanEnquiryDetails }
  from './features/chairman-enquiry-details/chairman-enquiry-details';

import { ChairmanSupplierResponse }
  from './features/chairman-supplier-response/chairman-supplier-response';

import { ChairmanMeetings }
  from './features/chairman-meetings/chairman-meetings';

import { ChairmanMeetingDetails }
  from './features/chairman-meeting-details/chairman-meeting-details';
import { ChairmanWorkComparative }
  from './features/chairman-work-comparative/chairman-work-comparative';
import { ChairmanWorkEnquiries }
  from './features/chairman-work-enquiries/chairman-work-enquiries';
import { AdminMeetings }
  from './features/admin-meetings/admin-meetings';
import { SupplierWorkResponse }
  from './features/supplier-work-response/supplier-work-response';


/* =====================================================
   CHAIRMAN COMPARATIVE
===================================================== */

import {
  ChairmanComparativeComponent
} from './features/chairman-comparative/chairman-comparative';

import {
  ChairmanComparativeEnquiries
} from './features/chairman-comparative-enquiries/chairman-comparative-enquiries';


export const routes: Routes = [

  /* =====================================================
     LOGIN
  ====================================================== */

  {
    path: 'portal',
    redirectTo: 'login',
    pathMatch: 'full'
  },

  {
    path: 'login',
    component: Login
  },

  {
    path: 'register',
    component: VendorRegisterComponent
  },

  {
    path: 'forgot-password',
    component: ForgotPasswordComponent
  },

  {
    path: 'change-password',
    component: ChangePasswordComponent,
    canActivate: [authGuard]
  },


  /* =====================================================
     MAIN LAYOUT
  ====================================================== */

  {
    path: '',
    component: MainLayout,
    canActivate: [authGuard, passwordChangeGuard],

    children: [

      /* -------------------------------------------------
         DEFAULT
      -------------------------------------------------- */

      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full'
      },


      /* -------------------------------------------------
         DASHBOARD
      -------------------------------------------------- */

      {
        path: 'dashboard',
        component: Dashboard,
        canActivate: [roleGuard('PURCHASE_ADMIN', 'PURCHASE_COMMITTEE_CHAIRMAN')]
      },


      /* -------------------------------------------------
         PURCHASE ENQUIRIES
      -------------------------------------------------- */

      {
        path: 'purchase-enquiries',
        component: PurchaseEnquiries,
        canActivate: [roleGuard('PURCHASE_ADMIN')]
      },


      /* -------------------------------------------------
         WORK ENQUIRIES
      -------------------------------------------------- */

      {
        path: 'work-enquiries',
        component: WorkEnquiries,
        canActivate: [roleGuard('PURCHASE_ADMIN')]
      },


      /* -------------------------------------------------
         SUPPLIERS
      -------------------------------------------------- */

      {
        path: 'suppliers',
        component: Suppliers,
        canActivate: [roleGuard('PURCHASE_ADMIN')]
      },

      {
        path: 'vendor-onboarding',
        component: VendorOnboardingComponent,
        canActivate: [roleGuard('PURCHASE_ADMIN')]
      },

      {
        path: 'vendor-profile',
        component: VendorProfileComponent,
        canActivate: [roleGuard('SUPPLIER')]
      },


      /* -------------------------------------------------
         SUPPLIER RESPONSE
      -------------------------------------------------- */

      {
        path: 'supplier-response',
        component: SupplierResponseComponent,
        canActivate: [roleGuard('SUPPLIER'), approvedVendorGuard]
      },


      /* -------------------------------------------------
         ADMIN SUPPLIER RESPONSES
      -------------------------------------------------- */

      {
        path: 'admin-supplier-responses',
        component: AdminSupplierResponses,
        canActivate: [roleGuard('PURCHASE_ADMIN')]
      },
      /* -------------------------------------------------
         ADMIN COMMITTEE MEETINGS (create + group PE/WE)
      -------------------------------------------------- */
      {
        path: 'admin-meetings',
        component: AdminMeetings,
        canActivate: [roleGuard('PURCHASE_ADMIN')]
      },
      /* -------------------------------------------------
         SUPPLIER WORK ENQUIRY RESPONSE
      -------------------------------------------------- */
      {
        path: 'supplier-work-response',
        component: SupplierWorkResponse,
        canActivate: [roleGuard('SUPPLIER'), approvedVendorGuard]
      },
      /* -------------------------------------------------
         CHAIRMAN WORK ENQUIRY COMPARATIVE
      -------------------------------------------------- */
      {
        path: 'chairman/work-comparative/:workEnquiryId',
        component: ChairmanWorkComparative,
        canActivate: [roleGuard('PURCHASE_COMMITTEE_CHAIRMAN')]
      },


      /* =================================================
         CHAIRMAN
      ================================================= */


      /* -------------------------------------------------
         COMMITTEE MEETINGS
      -------------------------------------------------- */

      {
        path: 'chairman/meetings',
        component: ChairmanMeetings,
        canActivate: [roleGuard('PURCHASE_COMMITTEE_CHAIRMAN')]
      },


      /* -------------------------------------------------
         COMMITTEE MEETING DETAILS

         IMPORTANT:
         Generic meetings route comes before
         meetings/:id
      -------------------------------------------------- */

      {
        path: 'chairman/meetings/:id',
        component: ChairmanMeetingDetails,
        canActivate: [roleGuard('PURCHASE_COMMITTEE_CHAIRMAN')]
      },


      /* -------------------------------------------------
         CHAIRMAN PURCHASE ENQUIRIES
      -------------------------------------------------- */

      {
        path: 'chairman/enquiries',
        component: ChairmanEnquiries,
        canActivate: [roleGuard('PURCHASE_COMMITTEE_CHAIRMAN')]
      },

      {
        path: 'chairman/work-enquiries',
        component: ChairmanWorkEnquiries,
        canActivate: [roleGuard('PURCHASE_COMMITTEE_CHAIRMAN')]
      },


      /* -------------------------------------------------
         CHAIRMAN SUPPLIER RESPONSE

         IMPORTANT:
         Supplier route comes before
         chairman/enquiries/:id
      -------------------------------------------------- */

      {
        path:
          'chairman/enquiries/:id/supplier/:supplierId',

        component: ChairmanSupplierResponse,
        canActivate: [roleGuard('PURCHASE_COMMITTEE_CHAIRMAN')]
      },


      /* -------------------------------------------------
         CHAIRMAN ENQUIRY DETAILS
      -------------------------------------------------- */

      {
        path:
          'chairman/enquiries/:id',

        component: ChairmanEnquiryDetails,
        canActivate: [roleGuard('PURCHASE_COMMITTEE_CHAIRMAN')]
      },


      /* =================================================
         CHAIRMAN COMPARATIVE
      ================================================= */


      /* -------------------------------------------------
         COMPARATIVE ENQUIRY SELECTION

         URL:

         /chairman/comparative

         This page displays purchase enquiries
         available for comparison.
      -------------------------------------------------- */

      {
        path:
          'chairman/comparative',

        component:
          ChairmanComparativeEnquiries,
        canActivate: [roleGuard('PURCHASE_COMMITTEE_CHAIRMAN')]
      },


      /* -------------------------------------------------
         ACTUAL COMPARATIVE DASHBOARD

         Example:

         /chairman/comparative/1

         1 = enquiryId
      -------------------------------------------------- */

      {
        path:
          'chairman/comparative/:enquiryId',

        component:
          ChairmanComparativeComponent,
        canActivate: [roleGuard('PURCHASE_COMMITTEE_CHAIRMAN')]
      }

    ]
  },


  /* =====================================================
     FALLBACK
  ====================================================== */

  {
    path: '**',
    redirectTo: 'login'
  }

];
