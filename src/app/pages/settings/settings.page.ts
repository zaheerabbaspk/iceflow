import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, RouterModule, IonicModule],
  templateUrl: './settings.page.html',
  styleUrls: ['./settings.page.scss']
})
export class SettingsPage {

  settingsItems = [
    { title: 'Company Profile', icon: 'fa-solid fa-building', color: 'text-[#3498db]', bg: 'bg-[#f0f9ff]', link: '/settings/company-profile', isFa: true },
    { title: 'Partnership', icon: 'fa-solid fa-handshake', color: 'text-[#f1c40f]', bg: 'bg-[#fffbeb]', link: '/settings/partnership', isFa: true },
    { title: 'User Accounts', icon: 'fa-solid fa-user-shield', color: 'text-[#8e44ad]', bg: 'bg-[#f5f3ff]', link: '/settings/users', isFa: true },
    { title: 'Add Items / Stock', icon: 'fa-solid fa-box-open', color: 'text-[#2ecc71]', bg: 'bg-[#f0fdf4]', link: '/products/add', isFa: true },
    { title: 'Add Customer', icon: 'fa-solid fa-users', color: 'text-[#1abc9c]', bg: 'bg-[#f0fdfa]', link: '/customers/add', isFa: true },
    { title: 'Add Supplier', icon: 'fa-solid fa-truck', color: 'text-[#e67e22]', bg: 'bg-[#fff7ed]', link: '/suppliers/add', isFa: true },
    { title: 'Daily Rate Update', icon: 'fa-solid fa-chart-line', color: 'text-[#e74c3c]', bg: 'bg-[#fef2f2]', link: '/settings/rate-update', isFa: true },
    { title: 'Expenses Account', icon: 'fa-solid fa-wallet', color: 'text-[#f39c12]', bg: 'bg-[#fffbeb]', link: '/settings/expenses', isFa: true },
    { title: 'Add Employees', icon: 'fa-solid fa-id-card', color: 'text-[#9b59b6]', bg: 'bg-[#f5f3ff]', link: '/settings/employees', isFa: true },
    { title: 'Print Settings', icon: 'fa-solid fa-print', color: 'text-[#3498db]', bg: 'bg-[#f0f9ff]', link: '/settings/print-settings', isFa: true }
  ];

  doBackup() {
    Swal.fire({
      title: 'Generate Backup?',
      text: 'This will download a full database SQL dump.',
      icon: 'info',
      showCancelButton: true
    }).then(res => {
      if (res.isConfirmed) {
        Swal.fire('Notice', 'In this frontend-only simulation, database backups are not available since data is in localStorage.', 'info');
      }
    });
  }
}
