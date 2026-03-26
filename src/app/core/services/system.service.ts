import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';
import { SupabaseService } from './supabase.service';

export interface CompanySettings {
  id?: number;
  name: string;
  owner_name?: string;
  address: string;
  phone: string;
  email: string;
  ntn?: string;
  website?: string;
  footer_note?: string;
  currency?: string;
  logo?: string;
  status?: string;
  serverId?: number;
}

export interface PrintSettings {
  id?: number;
  print_receipt: boolean;
  paper_size: string;
  header_text: string;
  footer_text: string;
  urdu_print?: boolean;
  auto_whatsapp?: boolean;
}

@Injectable({ providedIn: 'root' })
export class SystemService {
  private readonly COMPANY_KEY = 'iceflow_company_settings';
  private readonly PRINT_KEY = 'iceflow_settings';

  constructor(
    private storage: StorageService,
    private supabase: SupabaseService
  ) {}

  getSettings(): CompanySettings {
    const all = this.storage.getAll<CompanySettings>(this.COMPANY_KEY);
    // Find first active profile
    const active = all.find(p => p.status?.toUpperCase() === 'ACTIVE');
    if (active) return active;
    
    // Fallback to first if none active, or default if empty
    return all.length > 0 ? all[0] : {
      name: 'Latif Ice Factory',
      owner_name: '',
      address: 'Pakpattan, Pakistan',
      phone: '',
      email: '',
      currency: 'Rs.',
      status: 'ACTIVE'
    };
  }

  getActiveCompany(): CompanySettings {
    return this.getSettings();
  }

  getAllSettings(): CompanySettings[] {
    return this.storage.getAll<CompanySettings>(this.COMPANY_KEY);
  }

  async saveSetting(data: CompanySettings) {
    if (!data.status) data.status = 'ACTIVE';
    else data.status = data.status.toUpperCase();
    
    // If setting to ACTIVE, deactivate others locally
    if (data.status === 'ACTIVE') {
      const all = this.storage.getAll<CompanySettings>(this.COMPANY_KEY);
      all.forEach(p => {
        if (p.id !== data.id && p.status === 'ACTIVE') {
          p.status = 'INACTIVE';
          this.storage.save<CompanySettings>(this.COMPANY_KEY, p);
        }
      });
    }

    const saved = this.storage.save<CompanySettings>(this.COMPANY_KEY, data);
    const payload: any = {
      name: saved.name,
      owner_name: saved.owner_name || '',
      address: saved.address || '',
      phone: saved.phone || '',
      email: saved.email || '',
      ntn: saved.ntn || '',
      website: saved.website || '',
      footer_note: saved.footer_note || '',
      currency: saved.currency || 'Rs.',
      status: saved.status || 'ACTIVE',
      logo: saved.logo || ''
    };
    if (saved.serverId) payload.id = saved.serverId;
    else if (saved.id && saved.id < 1000000) payload.id = saved.id; // Only send local numeric ID if it looks like a DB ID

    try {
      const { error } = await this.supabase.supabase.from('company_profile').upsert(payload);
      if (error) {
        console.error('Supabase Sync Error:', error);
        throw error;
      }
    } catch (e) { 
      console.error('Company Profile Sync Error', e);
      throw e; 
    }
    return saved;
  }

  async deleteSetting(id: number) {
    this.storage.delete<CompanySettings>(this.COMPANY_KEY, id);
    try {
      await this.supabase.supabase.from('company_profile').delete().eq('id', id);
    } catch (e) { console.error('Company Profile Delete Error', e); }
  }

  async setActiveProfile(id: number) {
    const all = this.storage.getAll<CompanySettings>(this.COMPANY_KEY);
    for (const p of all) {
      p.status = (p.id === id) ? 'ACTIVE' : 'INACTIVE';
      await this.saveSetting(p);
    }
  }

  getPrintSettings(): PrintSettings {
    const all = this.storage.getAll<PrintSettings>(this.PRINT_KEY);
    return all.length > 0 ? { ...all[0], urdu_print: all[0].urdu_print ?? true, auto_whatsapp: all[0].auto_whatsapp ?? false } : {
      print_receipt: true,
      paper_size: 'A4',
      header_text: 'Latif Ice Factory',
      footer_text: 'Thanks for business!',
      urdu_print: true,
      auto_whatsapp: false
    };
  }

  async updatePrintSettings(data: PrintSettings) {
    const all = this.storage.getAll<PrintSettings>(this.PRINT_KEY);
    if (all.length > 0) {
      data.id = all[0].id;
    }
    const saved = this.storage.save<PrintSettings>(this.PRINT_KEY, data);
    try {
      await this.supabase.supabase.from('print_settings').upsert({
        key: 'global_print_settings',
        value: saved
      }, { onConflict: 'key' });
    } catch (e) { console.error('Print Settings Sync Error', e); }
    return saved;
  }

  downloadBackup() {
    alert("In this frontend-only simulation, database backup is handled via Supabase dashboard.");
  }
}
