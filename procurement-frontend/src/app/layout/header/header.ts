import { Component, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Auth } from '../../core/services/auth';
import { VendorOnboardingService, AdminAlertSummary } from '../../core/services/vendor-onboarding.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [],
  templateUrl: './header.html',
  styleUrl: './header.scss'
})
export class Header implements OnInit, OnDestroy {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly vendorService = inject(VendorOnboardingService);
  private pollTimer: ReturnType<typeof setInterval> | null = null;

  profileOpen = false;
  notificationsOpen = false;
  alerts: AdminAlertSummary = { pendingReopenRequests: 0, pendingApprovals: 0, expiringDocuments: 0 };

  /** Signed-in user, read once when the layout is created (after login). */
  private readonly currentUser = this.auth.getUser();

  readonly userName: string =
    (this.currentUser?.fullName || this.currentUser?.username || 'User').trim();

  readonly userInitials: string = this.buildInitials(this.userName);

  readonly userRole: string = this.buildRoleLabel(this.currentUser?.role);

  get isAdmin(): boolean {
    const role = String(this.currentUser?.role || '').trim().toUpperCase();
    return role === 'PURCHASE_ADMIN' || role === 'ADMIN';
  }

  get totalAlerts(): number {
    return (
      (this.alerts.pendingReopenRequests || 0) +
      (this.alerts.pendingApprovals || 0) +
      (this.alerts.expiringDocuments || 0)
    );
  }

  ngOnInit(): void {
    if (this.isAdmin) {
      this.refreshAlerts();
      this.pollTimer = setInterval(() => this.refreshAlerts(), 30000);
    }
  }

  ngOnDestroy(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  @HostListener('window:pdf-vendor-alerts-refresh')
  refreshAlerts(): void {
    if (!this.isAdmin) return;
    this.vendorService.getAdminAlerts().subscribe({
      next: (res) => {
        if (res.success && res.data) {
          this.alerts = res.data;
        }
      },
      error: () => { /* ignore transient alert polling errors */ }
    });
  }

  toggleNotifications(): void {
    this.profileOpen = false;
    this.notificationsOpen = !this.notificationsOpen;
    if (this.notificationsOpen && this.isAdmin) {
      this.refreshAlerts();
    }
  }

  goToOnboardingFilter(filter: 'REOPEN_REQUESTED' | 'PENDING_APPROVAL' | 'APPROVED'): void {
    this.notificationsOpen = false;
    this.router.navigate(['/vendor-onboarding'], { queryParams: { filter } });
  }

  toggleSidebar(): void {
    window.dispatchEvent(new CustomEvent('pdf-toggle-sidebar'));
  }

  toggleProfileMenu(): void {
    this.notificationsOpen = false;
    this.profileOpen = !this.profileOpen;
  }

  logout(): void {
    this.profileOpen = false;
    this.notificationsOpen = false;
    this.auth.logout();
    this.router.navigate(['/login']);
  }

  @HostListener('document:click')
  closeProfileMenu(): void {
    this.profileOpen = false;
    this.notificationsOpen = false;
  }

  @HostListener('document:keydown.escape')
  closeProfileMenuOnEscape(): void {
    this.profileOpen = false;
    this.notificationsOpen = false;
  }

  private buildInitials(name: string): string {
    const parts = name.split(/\s+/).filter(Boolean);

    if (parts.length === 0) {
      return 'U';
    }

    if (parts.length === 1) {
      return parts[0].charAt(0).toUpperCase();
    }

    return (
      parts[0].charAt(0) + parts[parts.length - 1].charAt(0)
    ).toUpperCase();
  }

  private buildRoleLabel(role?: string): string {
    switch (String(role || '').trim().toUpperCase()) {
      case 'SUPPLIER':
        return 'Supplier';

      case 'PURCHASE_COMMITTEE_CHAIRMAN':
      case 'CHAIRMAN':
        return 'Committee Chairman';

      case 'PURCHASE_ADMIN':
      case 'ADMIN':
        return 'Purchase Department';

      default:
        return 'Purchase Management';
    }
  }
}
