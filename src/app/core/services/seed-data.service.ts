/**
 * Seed Data Service
 * Populates localStorage with realistic sample data on first load.
 * Checks iceflow_seeded flag to avoid re-seeding.
 */

import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class SeedDataService {

  private readonly SEEDED_KEY = 'iceflow_seeded';

  initialize(): void {
    if (localStorage.getItem(this.SEEDED_KEY) !== 'true') {
      this.seedAll();
      localStorage.setItem(this.SEEDED_KEY, 'true');
    } else {
      // Safety check for keys that might have been added later
      if (!localStorage.getItem('iceflow_quotas')) {
        this.seedQuotas();
      }
      this.ensureSubhanExists();
    }
  }

  private ensureSubhanExists(): void {
    const custKey = 'iceflow_customers';
    const quotaKey = 'iceflow_quotas';
    const ledgerKey = 'iceflow_customer_ledger';

    const customers = JSON.parse(localStorage.getItem(custKey) || '[]');
    if (!customers.some((c: any) => c.name.toLowerCase() === 'subhan')) {
      customers.push({ id: 101, name: 'subhan', owner_name: 'Subhan Ahmed', phone: '03011112233', zone: 'City Center', area: 'Main Gate', balance: 5000, opening_balance: 5000, username: 'subhan', password: '123' });
      this.set(custKey, customers);
    }

    const quotas = JSON.parse(localStorage.getItem(quotaKey) || '[]');
    if (!quotas.some((q: any) => q.customer_name.toLowerCase() === 'subhan')) {
      quotas.push({ id: 101, customer_name: 'subhan', start_date: '2026-01-01', end_date: '2026-12-31', dailyLimit: 10, dealRate: 150, security_amount: 5000, security_status: 'Active' });
      this.set(quotaKey, quotas);
    }

    const ledger = JSON.parse(localStorage.getItem(ledgerKey) || '[]');
    if (!ledger.some((r: any) => r.customer_name.toLowerCase() === 'subhan')) {
      ledger.push(
        { id: 201, customer_name: 'subhan', date: '2026-01-01', description: 'Opening Balance', bill_no: '', qty: 0, rate: 0, quota_rate: 0, market_rate: 0, debit: 5000, credit: 0, sale_id: null, status: 'unsettled' },
        { id: 202, customer_name: 'subhan', date: '2026-03-15', description: 'Sales Entry', bill_no: 'SL-5001', qty: 25, rate: 210, quota_rate: 150, market_rate: 250, debit: 5250, credit: 1500, sale_id: 101, status: 'unsettled' }
      );
      this.set(ledgerKey, ledger);
    }

    const salesMainKey = 'iceflow_sales_main';
    const salesMain = JSON.parse(localStorage.getItem(salesMainKey) || '[]');
    if (!salesMain.some((s: any) => s.customer_name.toLowerCase() === 'subhan')) {
      salesMain.push({ id: 101, customer_name: 'subhan', sale_date: '2026-03-15', sale_inv_no: 'SL-5001', ref_no: 'REF-S1', gross_total: 5000, total_discount: 0, is_perc_total: 0, cash_received: 1500, remarks: 'Sample Quota Sale', created_at: '2026-03-15T12:00:00' });
      this.set(salesMainKey, salesMain);
    }

    const salesItemsKey = 'iceflow_sales_items';
    const salesItems = JSON.parse(localStorage.getItem(salesItemsKey) || '[]');
    if (!salesItems.some((i: any) => i.invoice_id === 101)) {
      salesItems.push({ id: 1001, invoice_id: 101, item_name: 'Ice Block (Full)', description: 'Quota Applied', qty: 25, rate: 250, disc: 0, total: 5000 });
      this.set(salesItemsKey, salesItems);
    }
  }

  private seedAll(): void {
    this.seedUsers();
    this.seedZones();
    this.seedCustomers();
    this.seedSuppliers();
    this.seedProducts();
    this.seedEmployees();
    this.seedAccounts();
    this.seedCompanySettings();
    this.seedQuotas();
    this.seedSales();
    this.seedPurchases();
    this.seedVouchers();
    this.seedCustomerLedger();
  }

  private set(key: string, data: any): void {
    localStorage.setItem(key, JSON.stringify(data));
  }

  private seedUsers(): void {
    this.set('iceflow_users', [
      { id: 1, username: 'admin', password: 'admin123', full_name: 'Ali Raza', role: 'owner' },
      { id: 2, username: 'staff1', password: 'staff123', full_name: 'Ahmed Khan', role: 'staff' },
      { id: 3, username: 'customer1', password: 'cust123', full_name: 'Bilal Shop', role: 'customer' }
    ]);
  }

  private seedZones(): void {
    this.set('iceflow_zones', [
      { id: 1, zone_name: 'City Center' },
      { id: 2, zone_name: 'Industrial Area' },
      { id: 3, zone_name: 'Bypass Road' },
      { id: 4, zone_name: 'GT Road' },
      { id: 5, zone_name: 'Canal Road' }
    ]);
  }

  private seedCustomers(): void {
    this.set('iceflow_customers', [
      { id: 1, name: 'Bilal Ice House', owner_name: 'Bilal Ahmed', phone: '03001234567', zone: 'City Center', area: 'Main Bazaar', balance: 15000, opening_balance: 5000, username: 'customer1', password: 'cust123' },
      { id: 2, name: 'Rana Cold Store', owner_name: 'Rana Tariq', phone: '03009876543', zone: 'GT Road', area: 'Near Bus Stand', balance: 28000, opening_balance: 10000, username: '', password: '' },
      { id: 3, name: 'Shahid Mart', owner_name: 'Shahid Mehmood', phone: '03211234567', zone: 'Bypass Road', area: 'Block A', balance: 5200, opening_balance: 0, username: '', password: '' },
      { id: 4, name: 'Ali General Store', owner_name: 'Ali Hassan', phone: '03451234567', zone: 'Canal Road', area: 'Plot 15', balance: 42000, opening_balance: 15000, username: '', password: '' },
      { id: 5, name: 'Faiz Ice Corner', owner_name: 'Faiz Ur Rehman', phone: '03331234567', zone: 'Industrial Area', area: 'Factory Road', balance: 0, opening_balance: 0, username: '', password: '' },
      { id: 6, name: 'Kashif Traders', owner_name: 'Kashif Ali', phone: '03121234567', zone: 'City Center', area: 'Sabzi Mandi', balance: 18500, opening_balance: 0, username: '', password: '' },
      { id: 7, name: 'Waseem Brothers', owner_name: 'Waseem Akram', phone: '03001112233', zone: 'GT Road', area: 'Near Railway', balance: 8800, opening_balance: 3000, username: '', password: '' },
      { id: 8, name: 'Naveed Store', owner_name: 'Naveed Iqbal', phone: '03009998877', zone: 'Bypass Road', area: 'Block C', balance: 0, opening_balance: 0, username: '', password: '' },
      { id: 9, name: 'Tariq Ice Factory', owner_name: 'Tariq Aziz', phone: '03211112233', zone: 'Industrial Area', area: 'Plot 45', balance: 65000, opening_balance: 20000, username: '', password: '' },
      { id: 10, name: 'Hameed & Sons', owner_name: 'Abdul Hameed', phone: '03451112233', zone: 'Canal Road', area: 'Near Mosque', balance: 12000, opening_balance: 5000, username: '', password: '' },
      { id: 11, name: 'subhan', owner_name: 'Subhan Ahmed', phone: '03011112233', zone: 'City Center', area: 'Main Gate', balance: 5000, opening_balance: 5000, username: 'subhan', password: '123' }
    ]);
  }

  private seedSuppliers(): void {
    this.set('iceflow_suppliers', [
      { id: 1, supplier_name: 'Pakistan Chemicals Ltd', contact_person: 'Mr. Imran', mobile: '03001234567', expense_category: 'Raw Material', opening_balance: 50000, address: 'Lahore, Main Industrial Zone' },
      { id: 2, supplier_name: 'WAPDA Electricity', contact_person: 'Office', mobile: '0421234567', expense_category: 'Electricity', opening_balance: 0, address: 'Local WAPDA Office' },
      { id: 3, supplier_name: 'Ahmad Mechanical Works', contact_person: 'Ahmad Nawaz', mobile: '03009876543', expense_category: 'Maintenance', opening_balance: 8000, address: 'Pakpattan, Near Bypass' },
      { id: 4, supplier_name: 'Shell Fuel Station', contact_person: 'Station Manager', mobile: '03211234567', expense_category: 'Fuel', opening_balance: 0, address: 'GT Road Pakpattan' },
      { id: 5, supplier_name: 'Misc Supplies Co', contact_person: 'Faisal', mobile: '03451234567', expense_category: 'Others', opening_balance: 3000, address: 'City Center' }
    ]);
  }

  private seedProducts(): void {
    this.set('iceflow_products', [
      { id: 1, item_name: 'Ice Block (Full)', item_type: 'sale', item_price: 250, purchase_rate: 0 },
      { id: 2, item_name: 'Ice Block (Half)', item_type: 'sale', item_price: 130, purchase_rate: 0 },
      { id: 3, item_name: 'Crushed Ice (Bag)', item_type: 'sale', item_price: 80, purchase_rate: 0 },
      { id: 4, item_name: 'Ice Slab', item_type: 'sale', item_price: 500, purchase_rate: 0 },
      { id: 5, item_name: 'Ammonia Gas', item_type: 'purchase', item_price: 0, purchase_rate: 12000 },
      { id: 6, item_name: 'Salt (Industrial)', item_type: 'purchase', item_price: 0, purchase_rate: 800 },
      { id: 7, item_name: 'Diesel', item_type: 'purchase', item_price: 0, purchase_rate: 290 },
      { id: 8, item_name: 'Compressor Oil', item_type: 'purchase', item_price: 0, purchase_rate: 4500 }
    ]);
  }

  private seedEmployees(): void {
    this.set('iceflow_employees', [
      { id: 1, name: 'Ahmed Khan' },
      { id: 2, name: 'Usman Ali' },
      { id: 3, name: 'Farhan Saeed' }
    ]);
  }

  private seedAccounts(): void {
    this.set('iceflow_chart_of_accounts', [
      { id: 1, account_name: 'Cash Account', type: 'Asset' },
      { id: 2, account_name: 'Bank Account', type: 'Asset' },
      { id: 3, account_name: 'Sales Revenue', type: 'Revenue' },
      { id: 4, account_name: 'Purchase Expense', type: 'Expense' },
      { id: 5, account_name: 'Salary Expense', type: 'Expense' }
    ]);

    this.set('iceflow_income_accounts', [
      { id: 1, account_name: 'Ice Sales Income' },
      { id: 2, account_name: 'Other Income' },
      { id: 3, account_name: 'Commission Received' }
    ]);

    this.set('iceflow_expense_accounts', [
      { id: 1, account_name: 'Electricity Expense' },
      { id: 2, account_name: 'Fuel Expense' },
      { id: 3, account_name: 'Maintenance Expense' },
      { id: 4, account_name: 'Salary Expense' },
      { id: 5, account_name: 'Raw Material Expense' },
      { id: 6, account_name: 'Transport Expense' },
      { id: 7, account_name: 'Miscellaneous Expense' }
    ]);
  }

  private seedCompanySettings(): void {
    this.set('iceflow_company_settings', [
      { id: 1, name: 'Latif Ice Factory', owner_name: 'Muhammad Latif', phone: '03001234567', email: 'latif@icefactory.pk', address: 'Pakpattan, Punjab, Pakistan', ntn: '1234567-8', website: '', footer_note: 'Thank you for your business', currency: 'Rs.', logo: '', status: 'active' }
    ]);
  }

  private seedQuotas(): void {
    this.set('iceflow_quotas', [
      { id: 1, customer_name: 'Bilal Ice House', start_date: '2026-01-01', end_date: '2026-12-31', dailyLimit: 10, dealRate: 200, security_amount: 5000, security_status: 'Active' },
      { id: 2, customer_name: 'Tariq Ice Factory', start_date: '2026-03-01', end_date: '2026-06-30', dailyLimit: 20, dealRate: 180, security_amount: 10000, security_status: 'Active' },
      { id: 3, customer_name: 'Ali General Store', start_date: '2025-06-01', end_date: '2025-12-31', dailyLimit: 5, dealRate: 220, security_amount: 3000, security_status: 'Inactive' },
      { id: 4, customer_name: 'subhan', start_date: '2026-01-01', end_date: '2026-12-31', dailyLimit: 10, dealRate: 150, security_amount: 5000, security_status: 'Active' }
    ]);
  }

  private seedSales(): void {
    this.set('iceflow_sales_main', [
      { id: 1, customer_name: 'Bilal Ice House', sale_date: '2026-03-15', sale_inv_no: 'SL-4521', ref_no: 'REF-001', gross_total: 5000, total_discount: 0, is_perc_total: 0, cash_received: 2000, remarks: '', created_at: '2026-03-15T10:30:00' },
      { id: 2, customer_name: 'Rana Cold Store', sale_date: '2026-03-15', sale_inv_no: 'SL-4522', ref_no: '', gross_total: 7500, total_discount: 500, is_perc_total: 0, cash_received: 7000, remarks: 'Urgent delivery', created_at: '2026-03-15T14:00:00' },
      { id: 3, customer_name: 'Kashif Traders', sale_date: '2026-03-16', sale_inv_no: 'SL-4523', ref_no: '', gross_total: 3000, total_discount: 0, is_perc_total: 0, cash_received: 3000, remarks: '', created_at: '2026-03-16T09:00:00' },
      { id: 4, customer_name: 'Tariq Ice Factory', sale_date: '2026-03-16', sale_inv_no: 'SL-4524', ref_no: 'REF-002', gross_total: 15000, total_discount: 1000, is_perc_total: 0, cash_received: 5000, remarks: 'Monthly supply', created_at: '2026-03-16T11:30:00' },
      { id: 5, customer_name: 'Bilal Ice House', sale_date: '2026-03-17', sale_inv_no: 'SL-4525', ref_no: '', gross_total: 2500, total_discount: 0, is_perc_total: 0, cash_received: 2500, remarks: '', created_at: '2026-03-17T08:00:00' }
    ]);

    this.set('iceflow_sales_items', [
      { id: 1, invoice_id: 1, item_name: 'Ice Block (Full)', description: '', qty: 20, rate: 250, disc: 0, total: 5000 },
      { id: 2, invoice_id: 2, item_name: 'Ice Block (Full)', description: '', qty: 30, rate: 250, disc: 0, total: 7500 },
      { id: 3, invoice_id: 3, item_name: 'Crushed Ice (Bag)', description: '', qty: 25, rate: 80, disc: 0, total: 2000 },
      { id: 4, invoice_id: 3, item_name: 'Ice Block (Half)', description: '', qty: 8, rate: 130, disc: 40, total: 1000 },
      { id: 5, invoice_id: 4, item_name: 'Ice Block (Full)', description: 'Bulk order', qty: 50, rate: 250, disc: 0, total: 12500 },
      { id: 6, invoice_id: 4, item_name: 'Ice Slab', description: '', qty: 5, rate: 500, disc: 0, total: 2500 },
      { id: 7, invoice_id: 5, item_name: 'Ice Block (Full)', description: '', qty: 10, rate: 250, disc: 0, total: 2500 }
    ]);
  }

  private seedPurchases(): void {
    this.set('iceflow_purchase_master', [
      { id: 1, invoice_no: 'PUR-3201', supplier_name: 'Pakistan Chemicals Ltd', purchase_date: '2026-03-10', bill_no: 'BILL-445', total_amount: 60000, discount: 0, cash_paid: 30000, remarks: 'Monthly ammonia supply' },
      { id: 2, invoice_no: 'PUR-3202', supplier_name: 'Shell Fuel Station', purchase_date: '2026-03-14', bill_no: '', total_amount: 14500, discount: 0, cash_paid: 14500, remarks: '' },
      { id: 3, invoice_no: 'PUR-3203', supplier_name: 'Ahmad Mechanical Works', purchase_date: '2026-03-16', bill_no: 'INV-220', total_amount: 25000, discount: 2000, cash_paid: 10000, remarks: 'Compressor repair' }
    ]);

    this.set('iceflow_purchase_items', [
      { id: 1, purchase_id: 1, purchase_date: '2026-03-10', item_name: 'Ammonia Gas', item_type: 'purchase', qty: 5, rate: 12000, total_price: 60000 },
      { id: 2, purchase_id: 2, purchase_date: '2026-03-14', item_name: 'Diesel', item_type: 'purchase', qty: 50, rate: 290, total_price: 14500 },
      { id: 3, purchase_id: 3, purchase_date: '2026-03-16', item_name: 'Compressor Oil', item_type: 'purchase', qty: 2, rate: 4500, total_price: 9000 }
    ]);
  }

  private seedVouchers(): void {
    this.set('iceflow_cr_master', [
      { id: 1, voucher_number: 'CR-8001', voucher_date: '2026-03-15', total_amount: 5000, voucher_type: 'CR' },
      { id: 2, voucher_number: 'CR-8002', voucher_date: '2026-03-16', total_amount: 12000, voucher_type: 'CR' }
    ]);

    this.set('iceflow_cp_master', [
      { id: 1, voucher_number: 'CP-7001', voucher_date: '2026-03-15', total_amount: 8000, voucher_type: 'CP' },
      { id: 2, voucher_number: 'CP-7002', voucher_date: '2026-03-16', total_amount: 3500, voucher_type: 'CP' }
    ]);

    this.set('iceflow_br_master', [
      { id: 1, voucher_number: 'BR-9001', voucher_date: '2026-03-14', total_amount: 50000, voucher_type: 'BR' }
    ]);

    this.set('iceflow_bp_master', [
      { id: 1, voucher_number: 'BP-6001', voucher_date: '2026-03-14', total_amount: 30000, voucher_type: 'BP' }
    ]);
  }

  private seedCustomerLedger(): void {
    this.set('iceflow_customer_ledger', [
      { id: 1, customer_name: 'Bilal Ice House', date: '2026-01-01', description: 'Opening Balance', bill_no: '', qty: 0, rate: 0, debit: 5000, credit: 0, sale_id: null, status: 'unsettled' },
      { id: 2, customer_name: 'Bilal Ice House', date: '2026-03-15', description: 'Sales Entry', bill_no: 'SL-4521', qty: 20, rate: 250, debit: 5000, credit: 2000, sale_id: 1, status: 'unsettled' },
      { id: 3, customer_name: 'Rana Cold Store', date: '2026-01-01', description: 'Opening Balance', bill_no: '', qty: 0, rate: 0, debit: 10000, credit: 0, sale_id: null, status: 'unsettled' },
      { id: 4, customer_name: 'Rana Cold Store', date: '2026-03-15', description: 'Sales Entry', bill_no: 'SL-4522', qty: 30, rate: 250, debit: 7000, credit: 7000, sale_id: 2, status: 'settled' },
      { id: 5, customer_name: 'Kashif Traders', date: '2026-03-16', description: 'Sales Entry', bill_no: 'SL-4523', qty: 33, rate: 0, debit: 3000, credit: 3000, sale_id: 3, status: 'settled' },
      { id: 6, customer_name: 'Tariq Ice Factory', date: '2026-01-01', description: 'Opening Balance', bill_no: '', qty: 0, rate: 0, debit: 20000, credit: 0, sale_id: null, status: 'unsettled' },
      { id: 7, customer_name: 'Tariq Ice Factory', date: '2026-03-16', description: 'Sales Entry', bill_no: 'SL-4524', qty: 55, rate: 0, debit: 14000, credit: 5000, sale_id: 4, status: 'unsettled' },
      { id: 8, customer_name: 'Bilal Ice House', date: '2026-03-17', description: 'Sales Entry', bill_no: 'SL-4525', qty: 10, rate: 250, debit: 2500, credit: 2500, sale_id: 5, status: 'settled' },
      { id: 9, customer_name: 'Bilal Ice House', date: '2026-03-15', description: 'Cash Received', bill_no: 'CR-8001', qty: 0, rate: 0, debit: 0, credit: 5000, sale_id: null, status: 'settled' },
      { id: 10, customer_name: 'Ali General Store', date: '2026-01-01', description: 'Opening Balance', bill_no: '', qty: 0, rate: 0, debit: 15000, credit: 0, sale_id: null, status: 'unsettled' },
      { id: 11, customer_name: 'Waseem Brothers', date: '2026-01-01', description: 'Opening Balance', bill_no: '', qty: 0, rate: 0, debit: 3000, credit: 0, sale_id: null, status: 'unsettled' },
      { id: 12, customer_name: 'Hameed & Sons', date: '2026-01-01', description: 'Opening Balance', bill_no: '', qty: 0, rate: 0, debit: 5000, credit: 0, sale_id: null, status: 'unsettled' },
      { id: 13, customer_name: 'subhan', date: '2026-01-01', description: 'Opening Balance', bill_no: '', qty: 0, rate: 0, debit: 5000, credit: 0, sale_id: null, status: 'unsettled' },
      { id: 14, customer_name: 'subhan', date: '2026-03-15', description: 'Sales Entry', bill_no: 'SL-5001', qty: 25, rate: 250, debit: 5000, credit: 1500, sale_id: 101, status: 'unsettled' }
    ]);

    this.set('iceflow_supplier_ledger', [
      { id: 1, supplier_name: 'Pakistan Chemicals Ltd', date: '2026-03-10', description: 'Purchase Entry', debit: 60000, credit: 30000 },
      { id: 2, supplier_name: 'Shell Fuel Station', date: '2026-03-14', description: 'Purchase Entry', debit: 14500, credit: 14500 },
      { id: 3, supplier_name: 'Ahmad Mechanical Works', date: '2026-03-16', description: 'Purchase Entry', debit: 23000, credit: 10000 }
    ]);
  }

  /** Reset all seed data (for testing) */
  resetAllData(): void {
    const keys = Object.keys(localStorage).filter(k => k.startsWith('iceflow_'));
    keys.forEach(k => localStorage.removeItem(k));
  }
}
