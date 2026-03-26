import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';
import { Voucher, VoucherRow, AccountOption } from '../models/voucher.model';
import { CustomerService } from './customer.service';
import { SupplierService } from './supplier.service';
import { LedgerService } from './ledger.service';
import { BankService } from './bank.service';
import { Observable, of } from 'rxjs';
import { SupabaseService } from './supabase.service';
import { DataSyncService } from './data-sync.service';

@Injectable({ providedIn: 'root' })
export class VoucherService {
  private readonly MASTER_KEY = 'iceflow_vouchers'; // Changed to single key for offline-first

  constructor(
    private storage: StorageService,
    private customerService: CustomerService,
    private supplierService: SupplierService,
    private ledgerService: LedgerService,
    private bankService: BankService,
    private supabaseService: SupabaseService,
    private dataSync: DataSyncService
  ) { }

  getAll(): Voucher[] {
    return this.storage.getAll<Voucher>(this.MASTER_KEY).filter(v => v.actionType !== 'delete');
  }

  getById(localId: string): Voucher | undefined {
    return this.getAll().find(v => v.localId === localId);
  }

  async loadFromSupabase() {
    try {
      // Step 1: Load voucher headers
      const { data: masters, error: masterError } = await this.supabaseService.supabase
        .from('vouchers')
        .select('*');
      if (masterError) throw masterError;

      // Step 2: Load all voucher rows
      const { data: rows, error: rowsError } = await this.supabaseService.supabase
        .from('voucher_rows')
        .select('*');
      if (rowsError) throw rowsError;

      if (masters && rows) {
        const vouchers = masters.map((v: any) => ({
          ...v,
          voucher_type: v.voucher_number?.split('-')[0] || 'JV', // Derive type from number (e.g., CR-0001 -> CR)
          serverId: v.id,
          localId: v.localId || `local_${v.id}`,
          pendingSync: false,
          actionType: null,
          rows: rows.filter((r: any) => r.voucher_id === v.id).map((r: any) => ({
             ...r,
             amount: r.amount || r.debit || r.credit || 0 // Reverse mapping for UI compatibility
          }))
        }));
        this.storage.setAll(this.MASTER_KEY, vouchers);
      }
    } catch (e) {
      console.error('Error loading vouchers from Supabase', e);
    }
  }

  getVoucherList(type: string): Observable<{ data: Voucher[] }> {
    const all = this.getAll();
    const filtered = all.filter((v: any) => v.voucher_type === type);
    return of({ data: filtered });
  }

