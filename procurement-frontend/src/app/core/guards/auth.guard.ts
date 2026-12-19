import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../services/auth';

const normalizeRole = (role?: string | null): string => {
  const upper = String(role || '').trim().toUpperCase();
  if (upper === 'ADMIN') return 'PURCHASE_ADMIN';
  if (upper === 'CHAIRMAN') return 'PURCHASE_COMMITTEE_CHAIRMAN';
  return upper;
};

export const authGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);

  if (!auth.isLoggedIn() || !auth.getUser()) {
    auth.logout();
    return router.createUrlTree(['/login']);
  }

  return true;
};

export const passwordChangeGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);
  const user = auth.getUser();

  if (!auth.isLoggedIn() || !user) {
    auth.logout();
    return router.createUrlTree(['/login']);
  }

  if (user.mustChangePassword) {
    return router.createUrlTree(['/change-password']);
  }

  return true;
};

export const roleGuard = (...allowedRoles: string[]): CanActivateFn => {
  return () => {
    const auth = inject(Auth);
    const router = inject(Router);
    const user = auth.getUser();

    if (!user) {
      return router.createUrlTree(['/login']);
    }

    const role = normalizeRole(user.role);
    if (allowedRoles.includes(role)) {
      return true;
    }

    if (role === 'SUPPLIER') {
      return router.createUrlTree([
        user.approvalStatus === 'APPROVED' ? '/supplier-response' : '/vendor-profile'
      ]);
    }

    return router.createUrlTree(['/dashboard']);
  };
};

export const approvedVendorGuard: CanActivateFn = () => {
  const auth = inject(Auth);
  const router = inject(Router);
  const user = auth.getUser();

  if (!user) {
    return router.createUrlTree(['/login']);
  }

  if (user.mustChangePassword) {
    return router.createUrlTree(['/change-password']);
  }

  if (normalizeRole(user.role) === 'SUPPLIER' && user.approvalStatus !== 'APPROVED') {
    return router.createUrlTree(['/vendor-profile']);
  }

  return true;
};
