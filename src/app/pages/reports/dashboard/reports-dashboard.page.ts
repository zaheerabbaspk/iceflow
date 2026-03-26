import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { AuthService } from '../../../core/services/auth.service';
import { SystemService, CompanySettings } from '../../../core/services/system.service';

@Component({
  selector: 'app-reports-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, IonicModule],
  templateUrl: './reports-dashboard.page.html',
  styleUrls: ['./reports-dashboard.page.scss']
})
export class ReportsDashboardPage {
  company: CompanySettings;
  
  reportCategories = [
    {
      title: 'Financial Accounts',
      items: [
        { title: 'Account Ledger', desc: 'Party Statements & Ledgers', icon: 'book-outline', link: '/reports/ledger-report', queryParams: {}, color: '#0f172a' }
      ]
    },
    {
      title: 'Growth & Profit',
      items: [
        { title: 'Monthly Profit', desc: 'Monthly Performance Analysis', icon: 'trending-up-outline', link: '/reports/profit', queryParams: {}, color: '#10b981' },
        { title: 'Yearly Profit', desc: 'Annual Business Summary', icon: 'medal-outline', link: '/reports/profit', queryParams: {}, color: '#059669' }
      ]
    },
    {
      title: 'Daily Operations',
      items: [
        { title: 'Daily Cash', desc: 'Real-time Cash Flow', icon: 'wallet-outline', link: '/reports/daily', queryParams: { mode: 'cash' }, color: '#2563eb' },
        { title: 'Daily Sale', desc: 'Ice Block Unit Sales', icon: 'cart-outline', link: '/reports/daily', queryParams: { mode: 'sales' }, color: '#f59e0b' },
        { title: 'Daily Exp.', desc: 'Daily Expenditures', icon: 'remove-circle-outline', link: '/reports/daily', queryParams: { mode: 'exp' }, color: '#db2777' },
        { title: 'Daily Cust.', desc: 'Customer Visit Logs', icon: 'people-outline', link: '/reports/daily', queryParams: { mode: 'cust' }, color: '#7c3aed' }
      ]
    },
    {
      title: 'Maintenance & Others',
      items: [
        { title: 'Monthly Maint.', desc: 'Plant Repair Logs', icon: 'build-outline', link: '/reports/dashboard', queryParams: {}, color: '#d97706' },
        { title: 'Yearly Maint.', desc: 'Annual Overhauling', icon: 'settings-outline', link: '/reports/dashboard', queryParams: {}, color: '#dc2626' },
        { title: 'Total Expense', desc: 'Grand Overhead Costs', icon: 'cash-outline', link: '/reports/dashboard', queryParams: {}, color: '#c026d3' }
      ]
    }
  ];

  todayDate = new Date().toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });

  constructor(private authService: AuthService, private systemService: SystemService) {
    this.company = this.systemService.getSettings();
    if (!this.authService.hasPermission('net_profit')) {
      this.reportCategories = this.reportCategories.filter(c => c.title !== 'Growth & Profit');
    }
  }
}
