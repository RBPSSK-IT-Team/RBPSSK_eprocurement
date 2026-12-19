import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { Auth } from '../../../core/services/auth';
import { AuthPortalShellComponent } from '../auth-portal-shell/auth-portal-shell';

@Component({
  selector: 'app-forgot-password',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthPortalShellComponent],
  templateUrl: './forgot-password.html',
  styleUrls: ['../login/login.scss', '../vendor-register/vendor-register.scss']
})
export class ForgotPasswordComponent {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);

  step: 'REQUEST' | 'RESET' = 'REQUEST';
  loading = false;
  errorMessage = '';
  infoMessage = '';
  devPreviewOtp = '';

  identifier = '';
  otp = '';
  newPassword = '';
  confirmPassword = '';
  showPassword = false;

  onRequestOtp(): void {
    this.errorMessage = '';
    this.infoMessage = '';
    this.devPreviewOtp = '';

    const cleanId = this.identifier.trim();
    if (!cleanId) {
      this.errorMessage = 'Please enter your email, username, or vendor code.';
      return;
    }

    this.loading = true;

    this.auth.forgotPassword(cleanId).subscribe({
      next: (res) => {
        this.loading = false;
        this.step = 'RESET';
        this.infoMessage = res.message || 'If an account matches, a reset OTP has been sent.';
        this.devPreviewOtp = res.data?.devPreviewOtp || '';
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err?.error?.message || 'Unable to process password reset request.';
      }
    });
  }

  onResetPassword(): void {
    this.errorMessage = '';

    if (!/^\d{6}$/.test(this.otp.trim())) {
      this.errorMessage = 'Please enter the 6-digit OTP sent to your email.';
      return;
    }

    if (this.newPassword.length < 8 || !/[A-Za-z]/.test(this.newPassword) || !/\d/.test(this.newPassword)) {
      this.errorMessage = 'New password must be at least 8 characters and include a letter and a number.';
      return;
    }

    if (this.newPassword !== this.confirmPassword) {
      this.errorMessage = 'New password and confirmation do not match.';
      return;
    }

    this.loading = true;

    this.auth.resetPassword(this.identifier.trim(), this.otp.trim(), this.newPassword).subscribe({
      next: () => {
        this.loading = false;
        this.router.navigate(['/login'], { queryParams: { reset: 'success' } });
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err?.error?.message || 'Failed to reset password.';
      }
    });
  }
}
