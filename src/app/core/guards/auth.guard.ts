/**
 * Auth Guard
 * Replaces: header.php session check
 *
 * Legacy:
 *   if(!isset($_SESSION['user_id'])) { header("Location: index.php"); exit; }
 *
 * New:
 *   If no JWT token → redirect to /login
 */

import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.isLoggedIn()) {
    return true;
  }

  router.navigate(['/login']);
  return false;
};
