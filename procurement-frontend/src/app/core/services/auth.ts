
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

import { API_CONSTANTS } from '../constants/api.constants';

export interface LoginRequest {
  username: string;
  password: string;
}

export interface AuthUser {
  userId: number;
  username: string;
  role: string;
  supplierId: number | null;
  fullName: string;
  email: string;
  mobile?: string | null;
  emailVerified?: boolean;
  mustChangePassword?: boolean;
  approvalStatus?: string | null;
  approvalType?: string | null;
  registrationSource?: string | null;
  registrationCode?: string | null;
  vendorCode?: string | null;
}

export interface ForgotPasswordResponse {
  success: boolean;
  message: string;
  data?: {
    message: string;
    expiresInMinutes?: number;
    devPreviewOtp?: string;
  };
}

export interface LoginResponse {
  success: boolean;
  message: string;
  data?: {
    token: string;
    user: AuthUser;
  };
}

@Injectable({
  providedIn: 'root'
})
export class Auth {
  private readonly http = inject(HttpClient);

  private readonly TOKEN_KEY = 'pdf_project_token';
  private readonly USER_KEY = 'pdf_project_user';

  login(credentials: LoginRequest): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(
        `${API_CONSTANTS.BASE_URL}${API_CONSTANTS.AUTH.BASE}/login`,
        credentials
      )
      .pipe(
        tap((response) => {
          if (response.success && response.data?.token) {
            this.setSession(response.data.token, response.data.user);
          }
        })
      );
  }

  changePassword(currentPassword: string, newPassword: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(
        `${API_CONSTANTS.BASE_URL}${API_CONSTANTS.AUTH.BASE}/change-password`,
        { currentPassword, newPassword }
      )
      .pipe(
        tap((response) => {
          if (response.success && response.data?.token) {
            this.setSession(response.data.token, response.data.user);
          }
        })
      );
  }

  forgotPassword(identifier: string, captchaToken?: string): Observable<ForgotPasswordResponse> {
    return this.http.post<ForgotPasswordResponse>(
      `${API_CONSTANTS.BASE_URL}${API_CONSTANTS.AUTH.BASE}/forgot-password`,
      { identifier, ...(captchaToken ? { captchaToken } : {}) }
    );
  }

  resetPassword(identifier: string, otp: string, newPassword: string): Observable<{ success: boolean; message: string }> {
    return this.http.post<{ success: boolean; message: string }>(
      `${API_CONSTANTS.BASE_URL}${API_CONSTANTS.AUTH.BASE}/reset-password`,
      { identifier, otp, newPassword }
    );
  }

  refreshMe(): Observable<{ success: boolean; data: AuthUser }> {
    return this.http
      .get<{ success: boolean; data: AuthUser }>(
        `${API_CONSTANTS.BASE_URL}${API_CONSTANTS.AUTH.BASE}/me`
      )
      .pipe(
        tap((response) => {
          if (response.success && response.data) {
            localStorage.setItem(this.USER_KEY, JSON.stringify(response.data));
          }
        })
      );
  }

  setSession(token: string, user?: AuthUser): void {
    localStorage.setItem(this.TOKEN_KEY, token);
    if (user) {
      localStorage.setItem(this.USER_KEY, JSON.stringify(user));
    }
  }

  updateStoredUser(partial: Partial<AuthUser>): void {
    const current = this.getUser();
    if (current) {
      localStorage.setItem(this.USER_KEY, JSON.stringify({ ...current, ...partial }));
    }
  }

  getToken(): string | null {
    return localStorage.getItem(this.TOKEN_KEY);
  }

  getUser(): AuthUser | null {
    const user = localStorage.getItem(this.USER_KEY);

    if (!user) {
      return null;
    }

    try {
      return JSON.parse(user) as AuthUser;
    } catch {
      return null;
    }
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  logout(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
  }
}
