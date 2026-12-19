import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth } from '../../../core/services/auth';

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './change-password.html',
  styleUrl: './change-password.scss'
})
export class ChangePasswordComponent {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);

  currentPassword = '';
  newPassword = '';
  confirmPassword = '';

  showCurrent = false;
  showNew = false;
  showConfirm = false;

  loading = false;
  errorMessage = '';

  get user() {
    return this.auth.getUser();
  }

  onSubmit(): void {
    this.errorMessage = '';

    if (!this.currentPassword || !this.newPassword || !this.confirmPassword) {
      this.errorMessage = 'All password fields are required.';
      return;
    }

    if (this.newPassword.length < 8) {
      this.errorMessage = 'New password must be at least 8 characters long.';
      return;
    }

    if (!/[A-Za-z]/.test(this.newPassword) || !/\d/.test(this.newPassword)) {
      this.errorMessage = 'New password must contain at least one letter and one number.';
      return;
    }

    if (this.newPassword !== this.confirmPassword) {
      this.errorMessage = 'New password and confirmation do not match.';
      return;
    }

    if (this.newPassword === this.currentPassword) {
      this.errorMessage = 'New password must differ from your temporary/current password.';
      return;
    }

    this.loading = true;

    this.auth.changePassword(this.currentPassword, this.newPassword).subscribe({
      next: (res) => {
        this.loading = false;
        const user = res.data?.user || this.auth.getUser();
        const role = String(user?.role || '').toUpperCase();

        if (role === 'SUPPLIER') {
          this.router.navigate([
            user?.approvalStatus === 'APPROVED' ? '/supplier-response' : '/vendor-profile'
          ]);
          return;
        }

        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err?.error?.message || 'Unable to update password.';
      }
    });
  }

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
