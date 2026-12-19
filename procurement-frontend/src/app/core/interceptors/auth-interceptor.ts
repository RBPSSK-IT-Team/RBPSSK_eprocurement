import {
  HttpInterceptorFn
} from '@angular/common/http';

import {
  inject
} from '@angular/core';

import {
  Router
} from '@angular/router';

import {
  catchError,
  throwError
} from 'rxjs';

import {
  Auth
} from '../services/auth';


export const authInterceptor: HttpInterceptorFn = (req, next) => {

  const auth = inject(Auth);
  const router = inject(Router);

  const token = auth.getToken();

  const requestToSend = token
    ? req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      })
    : req;

  return next(requestToSend).pipe(
    catchError((error) => {
      if (error.status === 401) {
        auth.logout();
        router.navigate(['/login']);
      } else if (
        error.status === 403 &&
        error?.error?.code === 'PASSWORD_CHANGE_REQUIRED'
      ) {
        auth.updateStoredUser({ mustChangePassword: true });
        router.navigate(['/change-password']);
      }

      return throwError(() => error);
    })
  );
};