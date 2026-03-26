/**
 * Nav Service — Menu items matching PHP header.php sidebar exactly
 */

import { Injectable } from '@angular/core';
import { MenuItem } from '../../shared/models/menu-item.model';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class NavService {
  menuItems: MenuItem[] = [
    { title: 'Dashboard', url: '/dashboard', icon: 'fa-solid fa-th-large' }, // Always visible
    {
      title: 'Cash / Bank',
      icon: 'fa-solid fa-university',
      permission: 'vouchers',
      children: [
        { title: 'Journal Voucher', url: '/vouchers/jv', icon: 'fa-solid fa-file-invoice' },
        { title: 'Cash Receipt', url: '/vouchers/entry/cr', icon: 'fa-solid fa-money-bill-wave' },
        { title: 'Cash Payment', url: '/vouchers/entry/cp', icon: 'fa-solid fa-money-bill-alt' },
        { title: 'Bank Receipt', url: '/vouchers/entry/br', icon: 'fa-solid fa-landmark' },
        { title: 'Bank Payment', url: '/vouchers/entry/bp', icon: 'fa-solid fa-university' },
        { title: 'Bank Ledger', url: '/vouchers/bank-ledger', icon: 'fa-solid fa-book' },
      ],
      hideChevron: true
    },
    {
      title: 'Purchase',
      icon: 'fa-solid fa-shopping-cart',
      permission: 'purchases',
      children: [
        { title: 'Purchase Entry', url: '/purchases/entry', icon: 'fa-solid fa-plus-circle' },
        { title: 'Return', url: '/purchases/return/entry', icon: 'fa-solid fa-undo' },
      ],
      hideChevron: true
    },
    {
      title: 'Sales',
      icon: 'fa-solid fa-file-invoice-dollar',
      permission: 'sales',
      children: [
        { title: 'Sales Entry', url: '/sales/entry', icon: 'fa-solid fa-cart-plus' },
        { title: 'Sales History', url: '/sales/list', icon: 'fa-solid fa-list-ul' },
        { title: 'Bulk Sales', url: '/sales/bulk', icon: 'fa-solid fa-layer-group' },
      ],
      hideChevron: true
    },
    { title: 'Settlements', url: '/settlements', icon: 'fa-solid fa-handshake', permission: 'settlements' },
    { title: 'Quota', url: '/quota', icon: 'fa-solid fa-percentage', permission: 'quota' },
    { title: 'Reports', url: '/reports', icon: 'fa-solid fa-chart-line', permission: 'reports' },
    { title: 'Settings', url: '/settings', icon: 'fa-solid fa-cog', permission: 'settings' },
    { title: 'Backup', url: '/backup', icon: 'fa-solid fa-database', permission: 'settings' }
  ];

  constructor(private authService: AuthService) {}

  getMenuItems(): MenuItem[] {
    const user = this.authService.getCurrentUser();
    // Owners see everything
    if (user?.role === 'owner') return this.menuItems;

    // Staff sees based on permissions
    if (user?.role === 'staff') {
      const perms = user.permissions || [];
      return this.menuItems.filter(item => {
        if (!item.permission) return true; // Items like Dashboard have no permission, everyone sees it
        return perms.includes(item.permission);
      });
    }

    // Customers might see nothing from main nav except dashboard
    return this.menuItems.filter(item => !item.permission); 
  }
}
