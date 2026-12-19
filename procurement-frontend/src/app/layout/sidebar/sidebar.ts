import { Component, HostBinding, HostListener, OnDestroy, OnInit, inject } from '@angular/core';

import {
  Router,
  RouterLink,
  RouterLinkActive
} from '@angular/router';

import { Auth } from '../../core/services/auth';
import { VendorOnboardingService, AdminAlertSummary } from '../../core/services/vendor-onboarding.service';


@Component({
  selector: 'app-sidebar',

  standalone: true,

  imports: [
    RouterLink,
    RouterLinkActive
  ],

  templateUrl: './sidebar.html',

  styleUrl: './sidebar.scss'
})
export class Sidebar implements OnInit, OnDestroy {

  mobileOpen = false;
  adminAlerts: AdminAlertSummary = { pendingReopenRequests: 0, pendingApprovals: 0 };
  private pollTimer: ReturnType<typeof setInterval> | null = null;

  /** Desktop-only icon rail. Remembered between visits. */
  collapsed = this.readCollapsed();

  @HostBinding('class.collapsed')
  get hostCollapsed(): boolean {
    return this.collapsed;
  }

  toggleCollapsed(): void {
    this.collapsed = !this.collapsed;

    try {
      localStorage.setItem('pdf-sidebar-collapsed', this.collapsed ? '1' : '0');
    } catch {
      /* storage unavailable: the preference simply is not remembered */
    }
  }

  private readCollapsed(): boolean {
    try {
      return localStorage.getItem('pdf-sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  }

  private readonly auth =
    inject(Auth);

  private readonly router =
    inject(Router);

  private readonly vendorService =
    inject(VendorOnboardingService);

  ngOnInit(): void {
    if (this.isAdmin) {
      this.refreshAdminAlerts();
      this.pollTimer = setInterval(() => this.refreshAdminAlerts(), 30000);
    }
  }

  ngOnDestroy(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  @HostListener('window:pdf-vendor-alerts-refresh')
  refreshAdminAlerts(): void {
    if (!this.isAdmin) return;
    this.vendorService.getAdminAlerts().subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.adminAlerts = res.data;
        }
      },
      error: () => { /* ignore polling failure */ }
    });
  }

  get onboardingAlertCount(): number {
    return (this.adminAlerts.pendingReopenRequests || 0) + (this.adminAlerts.pendingApprovals || 0);
  }


  @HostListener('window:pdf-toggle-sidebar')
  toggleMobile(): void {
    this.mobileOpen = !this.mobileOpen;
  }

  closeMobile(): void {
    this.mobileOpen = false;
  }

  @HostListener('document:keydown.escape')
  closeOnEscape(): void {
    this.mobileOpen = false;
  }

  get roleLabel(): string {
    if (this.isSupplier) { return 'Supplier'; }
    if (this.isChairman) { return 'Committee Chairman'; }
    if (this.isAdmin) { return 'Purchase Department'; }
    return 'Purchase Management';
  }

  // =====================================================
  // CURRENT USER
  // =====================================================

  get user() {
    return this.auth.getUser();
  }


  // =====================================================
  // CURRENT ROLE
  // =====================================================

  get currentRole(): string {

    return String(
      this.user?.role || ''
    )
      .trim()
      .toUpperCase();

  }


  // =====================================================
  // ROLE CHECKS
  // =====================================================

  get isSupplier(): boolean {

    return this.currentRole === 'SUPPLIER';

  }

  get isApprovedSupplier(): boolean {
    return this.isSupplier && this.user?.approvalStatus === 'APPROVED';
  }


  get isAdmin(): boolean {

    return (
      this.currentRole === 'PURCHASE_ADMIN' ||
      this.currentRole === 'ADMIN'
    );

  }


  get isChairman(): boolean {

    return (
      this.currentRole ===
        'PURCHASE_COMMITTEE_CHAIRMAN'
      ||
      this.currentRole ===
        'CHAIRMAN'
    );

  }


  // =====================================================
  // LOGOUT
  // =====================================================

  logout(): void {

    this.auth.logout();

    this.router.navigate([
      '/login'
    ]);

  }

}