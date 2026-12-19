 import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import {
  Auth,
  LoginRequest
} from '../../../core/services/auth';
import { AuthPortalShellComponent } from '../auth-portal-shell/auth-portal-shell';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterLink, AuthPortalShellComponent],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class Login implements OnInit {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  credentials: LoginRequest = {
    username: '',
    password: ''
  };

  showPassword = false;
  loading = false;
  errorMessage = '';
  infoMessage = '';

  ngOnInit(): void {
    if (this.route.snapshot.queryParamMap.get('reset') === 'success') {
      this.infoMessage = 'Your password has been reset. Please sign in with your new password.';
    }
  }

  onSubmit(): void {
    this.errorMessage = '';

    const username = this.credentials.username.trim();
    const password = this.credentials.password;

    if (!username || !password) {
      this.errorMessage =
        'Please enter username and password.';
      return;
    }

    this.loading = true;

    this.auth.login({
      username,
      password
    }).subscribe({
      next: (response) => {
        this.loading = false;

        if (response.success && response.data?.token) {

          const user = response.data.user;

          if (user?.mustChangePassword) {
            this.router.navigate(['/change-password']);
            return;
          }

          const role = user?.role;

          // Supplier
          if (role === 'SUPPLIER') {
            if (user?.approvalStatus === 'APPROVED') {
              this.router.navigate(['/supplier-response']);
            } else {
              this.router.navigate(['/vendor-profile']);
            }
            return;
          }

          // Purchase Committee Chairman
          if (role === 'PURCHASE_COMMITTEE_CHAIRMAN') {
            this.router.navigate(['/dashboard']);
            return;
          }

          // Purchase Admin
          if (role === 'PURCHASE_ADMIN') {
            this.router.navigate(['/dashboard']);
            return;
          }

          // Fallback
          this.router.navigate(['/dashboard']);
          return;
        }

        this.errorMessage =
          response.message ||
          'Login failed. Please check your credentials.';
      },

      error: (error) => {
        this.loading = false;

        console.error(
          'Login API error:',
          error
        );

        this.errorMessage =
          error?.error?.message ||
          'Unable to login. Please check your username and password.';
      }
    });
  }

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }
}