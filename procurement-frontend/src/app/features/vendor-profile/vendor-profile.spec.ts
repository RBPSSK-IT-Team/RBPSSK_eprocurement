import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { Auth } from '../../core/services/auth';
import {
  DOCUMENT_TYPE_OPTIONS,
  VendorDocument,
  VendorDocumentType,
  VendorOnboardingService,
  VendorProfile
} from '../../core/services/vendor-onboarding.service';
import { VendorProfileComponent } from './vendor-profile';

function createBaseProfile(overrides: Partial<VendorProfile> = {}): VendorProfile {
  return {
    profileId: 10,
    supplierId: 501,
    vendorCode: 'VND-0005',
    username: 'vnd_test',
    approvalStatus: 'DRAFT',
    approvalType: 'STANDARD',
    profileVersion: 1,
    supplierIsActive: true,
    mustChangePassword: false,

    vendorName: 'Initial Vendor Co',
    industryType: 'PRIVATE',
    yearOfEstablishment: 2015,

    commAddress: 'Plot 1',
    commAt: 'MIDC',
    commPost: 'Chinchwad',
    commTaluka: 'Haveli',
    commDistrict: 'Pune',
    commState: 'Maharashtra',
    commCountry: 'India',
    commPincode: '411019',

    worksSameAsComm: false,
    worksAddress: '',
    worksAt: '',
    worksPost: '',
    worksTaluka: '',
    worksDistrict: '',
    worksState: '',
    worksCountry: 'India',
    worksPincode: '',

    contactFirstName: '',
    contactMiddleName: '',
    contactLastName: '',
    dob: '',
    landline1: '',
    landline2: '',
    fax: '',
    mobile1: '',
    mobile2: '',
    website: '',
    email1: 'vendor@example.com',
    email2: '',

    gstRegistered: true,
    gstNumber: '',
    gstNotRegisteredReason: '',
    pan: '',
    weeklyOff: '',
    officeWorkingTime: '',

    bankName: '',
    bankBranch: '',
    bankAccountType: 'CURRENT',
    bankAccountNumber: '',
    bankIfscCode: '',
    bankBranchCode: '',
    bankSwiftCode: '',

    isMaterialSupplier: false,
    materialSupplierDetails: '',
    isServiceSupplier: false,
    serviceSupplierDetails: '',
    isManufacturer: false,
    manufacturerDetails: '',
    isAuthorizedDealer: false,
    authorizedDealerDetails: '',
    scopeOfSupply: '',
    scopeOfServices: '',

    authorizedSignatoryName: '',
    authorizedSignatoryDesignation: '',
    declarationAccepted: false,
    declarationAcceptedAt: null,

    officeUse: {
      visitDetails: null,
      visitDate: null,
      visitingOfficerName: null,
      visitingOfficerSignature: null,
      adminRemarks: null,
      approvalDate: null,
      officeDecision: null
    },

    submittedAt: null,
    approvedAt: null,
    rejectedAt: null,
    rejectionReason: null,
    reopenedAt: null,
    reopenReason: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    documents: [],
    history: [],
    ...overrides
  };
}

