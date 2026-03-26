import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';
import { LedgerRecord, SupplierLedgerRecord } from '../models/settlement.model';
import { Customer } from '../models/customer.model';
import { Supplier } from '../models/supplier.model';
import { SupabaseService } from './supabase.service';
import { DataSyncService } from './data-sync.service';

@Injectable({ providedIn: 'root' })
export class LedgerService {
  private readonly CUSTOMER_LEDGER_KEY = 'iceflow_customer_ledger';
  private readonly SUPPLIER_LEDGER_KEY = 'iceflow_supplier_ledger';

  constructor(
    private storage: StorageService,
    private supabaseService: SupabaseService,
    private dataSyncService: DataSyncService
  ) { }

  async loadRecordsFromSupabase(customerName: string): Promise<LedgerRecord[]> {
    const { data, error } = await this.supabaseService.supabase
      .from('ledger_records')
      .select('*')
      .eq('customer_name', customerName)
      .order('date', { ascending: true });
    
    if (data && !error) {
      // Sync local storage for this customer
      const allLocal = this.storage.getAll<LedgerRecord>(this.CUSTOMER_LEDGER_KEY);
      const otherCustomers = allLocal.filter(r => r.customer_name !== customerName);
      const updated = [...otherCustomers, ...data];
      localStorage.setItem(this.CUSTOMER_LEDGER_KEY, JSON.stringify(updated));
      return data;
    }
    return this.getCustomerLedger(customerName);
  }

  getCustomerLedger(customerName: string): LedgerRecord[] {
    const all = this.storage.getAll<LedgerRecord>(this.CUSTOMER_LEDGER_KEY);
    const searchName = (customerName || '').trim().toLowerCase();

    return all.filter(r => (r.customer_name || '').trim().toLowerCase() === searchName).sort((a, b) => {
      // Sort by date, then id
      return new Date(a.date).getTime() - new Date(b.date).getTime() || (a.id - b.id);
    });
  }

  async addCustomerEntry(entry: Omit<LedgerRecord, 'id'>): Promise<LedgerRecord> {
    // Create skeleton with timestamp ID for local logic
    const baseEntry = { ...entry, id: new Date().getTime() } as LedgerRecord;
    
    // Pass to global DataSync queue engine to handle offline-first queueing & Supabase commits
    const newEntry = await this.dataSyncService.saveOfflineFirst<LedgerRecord>('ledger_records', this.CUSTOMER_LEDGER_KEY, baseEntry);

    const customers = await this.supabaseService.supabase.from('customers').select('*').then(res => res.data || []);
    const searchName = (entry.customer_name || '').trim().toLowerCase();
    const customer = customers.find((c: any) => (c.name || '').trim().toLowerCase() === searchName);

    if (customer) {
      if (!customer.balance) customer.balance = 0;
      customer.balance += (entry.debit || 0) - (entry.credit || 0);
      const savedCustomer = this.storage.save<Customer>('iceflow_customers', customer);

      // Sync Customer Balance to Supabase (Best-effort; doesn't block sync if offline)
      const { error } = await this.supabaseService.supabase.from('customers').upsert(savedCustomer);
      if (error) console.error('Supabase Sync Error (Customer Balance):', error);
    }

    return newEntry;
  }

  async updateCustomerEntry(entry: LedgerRecord): Promise<void> {
    await this.dataSyncService.saveOfflineFirst<LedgerRecord>('ledger_records', this.CUSTOMER_LEDGER_KEY, entry);
    // Recalculate customer balance from ALL records (syncs customer table via Supabase explicitly)
    await this.recalculateCustomerBalance(entry.customer_name);
  }

  async deleteCustomerEntry(id: number, customerName: string): Promise<void> {
    const records = this.storage.getAll<LedgerRecord>(this.CUSTOMER_LEDGER_KEY);
    const target = records.find(r => r.id === id);

    if (target && (target as any).localId) {
       await this.dataSyncService.deleteOfflineFirst('ledger_records', this.CUSTOMER_LEDGER_KEY, (target as any).localId);
    } else {
       // Legacy fallback
       this.storage.delete<LedgerRecord>(this.CUSTOMER_LEDGER_KEY, id);
       await this.supabaseService.supabase.from('ledger_records').delete().eq('id', id);
    }
    await this.recalculateCustomerBalance(customerName);
  }

