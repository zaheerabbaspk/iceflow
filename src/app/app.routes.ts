import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.page').then(m => m.LoginPage),
    canActivate: [guestGuard]
  },
  {
    path: 'dashboard',
    loadComponent: () => import('./pages/dashboard/dashboard.page').then(m => m.DashboardPage),
    canActivate: [authGuard]
  },
  {
    path: 'customers/list',
    loadComponent: () => import('./pages/customers/list/customer-list.page').then(m => m.CustomerListPage),
    canActivate: [authGuard]
  },
  {
    path: 'customers/add',
    loadComponent: () => import('./pages/customers/add/customer-add.page').then(m => m.CustomerAddPage),
    canActivate: [authGuard]
  },
  {
    path: 'customers/edit/:id',
    loadComponent: () => import('./pages/customers/add/customer-add.page').then(m => m.CustomerAddPage),
    canActivate: [authGuard]
  },
  {
    path: 'suppliers/list',
    loadComponent: () => import('./pages/suppliers/list/supplier-list.page').then(m => m.SupplierListPage),
    canActivate: [authGuard]
  },
  {
    path: 'suppliers/add',
    loadComponent: () => import('./pages/suppliers/add/supplier-add.page').then(m => m.SupplierAddPage),
    canActivate: [authGuard]
  },
  {
    path: 'suppliers/edit/:id',
    loadComponent: () => import('./pages/suppliers/add/supplier-add.page').then(m => m.SupplierAddPage),
    canActivate: [authGuard]
  },
  {
    path: 'products/add',
    loadComponent: () => import('./pages/products/add/product-add.page').then(m => m.ProductAddPage),
    canActivate: [authGuard]
  },
  {
    path: 'vouchers/entry/:type',
    loadComponent: () => import('./pages/vouchers/entry/voucher-entry.page').then(m => m.VoucherEntryPage),
    canActivate: [authGuard]
  },
  {
    path: 'vouchers/list/:type',
    loadComponent: () => import('./pages/vouchers/list/voucher-list.page').then(m => m.VoucherListPage),
    canActivate: [authGuard]
  },
  {
    path: 'vouchers/bank-ledger',
    loadComponent: () => import('./pages/vouchers/bank-ledger/bank-ledger.page').then(m => m.BankLedgerPage),
    canActivate: [authGuard]
  },
  {
    path: 'vouchers/jv',
    loadComponent: () => import('./pages/vouchers/jv/jv-entry.page').then(m => m.JVEntryPage),
    canActivate: [authGuard]
  },
  {
    path: 'sales/entry',
    loadComponent: () => import('./pages/sales/entry/sales-entry.page').then(m => m.SalesEntryPage),
    canActivate: [authGuard]
  },
  {
    path: 'sales/list',
    loadComponent: () => import('./pages/sales/list/sales-list.page').then(m => m.SalesListPage),
    canActivate: [authGuard]
  },
  {
    path: 'sales/edit/:id',
    loadComponent: () => import('./pages/sales/entry/sales-entry.page').then(m => m.SalesEntryPage),
    canActivate: [authGuard]
  },
  {
    path: 'sales/bulk',
    loadComponent: () => import('./pages/sales/bulk/bulk-sales.page').then(m => m.BulkSalesPage),
    canActivate: [authGuard]
  },
  {
    path: 'purchases/entry',
    loadComponent: () => import('./pages/purchases/entry/purchase-entry.page').then(m => m.PurchaseEntryPage),
    canActivate: [authGuard]
  },
  {
    path: 'purchases/list',
    loadComponent: () => import('./pages/purchases/list/purchase-list.page').then(m => m.PurchaseListPage),
    canActivate: [authGuard]
  },
  {
    path: 'purchases/return/entry',
    loadComponent: () => import('./pages/purchases/return-entry/purchase-return-entry.page').then(m => m.PurchaseReturnEntryPage),
    canActivate: [authGuard]
  },
  {
    path: 'purchases/return/list',
    loadComponent: () => import('./pages/purchases/return-list/purchase-return-list.page').then(m => m.PurchaseReturnListPage),
    canActivate: [authGuard]
  },
  {
    path: 'settlements',
    loadComponent: () => import('./pages/settlements/settlement.page').then(m => m.SettlementPage),
    canActivate: [authGuard]
  },
  {
    path: 'quota',
    loadComponent: () => import('./pages/quota/quota.page').then(m => m.QuotaPage),
    canActivate: [authGuard]
  },
  {
    path: 'reports',
    children: [
      { path: '', loadComponent: () => import('./pages/reports/dashboard/reports-dashboard.page').then(m => m.ReportsDashboardPage) },
      { path: 'daily', loadComponent: () => import('./pages/reports/daily/daily-report.page').then(m => m.DailyReportPage) },
      { path: 'profit', loadComponent: () => import('./pages/reports/profit/profit-report.page').then(m => m.ProfitReportPage) },
      { path: 'analysis', loadComponent: () => import('./pages/reports/analysis/analysis-report.page').then(m => m.AnalysisReportPage) },
      { path: 'ledger-report', loadComponent: () => import('./pages/reports/accountledger/accountledger.page').then(m => m.LedgerReportPage) }
    ],
    canActivate: [authGuard]
  },
  {
    path: 'settings',
    loadComponent: () => import('./pages/settings/settings.page').then(m => m.SettingsPage),
    canActivate: [authGuard]
  },
  {
    path: 'settings/company-profile',
    loadComponent: () => import('./pages/settings/company-profile/company-profile.page').then(m => m.CompanyProfilePage),
    canActivate: [authGuard]
  },
  {
    path: 'settings/print-settings',
    loadComponent: () => import('./pages/settings/print-settings/print-settings.page').then(m => m.PrintSettingsPage),
    canActivate: [authGuard]
  },
  {
    path: 'settings/partnership',
    loadComponent: () => import('./pages/settings/partnership/partnership.page').then(m => m.PartnershipPage),
    canActivate: [authGuard]
  },
  {
    path: 'settings/users',
    loadComponent: () => import('./pages/settings/users/users.page').then(m => m.UsersPage),
    canActivate: [authGuard]
  },
  {
    path: 'settings/employees',
    loadComponent: () => import('./pages/settings/employees/employees.page').then(m => m.EmployeesPage),
    canActivate: [authGuard]
  },
  {
    path: 'settings/expenses',
    loadComponent: () => import('./pages/settings/expenses/expenses.page').then(m => m.ExpensesPage),
    canActivate: [authGuard]
  },
  {
    path: 'settings/account/expenses',
    loadComponent: () => import('./pages/settings/expenses/expenses.page').then(m => m.ExpensesPage),
    canActivate: [authGuard]
  },
  {
    path: 'settings/rate-update',
    loadComponent: () => import('./pages/settings/rate-update/rate-update.page').then(m => m.RateUpdatePage),
    canActivate: [authGuard]
  },
  {
    path: 'dailyrate',
    loadComponent: () => import('./pages/settings/rate-update/rate-update.page').then(m => m.RateUpdatePage),
    canActivate: [authGuard]
  },

  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full'
  },
  {
    path: '**',
    redirectTo: 'login'
  }
];

