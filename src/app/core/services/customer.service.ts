/**
 * Customer Service
 * Handles CRUD operations for customers. 
 * Includes logic for unique name check and opening balance ledger entry.
 */

import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';
import { LedgerService } from './ledger.service';
import { Customer } from '../models/customer.model';
import { SupabaseService } from './supabase.service';
import { DataSyncService } from './data-sync.service';

@Injectable({ providedIn: 'root' })
export class CustomerService {
  private readonly KEY = 'iceflow_customers';

  constructor(
    private storage: StorageService,
    private ledgerService: LedgerService,
    private supabaseService: SupabaseService,
    private dataSync: DataSyncService
  ) { }

  getAll(): Customer[] {
    return this.storage.getAll<Customer>(this.KEY);
  }

  async loadFromSupabase(): Promise<Customer[]> {
    const { data, error } = await this.supabaseService.supabase
      .from('customers')
      .select('*');
    if (data && !error) {
      this.storage.setAll(this.KEY, data);
      return data;
    }
    return this.getAll();
  }

  getById(id: number): Customer | undefined {
    return this.storage.getById<Customer>(this.KEY, id);
  }

  getByName(name: string): Customer | undefined {
    return this.getAll().find(c => c.name.toLowerCase() === name.toLowerCase());
  }

  async save(customer: Customer): Promise<{ success: boolean; customer?: Customer; error?: string }> {
    // Unique name check (exclude self if editing)
    const existing = this.getByName(customer.name);
    if (existing && existing.id !== customer.id) {
      return { success: false, error: 'Customer name already exists' };
    }

    const isNew = !customer.id;
    const saved = this.storage.save<Customer>(this.KEY, customer);

    // Create opening balance ledger entry for new customers
    if (isNew && saved.opening_balance && saved.opening_balance > 0) {
      await this.ledgerService.addCustomerEntry({
        customer_name: saved.name,
        date: new Date().toISOString().split('T')[0],
        description: 'Opening Balance',
        debit: saved.opening_balance,
        credit: 0,
        qty: 0,
        rate: 0
      });
    }

    // --- SYNC TO SUPABASE ---
    try {
      // Pick only relevant columns
      const dbCustomer = {
        id: saved.id,
        name: saved.name,
        owner_name: saved.owner_name,
        phone: saved.phone,
        zone: saved.zone,
        area: saved.area,
        balance: saved.balance,
        opening_balance: saved.opening_balance,
        username: saved.username,
        password: saved.password
      };

      const { error } = await this.supabaseService.supabase
        .from('customers')
        .upsert(dbCustomer);
      
      if (error) console.error('Supabase Sync Error (Customers):', error);
    } catch (err) {
      console.error('Network Error (Customers):', err);
    }
    
    return { success: true, customer: saved };
  }

  async delete(id: number): Promise<{ success: boolean; error?: string }> {
    try {
      // 1. Fetch customer details
      const customer = this.getById(id);
      if (!customer) return { success: false, error: 'Customer not found' };

      const customerName = customer.name;
      const lowerName = customerName.trim().toLowerCase();
      console.log(`[CustomerService] 🚀 Starting Aggressive Cascading Deletion for: ${customerName}`);

      // 2. SUPABASE CLEANUP (Top-level API Delete)
      
      // A. Quotas
      await this.supabaseService.supabase.from('quotas').delete().eq('customer_name', customerName);
      
      // B. Ledger Records
      await this.supabaseService.supabase.from('ledger_records').delete().eq('customer_name', customerName);
      
      // C. Sales (Header + Items)
      const { data: sales } = await this.supabaseService.supabase
        .from('sales_main')
        .select('id')
        .eq('customer_name', customerName);
      
      if (sales && sales.length > 0) {
        const saleIds = sales.map(s => s.id);
        await this.supabaseService.supabase.from('sales_items').delete().in('sale_id', saleIds);
        await this.supabaseService.supabase.from('sales_main').delete().in('id', saleIds);
      }

      // D. Voucher Rows (Generic account match)
      await this.supabaseService.supabase.from('voucher_rows').delete().eq('account', customerName);

      // E. Customer Table
      const { error: custErr } = await this.supabaseService.supabase
        .from('customers')
        .delete()
        .eq('id', id);
      
      if (custErr) throw custErr;

      // 3. LOCAL STORAGE CLEANUP
      
      // Remove Customer
      this.storage.delete(this.KEY, id);

      // Remove Ledger Records
      const localLedger = this.storage.getAll<any>('iceflow_customer_ledger');
      const filteredLedger = localLedger.filter(l => (l.customer_name || '').trim().toLowerCase() !== lowerName);
      localStorage.setItem('iceflow_customer_ledger', JSON.stringify(filteredLedger));

      // Remove Sales
      const localSales = this.storage.getAll<any>('iceflow_sales_main');
      const filteredSales = localSales.filter(s => (s.customer_name || '').trim().toLowerCase() !== lowerName);
      localStorage.setItem('iceflow_sales_main', JSON.stringify(filteredSales));

      // Remove Quotas
      const localQuotas = this.storage.getAll<any>('iceflow_quotas');
      const filteredQuotas = localQuotas.filter(q => (q.customer_name || '').trim().toLowerCase() !== lowerName);
      localStorage.setItem('iceflow_quotas', JSON.stringify(filteredQuotas));

      console.log(`[CustomerService] ✅ Cascading deletion complete for: ${customerName}`);
      return { success: true };
    } catch (err: any) {
      console.error('Customer Delete Error:', err);
      return { success: false, error: err.message || 'An unexpected error occurred' };
    }
  }

}
