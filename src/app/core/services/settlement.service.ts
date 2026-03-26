import { Injectable } from '@angular/core';
import { LedgerService } from './ledger.service';
import { LedgerRecord, Quota, SettlementRateRequest } from '../models/settlement.model';
import { Observable, of } from 'rxjs';
import { StorageService } from './storage.service';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from 'src/environments/environment';

@Injectable({ providedIn: 'root' })
export class SettlementService {
  private readonly CUSTOMER_LEDGER_KEY = 'iceflow_customer_ledger';
  private readonly QUOTA_KEY = 'iceflow_quotas';
  private supabase: SupabaseClient;

  constructor(
    private ledgerService: LedgerService,
    private storage: StorageService
  ) {
    this.supabase = createClient(environment.supabaseUrl, environment.supabaseKey);
  }

  getLedger(customer: string, from: string, to: string): Observable<{ data: LedgerRecord[], initialBalance: number }> {
    const all = this.ledgerService.getCustomerLedger(customer);
    
    // 1. Initial Balance (all records BEFORE 'from' date)
    const before = all.filter((r: LedgerRecord) => r.date < from);
    const initialBalance = before.reduce((sum, r) => sum + (r.debit || 0) - (r.credit || 0), 0);

    // 2. Filtered records (between 'from' and 'to')
    const filtered = all.filter((r: LedgerRecord) => r.date >= from && r.date <= to);
    
    return of({ data: filtered, initialBalance });
  }

  async applyRate(request: SettlementRateRequest): Promise<any> {
    const allLedger = this.storage.getAll<LedgerRecord>(this.CUSTOMER_LEDGER_KEY);
    await this.loadQuotasFromSupabase(); // Ensure fresh quotas
    const allQuotas = this.storage.getAll<Quota>(this.QUOTA_KEY);
    
    // Find active quota for this customer
    const activeQuota = allQuotas.find((q: Quota) => 
      q.customer_name === request.customer_name && 
      q.securityStatus === 'Active'
    );

    const dailyUsageMap: { [date: string]: number } = {};
    const changedRecords: LedgerRecord[] = [];

    const updatedLedger = allLedger.map((record: LedgerRecord) => {
      if (record.customer_name === request.customer_name && 
          record.date >= request.from_date && 
          record.date <= request.to_date && 
          record.qty && record.qty > 0) {
        
        let rate = request.manual_rate;
        const qty = record.qty || 0;
        
        // Quota Logic: Check if within quota date range
        if (activeQuota && record.date >= activeQuota.startDate && record.date <= activeQuota.endDate) {
            const limit = activeQuota.dailyLimit || 0;
            const specRate = activeQuota.dealRate || 0;
            const alreadyUsed = dailyUsageMap[record.date] || 0;
            
            const remainingQuota = Math.max(0, limit - alreadyUsed);
            const quotaQty = Math.min(qty, remainingQuota);
            const excessQty = Math.max(0, qty - quotaQty);
            
            rate = ((quotaQty * specRate) + (excessQty * request.manual_rate)) / qty;
            dailyUsageMap[record.date] = alreadyUsed + qty;
        }

        const updated = {
          ...record,
          rate: Number(rate.toFixed(2)),
          quota_rate: activeQuota ? activeQuota.dealRate : 0,
          market_rate: request.manual_rate,
          debit: Number((record.qty * rate).toFixed(2)) // CORRECT: Sales increase Debt (Debit)
        };
        changedRecords.push(updated);
        return updated;
      }
      return record;
    });

    this.storage.setAll(this.CUSTOMER_LEDGER_KEY, updatedLedger);

    // Sync to Supabase in chunks
    if (changedRecords.length > 0) {
      const dbEntries = changedRecords.map(r => ({
        id: r.id,
        customer_name: r.customer_name,
        date: r.date,
        description: r.description,
        qty: r.qty,
        rate: r.rate,
        debit: r.debit,
        credit: r.credit,
        bill_no: r.bill_no,
        sale_id: (r as any).sale_id
      }));

      const { error } = await this.supabase.from('ledger_records').upsert(dbEntries);
      if (error) console.error('Supabase Sync Error (Apply Rate):', error);
      
      // Update Customer total balances
      await this.recalculateCustomerBalance(request.customer_name);
    }
    
    return { success: true };
  }

  private async recalculateCustomerBalance(customerName: string) {
    const records = await this.supabase
      .from('ledger_records')
      .select('debit, credit')
      .eq('customer_name', customerName);
    
    if (records.data) {
      const newBalance = records.data.reduce((sum, r) => sum + (r.debit - r.credit), 0);
      await this.supabase
        .from('customers')
        .update({ balance: newBalance })
        .eq('name', customerName);
    }
  }

  postPayment(customer: string, amount: number, date: string): Observable<any> {
    const record: LedgerRecord = {
      id: Date.now(),
      customer_name: customer,
      date: date,
      description: 'Payment Received (Settlement Page)',
      debit: 0,
      credit: amount
    };
    this.ledgerService.addCustomerEntry(record);
    return of({ success: true });
  }

  getQuotas(): Observable<{ data: Quota[] }> {
    const localData = this.storage.getAll<Quota>(this.QUOTA_KEY);
    return of({ data: localData });
  }

  async loadQuotasFromSupabase(): Promise<Quota[]> {
    const { data, error } = await this.supabase
      .from('quotas')
      .select('*');
    if (data && !error) {
      const mapped: Quota[] = data.map(q => ({
        id: q.id,
        customer_name: q.customer_name,
        dailyLimit: q.daily_limit,
        dealRate: q.deal_rate,
        securityAmount: q.security_amount,
        securityStatus: q.security_status,
        startDate: q.start_date,
        endDate: q.end_date
      }));
      localStorage.setItem(this.QUOTA_KEY, JSON.stringify(mapped));
      return mapped;
    }
    return this.storage.getAll<Quota>(this.QUOTA_KEY);
  }

  saveQuota(quota: Quota): Observable<any> {
    const saved = this.storage.save<Quota>(this.QUOTA_KEY, quota);
    
    // Background sync to Supabase
    this.supabase.from('quotas').upsert({
      id: saved.id,
      customer_name: saved.customer_name,
      daily_limit: saved.dailyLimit,
      deal_rate: saved.dealRate,
      security_amount: saved.securityAmount,
      security_status: saved.securityStatus,
      start_date: saved.startDate,
      end_date: saved.endDate
    }, { onConflict: 'id' }).then(({ error }) => {
      if (error) console.error('Supabase Sync Error (Quota):', error);
    });

    return of(saved);
  }

  deleteQuota(id: number): Observable<boolean> {
    this.storage.delete(this.QUOTA_KEY, id);
    this.supabase.from('quotas').delete().eq('id', id).then();
    return of(true);
  }
}