  async deleteCustomerEntryBySaleId(saleId: number): Promise<void> {
    const records = this.storage.getAll<LedgerRecord>(this.CUSTOMER_LEDGER_KEY);
    const toDelete = records.filter(r => r.sale_id === saleId);
    
    let customerName = '';
    for (const record of toDelete) {
      customerName = record.customer_name;
      if ((record as any).localId) {
        await this.dataSyncService.deleteOfflineFirst('ledger_records', this.CUSTOMER_LEDGER_KEY, (record as any).localId);
      } else {
        this.storage.delete<LedgerRecord>(this.CUSTOMER_LEDGER_KEY, record.id);
        await this.supabaseService.supabase.from('ledger_records').delete().eq('id', record.id);
      }
    }

    if (customerName) {
      await this.recalculateCustomerBalance(customerName);
    }
  }

  async deleteCustomerEntryByInvoice(invoiceNo: string, customerName: string): Promise<void> {
    const records = this.storage.getAll<LedgerRecord>(this.CUSTOMER_LEDGER_KEY);
    const searchStr = `Sale Inv: ${invoiceNo}`;
    const trimName = (customerName || '').trim().toLowerCase();
    
    const toDelete = records.filter(r => 
      (r.customer_name || '').trim().toLowerCase() === trimName && 
      (r.description || '').includes(searchStr)
    );
    
    for (const record of toDelete) {
      if ((record as any).localId) {
        await this.dataSyncService.deleteOfflineFirst('ledger_records', this.CUSTOMER_LEDGER_KEY, (record as any).localId);
      } else {
        this.storage.delete<LedgerRecord>(this.CUSTOMER_LEDGER_KEY, record.id);
        await this.supabaseService.supabase.from('ledger_records').delete().eq('id', record.id);
      }
    }

    if (toDelete.length > 0) {
      await this.recalculateCustomerBalance(customerName);
    }
  }

  async deleteCustomerEntryByVoucherNumber(voucherNo: string, customerName: string): Promise<void> {
     const records = this.storage.getAll<LedgerRecord>(this.CUSTOMER_LEDGER_KEY);
     const trimName = (customerName || '').trim().toLowerCase();
     const toDelete = records.filter(r => 
        (r.customer_name || '').trim().toLowerCase() === trimName && 
        ((r.description || '').includes(voucherNo) || r.bill_no === voucherNo)
     );

     for (const record of toDelete) {
        if ((record as any).localId) {
           await this.dataSyncService.deleteOfflineFirst('ledger_records', this.CUSTOMER_LEDGER_KEY, (record as any).localId);
        } else {
           this.storage.delete<LedgerRecord>(this.CUSTOMER_LEDGER_KEY, record.id);
           await this.supabaseService.supabase.from('ledger_records').delete().eq('id', record.id);
        }
     }
  }

  async deleteSupplierEntryByVoucherNumber(voucherNo: string, supplierName: string): Promise<void> {
     const records = this.storage.getAll<SupplierLedgerRecord>(this.SUPPLIER_LEDGER_KEY);
     const trimName = (supplierName || '').trim().toLowerCase();
     const toDelete = records.filter(r => 
        (r.supplier_name || '').trim().toLowerCase() === trimName && 
        ((r.description || '').includes(voucherNo) || r.bill_no === voucherNo)
     );

     for (const record of toDelete) {
        if ((record as any).localId) {
           await this.dataSyncService.deleteOfflineFirst('supplier_ledger', this.SUPPLIER_LEDGER_KEY, (record as any).localId);
        } else {
           this.storage.delete<SupplierLedgerRecord>(this.SUPPLIER_LEDGER_KEY, record.id);
           await this.supabaseService.supabase.from('supplier_ledger').delete().eq('id', record.id);
        }
     }
  }

  async deleteSupplierEntryByInvoice(invoiceNo: string, supplierName: string): Promise<void> {
    const records = this.storage.getAll<SupplierLedgerRecord>(this.SUPPLIER_LEDGER_KEY);
    const trimName = (supplierName || '').trim().toLowerCase();
    // Search for invoice number in parentheses or after colon, e.g. "Purchase: Item (INV-001)" or "Inv# INV-001"
    const searchStr = invoiceNo;
    
    const toDelete = records.filter(r => 
      (r.supplier_name || '').trim().toLowerCase() === trimName && 
      (r.description || '').includes(searchStr)
    );
    
    for (const record of toDelete) {
      if ((record as any).localId) {
        await this.dataSyncService.deleteOfflineFirst('supplier_ledger', this.SUPPLIER_LEDGER_KEY, (record as any).localId);
      } else {
        this.storage.delete<SupplierLedgerRecord>(this.SUPPLIER_LEDGER_KEY, record.id);
        await this.supabaseService.supabase.from('supplier_ledger').delete().eq('id', record.id);
      }
    }
  }

