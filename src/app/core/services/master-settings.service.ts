import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';
import { SupabaseService } from './supabase.service';

export interface Partnership {
  id?: number;
  partner_name: string;
  share_percentage: number;
  phone?: string;
}

export interface Employee {
  id?: number;
  name: string;
  role?: string;
  salary?: number;
  phone?: string;
  address?: string;
  join_date?: string;
}

export interface ExpenseAccount {
  id?: number;
  account_name: string;
  description?: string;
  parent_id?: number; // 0 or undefined = Main Head
}

@Injectable({ providedIn: 'root' })
export class MasterSettingsService {
  constructor(
    private storage: StorageService,
    private supabase: SupabaseService
  ) {}

  // --- PARTNERSHIPS ---
  getPartnerships(): Partnership[] {
    return this.storage.getAll<Partnership>('iceflow_partnerships');
  }
  async savePartnership(data: Partnership) {
    const saved = this.storage.save('iceflow_partnerships', data);
    try {
      await this.supabase.supabase.from('partnerships').upsert({
        id: saved.id,
        partner_name: saved.partner_name,
        share_percentage: saved.share_percentage,
        phone: saved.phone || ''
      });
    } catch (e) { console.error('Partnership Sync Error', e); }
    return saved;
  }
  async deletePartnership(id: number) {
    this.storage.delete('iceflow_partnerships', id);
    try {
      await this.supabase.supabase.from('partnerships').delete().eq('id', id);
    } catch (e) { console.error('Partnership Delete Error', e); }
  }

  // --- EMPLOYEES ---
  getEmployees(): Employee[] {
    return this.storage.getAll<Employee>('iceflow_employees');
  }
  async saveEmployee(data: Employee) {
    const saved = this.storage.save('iceflow_employees', data);
    try {
      await this.supabase.supabase.from('employees').upsert({
        id: saved.id,
        name: saved.name,
        role: saved.role || '',
        salary: saved.salary || 0,
        phone: saved.phone || '',
        address: saved.address || '',
        join_date: saved.join_date || new Date().toISOString().split('T')[0]
      });
    } catch (e) { console.error('Employee Sync Error', e); }
    return saved;
  }
  async deleteEmployee(id: number) {
    this.storage.delete('iceflow_employees', id);
    try {
      await this.supabase.supabase.from('employees').delete().eq('id', id);
    } catch (e) { console.error('Employee Delete Error', e); }
  }

  // --- EXPENSE ACCOUNTS ---
  getExpenseAccounts(): ExpenseAccount[] {
    const accounts = this.storage.getAll<ExpenseAccount>('iceflow_expense_accounts');
    if (accounts.length === 0) {
      const defaults: ExpenseAccount[] = [
        { account_name: 'Raw Material (Ammonia/Salt)' },
        { account_name: 'Electricity/Utility' },
        { account_name: 'Plant Maintenance' },
        { account_name: 'Diesel/Fuel' },
        { account_name: 'General Supplies' }
      ];
      defaults.forEach(a => this.saveExpenseAccount(a));
      return this.storage.getAll<ExpenseAccount>('iceflow_expense_accounts');
    }
    return accounts;
  }
  async saveExpenseAccount(data: ExpenseAccount) {
    const saved = this.storage.save('iceflow_expense_accounts', data);
    try {
      await this.supabase.supabase.from('expense_accounts').upsert({
        id: saved.id,
        account_name: saved.account_name,
        description: saved.description || '',
        parent_id: saved.parent_id || 0
      });
    } catch (e) { console.error('Expense Sync Error', e); }
    return saved;
  }
  async deleteExpenseAccount(id: number) {
    this.storage.delete('iceflow_expense_accounts', id);
    try {
      await this.supabase.supabase.from('expense_accounts').delete().eq('id', id);
    } catch (e) { console.error('Expense Delete Error', e); }
  }

  // --- ROLES ---
  getRoles(): string[] {
    const roles = this.storage.getAll<any>('iceflow_roles');
    if (roles.length === 0) {
      // Seed default roles
      const defaults = ['Manager', 'Supervisor', 'Technician', 'Operator', 'Accountant', 'Driver', 'Worker'];
      defaults.forEach(r => this.saveRole(r));
      return defaults;
    }
    return roles.map(r => r.name);
  }

  saveRole(roleName: string) {
    const roles = this.storage.getAll<any>('iceflow_roles');
    if (!roles.find(r => r.name.toLowerCase() === roleName.toLowerCase())) {
      this.storage.save('iceflow_roles', { name: roleName });
    }
  }

  deleteRole(roleName: string) {
    const roles = this.storage.getAll<any>('iceflow_roles');
    const role = roles.find(r => r.name === roleName);
    if (role && role.id) {
      this.storage.delete('iceflow_roles', role.id);
    }
  }
}
