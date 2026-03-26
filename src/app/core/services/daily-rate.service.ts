import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';
import { SupabaseService } from './supabase.service';

export interface DailyRate {
  id?: number;
  item_name: string;
  rate: number;
  valid_date: string;
}

@Injectable({ providedIn: 'root' })
export class DailyRateService {
  private readonly KEY = 'iceflow_daily_rates';

  constructor(
    private storage: StorageService,
    private supabase: SupabaseService
  ) {}

  getAll(): DailyRate[] {
    return this.storage.getAll<DailyRate>(this.KEY);
  }

  async save(rate: DailyRate) {
    const saved = this.storage.save(this.KEY, rate);
    try {
      await this.supabase.supabase.from('daily_rates').upsert({
        id: saved.id,
        item_name: saved.item_name,
        rate: Number(saved.rate),
        valid_date: saved.valid_date || new Date().toISOString().split('T')[0]
      });
    } catch (e) {
      console.error('Daily Rate Sync Error', e);
    }
    return saved;
  }

  async delete(id: number) {
    this.storage.delete(this.KEY, id);
    try {
      await this.supabase.supabase.from('daily_rates').delete().eq('id', id);
    } catch (e) {
      console.error('Daily Rate Delete Error', e);
    }
  }
}