  private async recalculateCustomerBalance(customerName: string) {
    const { data: records, error } = await this.supabaseService.supabase
      .from('ledger_records')
      .select('debit, credit')
      .eq('customer_name', customerName);
    
    if (records && !error) {
      const newBalance = records.reduce((sum, r) => sum + (r.debit || 0) - (r.credit || 0), 0);
      
      // Update Local
      const localCustomers = this.storage.getAll<Customer>('iceflow_customers');
      const idx = localCustomers.findIndex(c => c.name === customerName);
      if (idx !== -1) {
        localCustomers[idx].balance = newBalance;
        localStorage.setItem('iceflow_customers', JSON.stringify(localCustomers));
      }

      // Update Supabase
      await this.supabaseService.supabase
        .from('customers')
        .update({ balance: newBalance })
        .eq('name', customerName);
    }
  }

  async loadSupplierRecordsFromSupabase(supplierName: string): Promise<SupplierLedgerRecord[]> {
    const { data, error } = await this.supabaseService.supabase
      .from('supplier_ledger')
      .select('*')
      .eq('supplier_name', supplierName)
      .order('date', { ascending: true });
    
    if (data && !error) {
      const allLocal = this.storage.getAll<SupplierLedgerRecord>(this.SUPPLIER_LEDGER_KEY);
      const otherSuppliers = allLocal.filter(r => r.supplier_name !== supplierName);
      const updated = [...otherSuppliers, ...data];
      this.storage.setAll(this.SUPPLIER_LEDGER_KEY, updated);
      return data;
    }
    return this.getSupplierLedger(supplierName);
  }

  getSupplierLedger(supplierName: string): SupplierLedgerRecord[] {
    const all = this.storage.getAll<SupplierLedgerRecord>(this.SUPPLIER_LEDGER_KEY);
    const searchName = (supplierName || '').trim().toLowerCase();
    return all.filter(r => (r.supplier_name || '').trim().toLowerCase() === searchName).sort((a, b) => {
      return new Date(a.date).getTime() - new Date(b.date).getTime() || (a.id - b.id);
    });
  }

  async postToSupplierLedger(entry: Omit<SupplierLedgerRecord, 'id'>): Promise<SupplierLedgerRecord> {
    const baseEntry = { ...entry, id: new Date().getTime() } as SupplierLedgerRecord;
    const newEntry = await this.dataSyncService.saveOfflineFirst<SupplierLedgerRecord>('supplier_ledger', this.SUPPLIER_LEDGER_KEY, baseEntry);

    const suppliers = await this.supabaseService.supabase.from('suppliers').select('*').then(res => res.data || []);
    const searchName = (entry.supplier_name || '').trim().toLowerCase();
    const supplier = suppliers.find((s: any) => (s.supplier_name || '').trim().toLowerCase() === searchName);
    
    if (supplier) {
      if (!supplier['balance']) supplier['balance'] = 0;
      supplier['balance'] += (entry.credit || 0) - (entry.debit || 0);
      const savedSupplier = this.storage.save<Supplier>('iceflow_suppliers', supplier);
      await this.supabaseService.supabase.from('suppliers').upsert(savedSupplier);
    }

    return newEntry;
  }

  async deleteSupplierEntryByPurchaseId(purchaseId: number): Promise<void> {
    const records = this.storage.getAll<SupplierLedgerRecord>(this.SUPPLIER_LEDGER_KEY);
    const toDelete = records.filter(r => r.purchase_id === purchaseId);
    
    for (const record of toDelete) {
      if ((record as any).localId) {
        await this.dataSyncService.deleteOfflineFirst('supplier_ledger', this.SUPPLIER_LEDGER_KEY, (record as any).localId);
      } else {
        this.storage.delete<SupplierLedgerRecord>(this.SUPPLIER_LEDGER_KEY, record.id);
        await this.supabaseService.supabase.from('supplier_ledger').delete().eq('id', record.id);
      }
    }
  }

