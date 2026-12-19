export interface PortalInfoCard {
  icon: string;
  title: string;
  description: string;
}

export interface PortalPhoto {
  src: string;
  alt: string;
  caption?: string;
}

export interface SupportChannel {
  icon: string;
  label: string;
  value: string;
}

/**
 * Portal configuration for organization branding, photos, and Vendor Support details.
 *
 * To add organization photos:
 * 1. Place image files inside: pdf-frontend-SIENNA-LINEN-RESPONSIVE/public/
 * 2. Add entries to `photos`:
 *    { src: '/plant-view.jpg', alt: 'Karkhana Campus', caption: 'Rajaramnagar Plant' }
 */
export const ORGANIZATION_PORTAL_CONFIG = {
  organizationName: 'Rajarambapu Patil Sahakari Sakhar Karkhana Ltd.',
  shortTitle: 'Rajarambapu Sugar',
  location: 'Rajaramnagar, Tal. Walwa, Dist. Sangli',
  fullAddress: 'Rajaramnagar, Post Sakharale, Tal. Walwa, Dist. Sangli - 415414, Maharashtra',
  portalTitle: 'Purchase & Vendor Portal',
  tagline: 'Official Supplier Registration, KYC & E-Procurement',
  logoSrc: '/rajarambapu-logo.jpg',

  aboutHeading: 'About the Organization',
  aboutText:
    'Integrated cooperative sugar & agro-industrial enterprise enabling transparent supplier onboarding, Purchase Enquiries, and Work Enquiries.',

  photos: [] as PortalPhoto[],

  infoCards: [
    {
      icon: 'bi-building-check',
      title: 'Organization',
      description: 'Sugar, Distillery & Co-generation Units, Rajaramnagar.'
    },
    {
      icon: 'bi-file-earmark-check',
      title: 'E-Procurement',
      description: 'Digital Purchase & Work Enquiries with sealed-bid quotations.'
    },
    {
      icon: 'bi-patch-check',
      title: 'Verified Vendors',
      description: 'Streamlined online KYC & Purchase Admin approval.'
    }
  ] as PortalInfoCard[],

  support: {
    heading: 'Vendor Support',
    subheading: 'Dedicated helpdesk for vendor onboarding, KYC, and portal access.',
    email: 'purchase@rajarambapusugar.com',
    phone: '',
    hours: 'Mon - Sat, 9:00 AM - 5:00 PM',
    channels: [
      {
        icon: 'bi-telephone',
        label: 'Helpdesk Phone',
        value: ''
      },
      {
        icon: 'bi-envelope',
        label: 'Vendor Support Email',
        value: 'purchase@rajarambapusugar.com'
      },
      {
        icon: 'bi-clock',
        label: 'Office Hours',
        value: 'Mon - Sat, 9:00 AM - 5:00 PM'
      }
    ] as SupportChannel[]
  }
};
