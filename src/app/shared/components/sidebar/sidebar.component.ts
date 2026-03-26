/**
 * Sidebar Component — matches PHP header.php sidebar
 */

import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { IonContent, MenuController } from '@ionic/angular/standalone';
import { MenuItem } from '../../models/menu-item.model';
import { NavService } from '../../../core/services/nav.service';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterModule, IonContent],
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.scss']
})
export class SidebarComponent {
  menuItems: MenuItem[];
  openMenus: { [key: string]: boolean } = {};

  constructor(
    private navService: NavService,
    private authService: AuthService,
    private router: Router,
    private menuCtrl: MenuController
  ) {
    this.menuItems = this.navService.getMenuItems();
  }

  isActive(item: MenuItem): boolean {
    const currentUrl = this.router.url.split('?')[0].split('#')[0];
    return item.url === currentUrl;
  }

  isChildActive(child: MenuItem): boolean {
    return this.router.url === child.url;
  }

  toggleMenu(title: string): void {
    // Close other dropdowns first (PHP behavior)
    Object.keys(this.openMenus).forEach(key => {
      if (key !== title) this.openMenus[key] = false;
    });
    this.openMenus[title] = !this.openMenus[title];
  }

  closeSidebar(): void {
    this.menuCtrl.close();
    // Delay resetting openMenus to ensure navigation click is processed
    setTimeout(() => {
      this.openMenus = {};
    }, 300);
  }

  logout(): void {
    this.closeSidebar();
    this.authService.logout();
  }
}
