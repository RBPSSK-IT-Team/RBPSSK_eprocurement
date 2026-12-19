import { Component, OnDestroy, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

import { Auth } from '../../../core/services/auth';
import { VendorOnboardingService } from '../../../core/services/vendor-onboarding.service';
import { AuthPortalShellComponent } from '../auth-portal-shell/auth-portal-shell';

@Component({
  selector: 'app-vendor-register',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthPortalShellComponent],
  templateUrl: './vendor-register.html',
  styleUrls: ['../login/login.scss', './vendor-register.scss']
})
export class VendorRegisterComponent implements OnDestroy {
  private readonly vendorService = inject(VendorOnboardingService);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);

  step: 'REGISTER' | 'VERIFY_OTP' = 'REGISTER';
  loading = false;
  resending = false;
  errorMessage = '';
  infoMessage = '';
  devPreviewOtp = '';

  showPassword = false;
  showConfirmPassword = false;

  form = {
    vendorName: '',
    contactFirstName: '',
    contactLastName: '',
    mobile: '',
    email: '',
    password: '',
    confirmPassword: ''
  };

  otp = '';
  resendCooldown = 0;
  private cooldownTimer: ReturnType<typeof setInterval> | null = null;

  ngOnDestroy(): void {
    this.clearCooldownTimer();
  }

  private clearCooldownTimer(): void {
    if (this.cooldownTimer !== null) {
      clearInterval(this.cooldownTimer);
      this.cooldownTimer = null;
    }
  }

  private startCooldown(seconds: number): void {
    this.clearCooldownTimer();
    this.resendCooldown = Math.max(0, Number(seconds || 0));
    if (this.resendCooldown <= 0) return;

    this.cooldownTimer = setInterval(() => {
      if (this.resendCooldown <= 1) {
        this.resendCooldown = 0;
        this.clearCooldownTimer();
      } else {
        this.resendCooldown -= 1;
      }
    }, 1000);
  }

  onSubmitRegistration(): void {
    this.errorMessage = '';
    this.infoMessage = '';
    this.devPreviewOtp = '';

    const vendorName = this.form.vendorName.trim();
    const contactFirstName = this.form.contactFirstName.trim();
    const contactLastName = this.form.contactLastName.trim();
    const mobile = this.form.mobile.trim();
    const email = this.form.email.trim().toLowerCase();
    const password = this.form.password;
    const confirmPassword = this.form.confirmPassword;

    if (!vendorName || !contactFirstName || !mobile || !email || !password) {
      this.errorMessage = 'Please fill in all required registration fields.';
      return;
    }

    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      this.errorMessage = 'Password must be at least 8 characters and include a letter and a number.';
      return;
    }

    if (password !== confirmPassword) {
      this.errorMessage = 'Password and Confirm Password do not match.';
      return;
    }

    this.loading = true;

    this.vendorService.registerVendor({
      vendorName,
      contactFirstName,
      contactLastName: contactLastName || undefined,
      mobile,
      email,
      password
    }).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success && res.data) {
          this.form.email = res.data.email;
          this.step = 'VERIFY_OTP';
          this.otp = '';
          this.infoMessage = `A 6-digit verification OTP has been sent to ${res.data.email}.`;
          this.devPreviewOtp = res.data.devPreviewOtp || '';
          this.startCooldown(res.data.resendCooldownSeconds || 60);
        } else {
          this.errorMessage = res.message || 'Unable to send verification OTP.';
        }
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err?.error?.message || 'Unable to register vendor account.';
      }
    });
  }

  onVerifyOtp(): void {
    this.errorMessage = '';
    const cleanOtp = this.otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      this.errorMessage = 'Please enter the 6-digit verification code.';
      return;
    }

    this.loading = true;

    this.vendorService.verifyRegistrationOtp(this.form.email.trim().toLowerCase(), cleanOtp).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success && res.data?.token) {
          this.auth.setSession(res.data.token, res.data.user);
          this.router.navigate(['/vendor-profile']);
          return;
        }
        this.errorMessage = res.message || 'OTP verification failed.';
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err?.error?.message || 'OTP verification failed.';
      }
    });
  }

  onResendOtp(): void {
    if (this.resending || this.resendCooldown > 0) return;

    this.errorMessage = '';
    this.infoMessage = '';
    this.resending = true;

    this.vendorService.resendRegistrationOtp(this.form.email.trim().toLowerCase()).subscribe({
      next: (res) => {
        this.resending = false;
        if (res.success && res.data) {
          this.infoMessage = `A new verification OTP has been sent to ${res.data.email}.`;
          this.devPreviewOtp = res.data.devPreviewOtp || '';
          this.startCooldown(res.data.resendCooldownSeconds || 60);
        }
      },
      error: (err) => {
        this.resending = false;
        this.errorMessage = err?.error?.message || 'Unable to resend verification OTP.';
      }
    });
  }

  backToStepOne(): void {
    this.step = 'REGISTER';
    this.errorMessage = '';
    this.infoMessage = '';
    this.devPreviewOtp = '';
    this.clearCooldownTimer();
  }
}