  async deleteSupplierEntryByReturnNo(returnNo: string): Promise<void> {
    const records = this.storage.getAll<SupplierLedgerRecord>(this.SUPPLIER_LEDGER_KEY);
    // Find records that mention this return number in description
    const toDelete = records.filter(r => (r.description || '').includes(returnNo));
    
    for (const record of toDelete) {
      if ((record as any).localId) {
        await this.dataSyncService.deleteOfflineFirst('supplier_ledger', this.SUPPLIER_LEDGER_KEY, (record as any).localId);
      } else {
        this.storage.delete<SupplierLedgerRecord>(this.SUPPLIER_LEDGER_KEY, record.id);
        await this.supabaseService.supabase.from('supplier_ledger').delete().eq('id', record.id);
      }
    }
  }

  getTodayUsageCount(customerName: string, date: string): number {
    const ledger = this.getCustomerLedger(customerName);

    // Normalize date to local if not already (safeguard)
    const now = new Date();
    const localToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const checkDate = date || localToday;

    // Sum only "Block" item quantities for today's sales
    const count = ledger
      .filter(r =>
        r.date === checkDate &&
        r.debit > 0 &&
        r.qty &&
        r.description.toLowerCase().includes('block')
      )
      .reduce((sum, r) => sum + (r.qty || 0), 0);

    console.log(`[LedgerUsage] ${customerName} on ${checkDate}: ${count} blocks used.`);
    return count;
  }
  
  async getTodayUsageFromSupabase(customerName: string, date: string): Promise<number> {
    const { data, error } = await this.supabaseService.supabase
      .from('ledger_records')
      .select('qty, description')
      .eq('customer_name', customerName)
      .eq('date', date);
    
    if (error || !data) return 0;
    
    const count = data
      .filter((r: any) => (r.description || '').toLowerCase().includes('block'))
      .reduce((sum: number, r: any) => sum + (Number(r.qty) || 0), 0);
    
    console.log(`[SupabaseUsage] ${customerName} on ${date}: ${count} blocks used.`);
    return count;
  }

  async getUnifiedAccountLedger(accountName: string, type: string, fromDate: string, toDate: string): Promise<any> {
    const supabase = this.supabaseService.supabase;
    let records: any[] = [];
    let openingBalance = 0;

    if (type === 'Customer') {
      const { data } = await supabase.from('ledger_records').select('*').eq('customer_name', accountName).order('date', { ascending: true });
      records = data || [];
      const local = this.storage.getAll<any>(this.CUSTOMER_LEDGER_KEY)
        .filter(r => r.pendingSync && r.customer_name === accountName);
      records = this.mergeLocalWithServer(records, local);
    } else if (type === 'Supplier') {
      const { data } = await supabase.from('supplier_ledger').select('*').eq('supplier_name', accountName).order('date', { ascending: true });
      records = data || [];
      const local = this.storage.getAll<any>(this.SUPPLIER_LEDGER_KEY)
        .filter(r => r.pendingSync && r.supplier_name === accountName);
      records = this.mergeLocalWithServer(records, local);
    } else if (type === 'Bank') {
      const { data: bankAcc } = await supabase.from('bank_accounts').select('id').eq('account_name', accountName).limit(1).single();
      if (bankAcc) {
        const { data } = await supabase.from('bank_ledger').select('*').eq('bank_id', bankAcc.id).order('date', { ascending: true });
        records = (data || []).map(r => ({ ...r, debit: r.debit || 0, credit: r.credit || 0 }));
      }
    } else {
      const { data } = await supabase.from('voucher_rows').select('*, vouchers(date, voucher_number, type)').eq('account', accountName);
      if (data) {
        records = data.map((r: any) => ({
          date: r.vouchers.date,
          description: `${r.vouchers.type} Voucher: ${r.vouchers.voucher_number} - ${r.description}`,
          debit: r.debit || 0,
          credit: r.credit || 0,
          id: r.id
        }));
      }
    }

    records = records.sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());

    // Calculate Opening Balance (sum of all records before fromDate)
    const beforeRecords = records.filter(r => r.date < fromDate);
    openingBalance = beforeRecords.reduce((sum, r) => sum + (Number(r.debit) || 0) - (Number(r.credit) || 0), 0);
    
    // Filter by date range
    const periodRecords = records.filter(r => r.date >= fromDate && r.date <= toDate);
    
    return {
      openingBalance,
      records: periodRecords
    };
  }

  private mergeLocalWithServer(server: any[], local: any[]): any[] {
    const merged = [...server];
    local.forEach(l => {
      // Avoid duplicates if already synced but still marked pending
      const exists = merged.find(s => s.localId === l.localId || (s.id && s.id === l.id));
      if (!exists) {
        merged.push(l);
      } else {
        // Update server version with local data if it's newer/pending
        Object.assign(exists, l);
      }
    });
    return merged;
  }
}
