/**
 * Supplier Service
 * Handles CRUD operations for suppliers.
 */

import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';
import { Supplier } from '../models/supplier.model';
import { SupabaseService } from './supabase.service';
import { DataSyncService } from './data-sync.service';

@Injectable({ providedIn: 'root' })
export class SupplierService {
  private readonly KEY = 'iceflow_suppliers';

  constructor(
    private storage: StorageService,
    private supabaseService: SupabaseService,
    private dataSync: DataSyncService
  ) { }

  getAll(): Supplier[] {
    return this.storage.getAll<Supplier>(this.KEY);
  }

  async loadFromSupabase(): Promise<Supplier[]> {
    const { data, error } = await this.supabaseService.supabase
      .from('suppliers')
      .select('*');
    if (data && !error) {
      this.storage.setAll(this.KEY, data);
      return data;
    }
    return this.getAll();
  }

  getById(id: number): Supplier | undefined {
    return this.storage.getById<Supplier>(this.KEY, id);
  }

  async save(supplier: Supplier): Promise<Supplier> {
    return await this.dataSync.saveOfflineFirst<Supplier>('suppliers', this.KEY, supplier);
  }

  async delete(id: number): Promise<{ success: boolean; error?: string }> {
    try {
      // 1. Fetch supplier details
      const supplier = this.getById(id);
      if (!supplier) return { success: false, error: 'Supplier not found' };

      const supplierName = supplier.supplier_name;
      const lowerName = supplierName.trim().toLowerCase();
      console.log(`[SupplierService] 🚀 Starting Aggressive Cascading Deletion for: ${supplierName}`);

      // 2. SUPABASE CLEANUP
      
      // A. Supplier Ledger Records
      await this.supabaseService.supabase.from('supplier_ledger').delete().eq('supplier_name', supplierName);
      
      // B. Purchases (Header + Items)
      const { data: purchases } = await this.supabaseService.supabase
        .from('purchase_main')
        .select('id')
        .eq('supplier_name', supplierName);
      
      if (purchases && purchases.length > 0) {
        const purchaseIds = purchases.map(p => p.id);
        await this.supabaseService.supabase.from('purchase_items').delete().in('purchase_id', purchaseIds);
        await this.supabaseService.supabase.from('purchase_main').delete().in('id', purchaseIds);
      }

      // C. Voucher Rows (Generic account match)
      await this.supabaseService.supabase.from('voucher_rows').delete().eq('account', supplierName);

      // D. Supplier Table
      const { error: suppErr } = await this.supabaseService.supabase
        .from('suppliers')
        .delete()
        .eq('id', id);
      
      if (suppErr) throw suppErr;

      // 3. LOCAL STORAGE CLEANUP
      
      // Remove Supplier
      this.storage.delete(this.KEY, id);

      // Remove Ledger Records
      const localLedger = this.storage.getAll<any>('iceflow_supplier_ledger');
      const filteredLedger = localLedger.filter(l => (l.supplier_name || '').trim().toLowerCase() !== lowerName);
      localStorage.setItem('iceflow_supplier_ledger', JSON.stringify(filteredLedger));

      // Remove Purchases
      const localPurchases = this.storage.getAll<any>('iceflow_purchase_main');
      const filteredPurchases = localPurchases.filter(p => (p.supplier_name || '').trim().toLowerCase() !== lowerName);
      localStorage.setItem('iceflow_purchase_main', JSON.stringify(filteredPurchases));

      console.log(`[SupplierService] ✅ Cascading deletion complete for: ${supplierName}`);
      return { success: true };
    } catch (err: any) {
      console.error('Supplier Delete Error:', err);
      return { success: false, error: err.message || 'An unexpected error occurred' };
    }
  }

}
