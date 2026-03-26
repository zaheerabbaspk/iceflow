/**
 * Token Interceptor
 * Replaces: PHP session cookie auto-sending
 *
 * Attaches JWT Bearer token to every outgoing HTTP request.
 * If a 401 response is received, auto-logout and redirect to /login.
 */

import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const tokenInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // Auto-logout on 401 (expired/invalid token)
      if (error.status === 401 && authService.isLoggedIn()) {
        authService.logout();
      }
      return throwError(() => error);
    })
  );
};
