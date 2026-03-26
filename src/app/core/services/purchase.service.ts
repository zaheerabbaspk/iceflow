import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';
import { Purchase, PurchaseItem } from '../models/transaction.model';
import { LedgerService } from './ledger.service';
import { SupabaseService } from './supabase.service';
import { DataSyncService } from './data-sync.service';

@Injectable({ providedIn: 'root' })
export class PurchaseService {
  private readonly KEY = 'iceflow_purchases';

  constructor(
    private storage: StorageService,
    private ledgerService: LedgerService,
    private supabaseService: SupabaseService,
    private dataSync: DataSyncService
  ) { }

  getAll(): Purchase[] {
    return this.storage.getAll<Purchase>(this.KEY).filter(p => p.actionType !== 'delete').map(m => {
      let summary = m.item_summary;
      if (!summary && m.items && m.items.length > 0) {
        const first = m.items[0].name;
        const others = m.items.length - 1;
        summary = others > 0 ? `${first} (+${others} more)` : first;
      }
      return {
        ...m,
        total_qty: m.total_qty || (m.items ? m.items.reduce((acc, curr) => acc + (Number(curr.qty) || 0), 0) : 0),
        item_summary: summary
      };
    });
  }

  async loadFromSupabase() {
    try {
      // Step 1: Load purchase headers
      const { data: masters, error: masterError } = await this.supabaseService.supabase
        .from('purchase_main')
        .select('*');
      if (masterError) throw masterError;

      // Step 2: Load all purchase items
      const { data: items, error: itemsError } = await this.supabaseService.supabase
        .from('purchase_items')
        .select('*');
      if (itemsError) throw itemsError;

      if (masters && items) {
        const purchases = masters.map((p: any) => ({
          ...p,
          serverId: p.id,
          localId: p.localId || `local_${p.id}`,
          pendingSync: false,
          actionType: null,
          items: items
            .filter((i: any) => i.purchase_id === p.id)
            .map((i: any) => ({
              ...i,
              desc: i.desc_text
            }))
        }));
        this.storage.setAll(this.KEY, purchases);
      }
    } catch (e) {
      console.error('Error loading purchases from Supabase', e);
    }
  }

  getById(localId: string): Purchase | undefined {
    return this.storage.getByLocalId<Purchase>(this.KEY, localId);
  }

  async save(purchase: Purchase): Promise<Purchase> {
    const isNew = !purchase.localId;
    const saved = await this.dataSync.saveOfflineFirst<Purchase>('purchase_main', this.KEY, purchase);

    if (isNew) {
      // Post each item to Ledger (Supplier Ledger)
      for (const item of saved.items) {
        await this.ledgerService.postToSupplierLedger({
          supplier_name: saved.supplier_name,
          date: saved.purchase_date,
          description: `Purchase: ${item.name} (${saved.invoice_no})`,
          bill_no: saved.bill_no || '',
          debit: 0,
          credit: item.total,
          qty: item.qty,
          rate: item.rate,
          purchase_id: saved.serverId || 0
        });
      }

      if (saved.discount > 0) {
        await this.ledgerService.postToSupplierLedger({
          supplier_name: saved.supplier_name,
          date: saved.purchase_date,
          description: `Discount on Purchase Inv# ${saved.invoice_no}`,
          debit: saved.discount,
          credit: 0,
          purchase_id: saved.serverId || 0
        });
      }
    }

    return saved;
  }

  async delete(localId: string): Promise<void> {
    const purchase = this.getById(localId);
    if (purchase) {
      if (purchase.serverId) {
        // Delete entries linked by purchaseId
        await this.ledgerService.deleteSupplierEntryByPurchaseId(purchase.serverId);
      }
      if (purchase.invoice_no && purchase.supplier_name) {
        // Fallback/additional: Delete supplier entries by invoice number and supplier name
        await this.ledgerService.deleteSupplierEntryByInvoice(purchase.invoice_no, purchase.supplier_name);
      }
    }
    await this.dataSync.deleteOfflineFirst('purchase_main', this.KEY, localId);
  }

  generateInvoiceNo(): string {
    const all = this.getAll();
    const lastId = all.length;
    return `PUR-${String(lastId + 1).padStart(4, '0')}`;
  }
}
