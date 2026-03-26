/**
 * Guest Guard
 * Prevents logged-in users from accessing the login/auth pages.
 */

import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const guestGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!authService.isLoggedIn()) {
    return true;
  }

  // If already logged in, redirect to dashboard
  router.navigate(['/dashboard']);
  return false;
};
