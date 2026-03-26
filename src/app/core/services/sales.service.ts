import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';
import { Sale, SaleItem } from '../models/transaction.model';
import { LedgerService } from './ledger.service';
import { QuotaService } from './quota.service';
import { SupabaseService } from './supabase.service';
import { DataSyncService } from './data-sync.service';

@Injectable({ providedIn: 'root' })
export class SalesService {
  private readonly KEY = 'iceflow_sales_main';

  constructor(
    private storage: StorageService,
    private ledger: LedgerService,
    private quota: QuotaService,
    private supabaseService: SupabaseService,
    private dataSync: DataSyncService
  ) {
    this.migrateLegacyStorage();
  }

  private migrateLegacyStorage() {
    const legacyKey = 'iceflow_sales';
    const legacyStr = localStorage.getItem(legacyKey);
    if (legacyStr) {
      try {
        const legacyData: Sale[] = JSON.parse(legacyStr) || [];
        if (legacyData.length > 0) {
          const currentData = this.storage.getAll<Sale>(this.KEY) || [];
          const combined = [...currentData];
          for (const oldItem of legacyData) {
            if (!combined.some(c => c.localId === oldItem.localId)) {
              combined.push(oldItem);
            }
          }
          this.storage.setAll(this.KEY, combined);
          console.log(`[SalesService] Migrated ${legacyData.length} pending sales to new storage key.`);
        }
        localStorage.removeItem(legacyKey);
      } catch (e) {
        console.error('[SalesService] Failed to migrate legacy sales', e);
      }
    }
  }

  getAll(): Sale[] {
    return this.storage.getAll<Sale>(this.KEY).filter(s => s.actionType !== 'delete');
  }

  async loadFromSupabase() {
    try {
      // Step 1: Load sales headers
      const { data: masters, error: masterError } = await this.supabaseService.supabase
        .from('sales_main')
        .select('*');
      if (masterError) throw masterError;

      // Step 2: Load all sale items
      const { data: items, error: itemsError } = await this.supabaseService.supabase
        .from('sales_items')
        .select('*');
      if (itemsError) throw itemsError;

      if (masters && items) {
        const sales = masters.map((m: any) => ({
          ...m,
          serverId: m.id,
          localId: m.localId || `local_${m.id}`,
          pendingSync: false,
          actionType: null,
          items: items
            .filter((i: any) => i.sale_id === m.id)
            .map((i: any) => ({
              ...i,
              desc: i.desc_text
            }))
        }));
        this.storage.setAll(this.KEY, sales);
      }
    } catch (e) {
      console.error('Error loading sales from Supabase', e);
    }
  }

  getById(localId: string): Sale | undefined {
    return this.storage.getByLocalId<Sale>(this.KEY, localId);
  }

  calculateItemTotalWithQuota(
    customerName: string,
    itemName: string,
    qty: number,
    marketRate: number,
    disc: number = 0,
    isPerc: boolean = false,
    currentCartQty: number = 0,
    usedTodayOverride?: number
  ): {
    total: number,
    effectiveRate: number,
    isQuotaApplied: boolean,
    quotaQty: number,
    excessQty: number,
    dealRate: number,
    marketRate: number
  } {
    const roundedQty = Math.round(qty * 2) / 2;
    const isIce = itemName?.toLowerCase().includes('ice') || itemName?.toLowerCase().includes('block');
    let baseTotal = roundedQty * marketRate;
    let isQuotaApplied = false;
    let quotaQty = 0;
    let excessQty = roundedQty;
    
    const activeQuota = this.quota.getActiveQuota(customerName);
    let dealRate = activeQuota ? activeQuota.dealRate : 0;

    if (isIce && activeQuota && activeQuota.dailyLimit > 0) {
      const now = new Date();
      const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const usedToday = usedTodayOverride !== undefined ? usedTodayOverride : this.ledger.getTodayUsageCount(customerName, today);
      const remainingQuota = Math.max(0, activeQuota.dailyLimit - usedToday - currentCartQty);

      if (remainingQuota > 0) {
        quotaQty = Math.min(roundedQty, remainingQuota);
        excessQty = Math.round((roundedQty - quotaQty) * 2) / 2; // Keep 0.5 rounding
        dealRate = activeQuota.dealRate;
        baseTotal = (quotaQty * dealRate) + (excessQty * marketRate);
        isQuotaApplied = true;
      }
    }

    const discountAmount = isPerc ? (baseTotal * (disc / 100)) : disc;
    const finalTotal = Math.max(0, baseTotal - discountAmount);

    return {
      total: finalTotal,
      effectiveRate: roundedQty > 0 ? (finalTotal / roundedQty) : marketRate,
      isQuotaApplied,
      quotaQty,
      excessQty,
      dealRate,
      marketRate
    };
  }

