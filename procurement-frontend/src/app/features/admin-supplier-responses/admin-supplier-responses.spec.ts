import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdminSupplierResponses } from './admin-supplier-responses';

describe('AdminSupplierResponses', () => {
  let component: AdminSupplierResponses;
  let fixture: ComponentFixture<AdminSupplierResponses>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminSupplierResponses]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AdminSupplierResponses);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
