import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';
import { Quota } from '../models/settlement.model';
import { SupabaseService } from './supabase.service';

@Injectable({ providedIn: 'root' })
export class QuotaService {
  private readonly KEY = 'iceflow_quotas';

  constructor(
    private storage: StorageService,
    private supabaseService: SupabaseService
  ) { }

  getAll(): Quota[] {
    return this.storage.getAll<Quota>(this.KEY);
  }

  async loadFromSupabase(): Promise<Quota[]> {
    const { data, error } = await this.supabaseService.supabase
      .from('quotas')
      .select('*');
    if (data && !error) {
      const mapped = data.map(q => ({
        ...q,
        dailyLimit: q.daily_limit,
        dealRate: q.deal_rate,
        securityAmount: q.security_amount,
        securityStatus: q.security_status,
        startDate: q.start_date,
        endDate: q.end_date
      }));
      this.storage.setAll(this.KEY, mapped);
      return mapped;
    }
    return this.getAll();
  }

  getActiveQuota(customerName: string): Quota | undefined {
    const quotas = this.getAll();
    
    // Use Local Date instead of UTC to avoid timezone mismatches at midnight
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    
    const searchName = (customerName || '').trim().toLowerCase();

    const active = quotas.find(q =>
      (q.customer_name || '').trim().toLowerCase() === searchName &&
      q.securityStatus === 'Active' &&
      q.startDate <= today &&
      q.endDate >= today
    );

    console.log(`[Quota] Checking for ${searchName} on ${today}. Found:`, active);
    return active;
  }

  async save(quota: Quota): Promise<Quota> {
    const saved = this.storage.save<Quota>(this.KEY, quota);
    try {
      const dbQuota = {
        id: saved.id,
        customer_name: saved.customer_name,
        daily_limit: Number(saved.dailyLimit || 0),
        deal_rate: Number(saved.dealRate || 0),
        security_amount: Number(saved.securityAmount || 0),
        security_status: saved.securityStatus,
        start_date: saved.startDate,
        end_date: saved.endDate
      };
      await this.supabaseService.supabase.from('quotas').upsert(dbQuota);
    } catch (e) {
      console.error('Supabase Quota Sync Error', e);
    }
    return saved;
  }

  async delete(id: number): Promise<void> {
    this.storage.delete<Quota>(this.KEY, id);
    try {
      await this.supabaseService.supabase.from('quotas').delete().eq('id', id);
    } catch (e) {
      console.error('Supabase Quota Delete Error', e);
    }
  }
}