describe('VendorProfileComponent - Document Upload Form Preservation', () => {
  let component: VendorProfileComponent;
  let fixture: ComponentFixture<VendorProfileComponent>;
  let vendorServiceSpy: jasmine.SpyObj<VendorOnboardingService>;
  let authSpy: jasmine.SpyObj<Auth>;
  let baseProfile: VendorProfile;

  beforeEach(async () => {
    sessionStorage.clear();
    baseProfile = createBaseProfile();

    vendorServiceSpy = jasmine.createSpyObj<VendorOnboardingService>('VendorOnboardingService', [
      'getMyProfile',
      'saveDraft',
      'submitProfile',
      'uploadDocument',
      'deleteDocument',
      'downloadMyDocument'
    ]);
    authSpy = jasmine.createSpyObj<Auth>('Auth', ['updateStoredUser']);

    vendorServiceSpy.getMyProfile.and.returnValue(of({ success: true, data: baseProfile }));

    await TestBed.configureTestingModule({
      imports: [VendorProfileComponent],
      providers: [
        { provide: VendorOnboardingService, useValue: vendorServiceSpy },
        { provide: Auth, useValue: authSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(VendorProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  function fillComprehensiveUnsavedForm(): void {
    component.form.vendorName = 'Acme Precision Industrial Pvt Ltd';
    component.form.industryType = 'PUBLIC_LTD';
    component.form.yearOfEstablishment = 1998;
    component.form.commAddress = 'Sector 18, Spine Road, Industrial Estate';
    component.form.worksSameAsComm = true;
    component.onWorksSameToggle();
    component.form.contactFirstName = 'Ramesh';
    component.form.contactMiddleName = 'K';
    component.form.contactLastName = 'Kulkarni';
    component.form.dob = '1982-05-14';
    component.form.mobile1 = '9876543210';
    component.form.pan = 'ABCDE1234F';
    component.form.gstRegistered = false;
    component.form.gstNotRegisteredReason = 'Turnover below exemption limit';
    component.form.bankName = 'State Bank of India';
    component.form.bankAccountType = 'SAVINGS';
    component.form.bankAccountNumber = '123456789012';
    component.form.bankIfscCode = 'SBIN0001234';
    component.form.isMaterialSupplier = true;
    component.form.materialSupplierDetails = 'CNC machined fasteners';
    component.form.isAuthorizedDealer = true;
    component.form.authorizedDealerDetails = 'SKF Bearings Authorized Partner';
    component.form.scopeOfSupply = 'Industrial valves, bearings, and custom shafts';
    component.form.scopeOfServices = 'Annual calibration and preventive maintenance';
    component.form.authorizedSignatoryName = 'Ramesh Kulkarni';
    component.form.authorizedSignatoryDesignation = 'Managing Director';
    component.form.declarationAccepted = true;
  }

  function assertUnsavedFormIntact(): void {
    expect(component.form.vendorName).toBe('Acme Precision Industrial Pvt Ltd');
    expect(component.form.industryType).toBe('PUBLIC_LTD');
    expect(component.form.yearOfEstablishment).toBe(1998);
    expect(component.form.commAddress).toBe('Sector 18, Spine Road, Industrial Estate');
    expect(component.form.worksSameAsComm).toBeTrue();
    expect(component.form.worksAddress).toBe('Sector 18, Spine Road, Industrial Estate');
    expect(component.form.contactFirstName).toBe('Ramesh');
    expect(component.form.contactLastName).toBe('Kulkarni');
    expect(component.form.dob).toBe('1982-05-14');
    expect(component.form.mobile1).toBe('9876543210');
    expect(component.form.pan).toBe('ABCDE1234F');
    expect(component.form.gstRegistered).toBeFalse();
    expect(component.form.gstNotRegisteredReason).toBe('Turnover below exemption limit');
    expect(component.form.bankName).toBe('State Bank of India');
    expect(component.form.bankAccountType).toBe('SAVINGS');
    expect(component.form.bankAccountNumber).toBe('123456789012');
    expect(component.form.bankIfscCode).toBe('SBIN0001234');
    expect(component.form.isMaterialSupplier).toBeTrue();
    expect(component.form.materialSupplierDetails).toBe('CNC machined fasteners');
    expect(component.form.isAuthorizedDealer).toBeTrue();
    expect(component.form.authorizedDealerDetails).toBe('SKF Bearings Authorized Partner');
    expect(component.form.scopeOfSupply).toBe('Industrial valves, bearings, and custom shafts');
    expect(component.form.scopeOfServices).toBe('Annual calibration and preventive maintenance');
    expect(component.form.authorizedSignatoryName).toBe('Ramesh Kulkarni');
    expect(component.form.authorizedSignatoryDesignation).toBe('Managing Director');
    expect(component.form.declarationAccepted).toBeTrue();
  }

  function buildFileEvent(name: string, type = 'application/pdf', sizeBytes = 1024): Event {
    const file = new File([new Uint8Array(sizeBytes)], name, { type });
    const input = document.createElement('input');
    input.type = 'file';
    const dt = new DataTransfer();
    dt.items.add(file);
    Object.defineProperty(input, 'files', { value: dt.files });
    return { target: input } as unknown as Event;
  }

  it('preserves all form fields and updates only document state across all 8 document types', () => {
    fillComprehensiveUnsavedForm();
    fixture.detectChanges();

    const formElementBefore = fixture.nativeElement.querySelector('form');
    let nextDocId = 100;

    DOCUMENT_TYPE_OPTIONS.forEach((opt, idx) => {
      const uploadedDoc: VendorDocument = {
        documentId: nextDocId++,
        documentType: opt.type,
        originalFileName: `${opt.type.toLowerCase()}.pdf`,
        mimeType: 'application/pdf',
        fileSize: 2048 + idx * 100,
        uploadedAt: '2026-06-01T10:00:00.000Z'
      };
      vendorServiceSpy.uploadDocument.and.returnValue(of({ success: true, data: uploadedDoc }));

      component.onFileSelected(opt.type, buildFileEvent(uploadedDoc.originalFileName));
      fixture.detectChanges();

      assertUnsavedFormIntact();
      expect(component.getDocByType(opt.type)?.originalFileName).toBe(uploadedDoc.originalFileName);
      expect(component.docSuccessMessage).toContain(uploadedDoc.originalFileName);
      expect(fixture.nativeElement.querySelector('form')).toBe(formElementBefore);
    });

    expect(vendorServiceSpy.getMyProfile).toHaveBeenCalledTimes(1);
    expect(component.profile?.documents.length).toBe(DOCUMENT_TYPE_OPTIONS.length);

    const renderedText = (fixture.nativeElement as HTMLElement).textContent || '';
    expect(renderedText).toContain('pan_card.pdf');
    expect(renderedText).toContain('authorized_dealer_certificate.pdf');
  });

  it('supports Replace and Remove without resetting entered form fields or reloading profile', () => {
    fillComprehensiveUnsavedForm();

    const initialDoc: VendorDocument = {
      documentId: 201,
      documentType: 'PAN_CARD',
      originalFileName: 'pan-v1.jpg',
      mimeType: 'image/jpeg',
      fileSize: 4096,
      uploadedAt: '2026-06-01T10:00:00.000Z'
    };
    const replacedDoc: VendorDocument = {
      documentId: 202,
      documentType: 'PAN_CARD',
      originalFileName: 'pan-v2.png',
      mimeType: 'image/png',
      fileSize: 5120,
      uploadedAt: '2026-06-01T10:05:00.000Z'
    };

    vendorServiceSpy.uploadDocument.and.returnValue(of({ success: true, data: initialDoc }));
    component.onFileSelected('PAN_CARD', buildFileEvent('pan-v1.jpg', 'image/jpeg'));
    fixture.detectChanges();
    expect(component.getDocByType('PAN_CARD')?.documentId).toBe(201);

    // Modify another field mid-way
    component.form.pan = 'ZZZZZ9999Z';

    // Replace existing PAN_CARD
    vendorServiceSpy.uploadDocument.and.returnValue(of({ success: true, data: replacedDoc }));
    component.onFileSelected('PAN_CARD', buildFileEvent('pan-v2.png', 'image/png'));
    fixture.detectChanges();

    expect(component.form.pan).toBe('ZZZZZ9999Z');
    expect(component.form.vendorName).toBe('Acme Precision Industrial Pvt Ltd');
    expect(component.getDocByType('PAN_CARD')?.originalFileName).toBe('pan-v2.png');
    expect(component.profile?.documents.filter((d) => d.documentType === 'PAN_CARD').length).toBe(1);

    // Remove PAN_CARD
    vendorServiceSpy.deleteDocument.and.returnValue(
      of({ success: true, data: { documentId: 202, deleted: true } })
    );
    component.removeDocument(replacedDoc);
    fixture.detectChanges();

    expect(component.form.pan).toBe('ZZZZZ9999Z');
    expect(component.form.vendorName).toBe('Acme Precision Industrial Pvt Ltd');
    expect(component.getDocByType('PAN_CARD')).toBeUndefined();
    expect(component.docSuccessMessage).toContain('pan-v2.png');
    expect(vendorServiceSpy.getMyProfile).toHaveBeenCalledTimes(1);
  });

  it('retains all form values and existing documents when upload or delete fails', () => {
    fillComprehensiveUnsavedForm();
    const existingDoc: VendorDocument = {
      documentId: 301,
      documentType: 'PAN_CARD',
      originalFileName: 'existing-pan.pdf',
      mimeType: 'application/pdf',
      fileSize: 1024,
      uploadedAt: '2026-06-01T10:00:00.000Z'
    };
    component.profile = { ...baseProfile, documents: [existingDoc] };
    fixture.detectChanges();

    // Unsupported MIME error
    component.onFileSelected('GST_CERTIFICATE', buildFileEvent('malware.exe', 'application/x-msdownload'));
    expect(component.docErrorMessage).toContain('PDF, JPG, and PNG');
    assertUnsavedFormIntact();

    // Server upload error
    vendorServiceSpy.uploadDocument.and.returnValue(
      throwError(() => ({ error: { message: 'Storage disk unavailable' } }))
    );
    component.onFileSelected('PAN_CARD', buildFileEvent('new-pan.pdf', 'application/pdf'));
    fixture.detectChanges();

    expect(component.docErrorMessage).toBe('Storage disk unavailable');
    expect(component.uploadingType).toBeNull();
    expect(component.getDocByType('PAN_CARD')?.originalFileName).toBe('existing-pan.pdf');
    assertUnsavedFormIntact();

    // Delete error
    vendorServiceSpy.deleteDocument.and.returnValue(
      throwError(() => ({ error: { message: 'Delete forbidden' } }))
    );
    component.removeDocument(existingDoc);
    fixture.detectChanges();

    expect(component.docErrorMessage).toBe('Delete forbidden');
    expect(component.removingDocumentId).toBeNull();
    expect(component.getDocByType('PAN_CARD')?.originalFileName).toBe('existing-pan.pdf');
    assertUnsavedFormIntact();
  });

  it('restores window scroll position after document upload and remove', () => {
    fillComprehensiveUnsavedForm();
    const scrollSpy = spyOn(window, 'scrollTo');
    Object.defineProperty(window, 'scrollY', { value: 640, configurable: true });
    Object.defineProperty(window, 'scrollX', { value: 0, configurable: true });

    const uploadedDoc: VendorDocument = {
      documentId: 401,
      documentType: 'ADDRESS_PROOF',
      originalFileName: 'address.pdf',
      mimeType: 'application/pdf',
      fileSize: 2048,
      uploadedAt: '2026-06-01T10:00:00.000Z'
    };
    vendorServiceSpy.uploadDocument.and.returnValue(of({ success: true, data: uploadedDoc }));

    component.onFileSelected('ADDRESS_PROOF', buildFileEvent('address.pdf'));
    expect(scrollSpy).toHaveBeenCalledWith(0, 640);

    scrollSpy.calls.reset();
    vendorServiceSpy.deleteDocument.and.returnValue(
      of({ success: true, data: { documentId: 401, deleted: true } })
    );
    component.removeDocument(uploadedDoc);
    expect(scrollSpy).toHaveBeenCalledWith(0, 640);
  });

  it('persists unsaved form edits across component recreation and clears on saveDraft', async () => {
    const vendorInput = fixture.nativeElement.querySelector('input[name="vendorName"]') as HTMLInputElement;
    vendorInput.value = 'Unsaved Surviving Vendor Name';
    vendorInput.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    await new Promise((resolve) => setTimeout(resolve, 10));

    // Simulate accidental component destroy + recreate (e.g. route reload)
    fixture.destroy();
    const recreatedFixture = TestBed.createComponent(VendorProfileComponent);
    const recreatedComponent = recreatedFixture.componentInstance;
    recreatedFixture.detectChanges();
    await recreatedFixture.whenStable();
    recreatedFixture.detectChanges();

    expect(recreatedComponent.form.vendorName).toBe('Unsaved Surviving Vendor Name');

    // Saving draft clears the temporary sessionStorage entry
    const savedProfile = createBaseProfile({ vendorName: 'Unsaved Surviving Vendor Name' });
    vendorServiceSpy.saveDraft.and.returnValue(of({ success: true, data: savedProfile }));
    recreatedComponent.saveDraft();
    recreatedFixture.detectChanges();

    const remainingDraftKeys = Object.keys(sessionStorage).filter((k) => k.startsWith('vp_unsaved_501_'));
    expect(remainingDraftKeys.length).toBe(0);
    recreatedFixture.destroy();
  });
});