  async deleteVoucher(localId: string): Promise<{ success: boolean; error?: string }> {
    try {
      const voucher = this.getById(localId);
      if (voucher) {
        // 1. Delete from Customer/Supplier Ledgers
        for (const row of voucher.rows) {
          await this.ledgerService.deleteCustomerEntryByVoucherNumber(voucher.voucher_number, row.account);
          await this.ledgerService.deleteSupplierEntryByVoucherNumber(voucher.voucher_number, row.account);
        }
        // 2. Delete from Bank Ledger
        if (voucher.serverId) {
          await this.bankService.deleteEntryByVoucherId(voucher.serverId);
        }
      }
      await this.dataSync.deleteOfflineFirst('vouchers', this.MASTER_KEY, localId);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  }

  getAccounts(): Observable<{ data: AccountOption[] }> {
    const customers = this.customerService.getAll().map(c => ({ account_name: c.name, type: 'Customer' as const }));
    const suppliers = this.supplierService.getAll().map(s => ({ account_name: s.supplier_name, type: 'Supplier' as const }));
    
    // Fetch dynamic accounts from other services
    const expenseAccounts = this.storage.getAll<any>('iceflow_expense_accounts').map(a => ({ account_name: a.account_name, type: 'Expense' as const }));
    const partners = this.storage.getAll<any>('iceflow_partnerships').map(p => ({ account_name: p.partner_name, type: 'Partner' as const }));
    const banks = this.storage.getAll<any>('iceflow_bank_accounts').map(b => ({ account_name: b.account_name, type: 'Bank' as const }));

    // Core operational accounts
    const coreAccounts: AccountOption[] = [
      { account_name: 'Cash in Hand', type: 'Bank' },
      { account_name: 'Owner Capital', type: 'Equity' }
    ];

    return of({ data: [...customers, ...suppliers, ...banks, ...expenseAccounts, ...partners, ...coreAccounts] });
  }

  getNextNumber(type: string): Observable<{ nextNumber: string }> {
    const all = this.getAll();
    const filtered = all.filter((v: any) => v.voucher_type === type);
    const lastId = filtered.length > 0 ? filtered.length : 0;
    return of({ nextNumber: `${type}-${String(lastId + 1).padStart(4, '0')}` });
  }

  async saveVoucher(type: string, voucher: Voucher): Promise<Voucher> {
    const saved = await this.dataSync.saveOfflineFirst<Voucher & { voucher_type: string }>('vouchers', this.MASTER_KEY, { ...voucher, voucher_type: type });
    
    // Local side effects (Ledgers) - Still run these, they use local storage too
    await this.processLedgerSides(type, saved);

    return saved;
  }

  private async processLedgerSides(type: string, voucher: Voucher) {
     for (const row of voucher.rows) {
      const accounts = this.getAccountsList();
      const account = accounts.find(a => a.account_name === row.account);

      if (account?.type === 'Customer') {
          await this.ledgerService.addCustomerEntry({
            customer_name: row.account,
            date: voucher.date,
            description: `${type} Voucher: ${voucher.voucher_number} - ${row.description}`,
            debit: (type === 'JV') ? (row.debit || 0) : (type === 'CP' || type === 'BP' ? row.amount : 0),
            credit: (type === 'JV') ? (row.credit || 0) : (type === 'CR' || type === 'BR' ? row.amount : 0),
            bill_no: voucher.voucher_number
          });
      } else if (account?.type === 'Supplier') {
          await this.ledgerService.postToSupplierLedger({
            supplier_name: row.account,
            date: voucher.date,
            description: `${type} Voucher: ${voucher.voucher_number} - ${row.description}`,
            debit: (type === 'JV') ? (row.debit || 0) : (type === 'CP' || type === 'BP' ? row.amount : 0),
            credit: (type === 'JV') ? (row.credit || 0) : (type === 'CR' || type === 'BR' ? row.amount : 0),
            bill_no: voucher.voucher_number,
            purchase_id: undefined
          });
      }
    }

    if (voucher.bank_id && (type === 'CR' || type === 'CP' || type === 'BR' || type === 'BP')) {
      const isReceipt = type === 'CR' || type === 'BR';
      const totalAmount = voucher.rows.reduce((sum, r) => sum + (r.amount || 0), 0);

      await this.bankService.addEntry({
        bank_id: voucher.bank_id,
        date: voucher.date,
        description: `${this.getPageTitle(type)} - ${voucher.voucher_number}`,
        debit: isReceipt ? totalAmount : 0,
        credit: isReceipt ? 0 : totalAmount,
        voucher_id: voucher.serverId || 0
      });
    }
  }

  private getAccountsList(): AccountOption[] {
    const customers = this.customerService.getAll().map(c => ({ account_name: c.name, type: 'Customer' as const }));
    const suppliers = this.supplierService.getAll().map(s => ({ account_name: s.supplier_name, type: 'Supplier' as const }));
    return [...customers, ...suppliers];
  }

  private getPageTitle(type: string): string {
    const titles: { [key: string]: string } = {
       'CR': 'Cash Receipt',
       'CP': 'Cash Payment',
       'BR': 'Bank Receipt',
       'BP': 'Bank Payment',
       'JV': 'Journal Voucher'
    };
    return titles[type] || 'Voucher';
  }
}
