import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { Observable, from, map } from 'rxjs';
import { Bank, BankLedgerSummary, BankEntry } from '../models/bank.model';

@Injectable({
  providedIn: 'root'
})
export class BankService {
  constructor(private supabaseService: SupabaseService) {}

  getBanks(): Observable<Bank[]> {
    return from(
      this.supabaseService.supabase
        .from('bank_accounts')
        .select('id, name:account_name, acc_no:account_number')
    ).pipe(
      map(res => res.data || [])
    ) as Observable<Bank[]>;
  }

  getLedger(bankId: string, fromDate: string, toDate: string): Observable<BankLedgerSummary> {
    return from(this.fetchLedgerData(bankId, fromDate, toDate));
  }

  private async fetchLedgerData(bankId: string, fromDate: string, toDate: string): Promise<BankLedgerSummary> {
    const supabase = this.supabaseService.supabase;

    // 1. Fetch Bank Details
    const { data: bankData } = await supabase
      .from('bank_accounts')
      .select('id, name:account_name, acc_no:account_number, initial_balance')
      .eq('id', bankId)
      .single();

    const bank: Bank = bankData || { id: bankId, name: 'Unknown', acc_no: '-' };
    const initial_bal = bankData?.initial_balance || 0;

    // 2. Fetch all entries to calculate current/available balance
    const { data: allEntries } = await supabase
      .from('bank_ledger')
      .select('date, description, debit, credit')
      .eq('bank_id', bankId) // Assuming we add bank_id column
      .order('date', { ascending: true });

    const entries = allEntries || [];
    
    // 3. Calculate Opening Balance (before fromDate)
    const before = entries.filter(e => e.date < fromDate);
    const opening_balance = initial_bal + before.reduce((sum, e) => sum + (e.debit || 0) - (e.credit || 0), 0);

    // 4. Calculate Available Balance (all up to today)
    const available_balance = initial_bal + entries.reduce((sum, e) => sum + (e.debit || 0) - (e.credit || 0), 0);

    // 5. Filter current entries
    const current_entries = entries
      .filter(e => e.date >= fromDate && e.date <= toDate)
      .map(e => ({
        date: e.date,
        ref: 'REF-', // Placeholder
        desc: e.description,
        deposit: e.debit || 0,
        withdrawal: e.credit || 0
      }));

    return {
      bank,
      opening_balance,
      available_balance,
      entries: current_entries
    };
  }

  async addEntry(entry: {
    bank_id: string; // ID instead of Name
    date: string;
    description: string;
    debit?: number;
    credit?: number;
    voucher_id?: number;
  }) {
    const { error } = await this.supabaseService.supabase
      .from('bank_ledger')
      .insert(entry);
    
    if (error) console.error('Supabase Sync Error (Bank Ledger):', error);
  }

  async deleteEntryByVoucherId(voucherId: number): Promise<void> {
    const { error } = await this.supabaseService.supabase
      .from('bank_ledger')
      .delete()
      .eq('voucher_id', voucherId);
    if (error) console.error('Supabase Delete Error (Bank Ledger):', error);
  }
}
