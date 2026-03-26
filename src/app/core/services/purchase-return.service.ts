import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';
import { PurchaseReturn, PurchaseReturnItem } from '../models/transaction.model';
import { LedgerService } from './ledger.service';
import { DataSyncService } from './data-sync.service';
import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class PurchaseReturnService {
  private readonly KEY = 'iceflow_purchase_returns';

  constructor(
    private storage: StorageService,
    private ledgerService: LedgerService,
    private dataSync: DataSyncService,
    private supabaseService: SupabaseService
  ) {}

  async loadFromSupabase() {
    try {
      const { data: masters, error: masterError } = await this.supabaseService.supabase
        .from('purchase_returns')
        .select('*');
      if (masterError) throw masterError;

      const { data: items, error: itemsError } = await this.supabaseService.supabase
        .from('purchase_return_items')
        .select('*');
      if (itemsError) throw itemsError;

      if (masters && items) {
        const returns = masters.map((r: any) => ({
          ...r,
          serverId: r.id,
          localId: r.localId || `local_${r.id}`,
          pendingSync: false,
          actionType: null,
          items: items.filter((i: any) => i.return_id === r.id).map((i: any) => ({
             ...i,
             desc: i.desc_text
          }))
        }));
        this.storage.setAll(this.KEY, returns);
      }
    } catch (e) {
      console.error('Error loading purchase returns from Supabase', e);
    }
  }

  getAll(): PurchaseReturn[] {
    return this.storage.getAll<PurchaseReturn>(this.KEY).filter(r => r.actionType !== 'delete');
  }

  getById(localId: string): PurchaseReturn | undefined {
    return this.storage.getByLocalId<PurchaseReturn>(this.KEY, localId);
  }

  async save(ret: PurchaseReturn): Promise<PurchaseReturn> {
    const isNew = !ret.localId;
    const saved = await this.dataSync.saveOfflineFirst<PurchaseReturn>('purchase_returns', this.KEY, ret);

    if (isNew) {
      for (const item of saved.items) {
        this.ledgerService.postToSupplierLedger({
          supplier_name: saved.supplier_name,
          date: saved.return_date,
          description: `Return: ${item.name} (${saved.return_no})`,
          bill_no: saved.ref_bill_no || '',
          debit: item.total,
          credit: 0,
          qty: item.qty,
          rate: item.rate
        });
      }

      if (saved.adj_amount > 0) {
        this.ledgerService.postToSupplierLedger({
          supplier_name: saved.supplier_name,
          date: saved.return_date,
          description: `Adjustment on Return# ${saved.return_no}`,
          debit: 0,
          credit: saved.adj_amount
        });
      }

      if (saved.cash_received > 0) {
        this.ledgerService.postToSupplierLedger({
          supplier_name: saved.supplier_name,
          date: saved.return_date,
          description: `Cash Received (Return# ${saved.return_no})`,
          debit: 0,
          credit: saved.cash_received
        });
      }
    }

    return saved;
  }

  async delete(localId: string): Promise<void> {
    const ret = this.getById(localId);
    if (ret) {
      // Delete associated ledger entries (by return number)
      await this.ledgerService.deleteSupplierEntryByReturnNo(ret.return_no);
    }
    await this.dataSync.deleteOfflineFirst('purchase_returns', this.KEY, localId);
  }

  generateReturnNo(): string {
    const all = this.getAll();
    const lastId = all.length;
    return `RET-${String(lastId + 1).padStart(4, '0')}`;
  }
}
