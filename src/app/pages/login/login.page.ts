/**
 * Login Page — localStorage-only auth
 * Replaces: index.php
 */

import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { AuthService } from '../../core/services/auth.service';
import { SystemService, CompanySettings } from '../../core/services/system.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss']
})
export class LoginPage {
  username = '';
  password = '';
  errorMessage = '';
  isLoading = false;
  showPassword = false;
  company: CompanySettings;

  constructor(
    private authService: AuthService,
    private systemService: SystemService,
    private router: Router
  ) {
    this.company = this.systemService.getSettings();
    if (this.authService.isLoggedIn()) {
      this.router.navigate(['/dashboard']);
    }
  }

  async onLogin(): Promise<void> {
    if (!this.username || !this.password) {
      this.errorMessage = 'Please enter username and password';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    try {
      const result = await this.authService.login(this.username, this.password);
      this.isLoading = false;

      if (result.success) {
        this.router.navigate(['/dashboard']);
      } else {
        this.errorMessage = result.error || 'Login failed';
      }
    } catch (e) {
      this.isLoading = false;
      this.errorMessage = 'An error occurred during login. Please try again.';
      console.error('Login Error', e);
    }
  }
}
