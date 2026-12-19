import { environment } from '../../../environments/environment';

export const API_CONSTANTS = {
  BASE_URL: environment.apiBaseUrl,

  AUTH: {
    BASE: '/auth'
  },

  SUPPLIERS: {
    BASE: '/suppliers'
  },

  VENDORS: {
    BASE: '/vendors'
  },

  ENQUIRIES: {
    BASE: '/enquiries'
  },

  WORK_ENQUIRIES: {
    BASE: '/work-enquiries'
  },

  DASHBOARD: {
    BASE: '/dashboard',
    SUMMARY: '/dashboard/summary'
  }
} as const;