  async save(sale: Sale): Promise<Sale> {
    const isNew = !sale.id && !sale.serverId && (!sale.localId || !this.storage.getByLocalId(this.KEY, sale.localId));
    const saved = await this.dataSync.saveOfflineFirst<Sale>('sales_main', this.KEY, sale);

    if (isNew) {
      const today = saved.sale_date || new Date().toISOString().split('T')[0];
      for (const item of saved.items) {
        await this.ledger.addCustomerEntry({
          customer_name: saved.customer_name,
          date: today,
          description: `Sale Inv: ${saved.invoice_no} (${item.qty}x ${item.name}) - Ref: ${saved.manual_ref}`,
          debit: item.total,
          credit: 0,
          qty: item.qty,
          rate: item.rate,
          quota_rate: item.quota_rate || 0,
          market_rate: item.market_rate || 0,
          sale_id: saved.serverId || undefined
        });
      }

      if (saved.cash_paid > 0) {
        await this.ledger.addCustomerEntry({
          customer_name: saved.customer_name,
          date: today,
          description: `Cash Received (Sale Inv: ${saved.invoice_no})`,
          debit: 0,
          credit: saved.cash_paid,
          qty: 0,
          rate: 0,
          sale_id: saved.serverId || undefined
        });
      }
    } else {
      // Sync logic for UPDATING existing sales in Ledger
      const ledgerRecords = await this.ledger.loadRecordsFromSupabase(saved.customer_name);
      
      // 1. Update Sale Items in Ledger
      for (const item of saved.items) {
        // Find record by invoice number in description
        const target = ledgerRecords.find(r => 
          r.description.includes(`Sale Inv: ${saved.invoice_no}`) && 
          r.description.includes(item.name)
        );

        if (target) {
          target.date = saved.sale_date || target.date;
          target.qty = item.qty;
          target.rate = item.rate;
          target.debit = item.total;
          target.quota_rate = item.quota_rate || target.quota_rate;
          target.market_rate = item.market_rate || target.market_rate;
          // Update description if qty changed
          target.description = `Sale Inv: ${saved.invoice_no} (${item.qty}x ${item.name}) - Ref: ${saved.manual_ref}`;
          await this.ledger.updateCustomerEntry(target);
        }
      }

      // 2. Update Cash Received in Ledger
      const cashRecord = ledgerRecords.find(r => 
        r.description.includes(`Cash Received (Sale Inv: ${saved.invoice_no})`)
      );

      if (cashRecord) {
        cashRecord.date = saved.sale_date || cashRecord.date;
        cashRecord.credit = saved.cash_paid;
        await this.ledger.updateCustomerEntry(cashRecord);
      } else if (saved.cash_paid > 0) {
        // If cash was not paid before but is now
        await this.ledger.addCustomerEntry({
          customer_name: saved.customer_name,
          date: saved.sale_date || new Date().toISOString().split('T')[0],
          description: `Cash Received (Sale Inv: ${saved.invoice_no})`,
          debit: 0,
          credit: saved.cash_paid,
          qty: 0,
          rate: 0
        });
      }
    }

    return saved;
  }

  async delete(localId: string): Promise<void> {
    const sale = this.getById(localId);
    if (sale) {
      if (sale.serverId) {
        await this.ledger.deleteCustomerEntryBySaleId(sale.serverId);
      }
      if (sale.invoice_no) {
        await this.ledger.deleteCustomerEntryByInvoice(sale.invoice_no, sale.customer_name);
      }
    }
    await this.dataSync.deleteOfflineFirst('sales_main', this.KEY, localId);
  }
}
