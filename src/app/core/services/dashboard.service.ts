import { Injectable } from '@angular/core';
import { Observable, from } from 'rxjs';
import { SupabaseService } from './supabase.service';

export interface DashboardSummary {
  debtors: number;
  creditors: number;
  sales_month: number;
  net_profit: number;
  cash_in_hand: number;
  cash_at_bank: number;
  stock_items: number;
  liabilities: number;
  equity: number;
}

export interface DashboardResponse {
  status: string;
  data: DashboardSummary;
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  constructor(private supabase: SupabaseService) { }

  getSummary(): Observable<DashboardResponse> {
    return from(this.fetchDashboardData());
  }

  private async fetchDashboardData(): Promise<DashboardResponse> {
    const sb = this.supabase.supabase;

    // ─── 1. TOTAL DEBTORS (sum of positive customer balances) ───
    const { data: customers } = await sb
      .from('customers')
      .select('balance');
    const debtors = (customers || []).reduce((sum: number, c: any) => {
      const bal = Number(c.balance) || 0;
      return sum + (bal > 0 ? bal : 0);
    }, 0);

    // ─── 2. TOTAL CREDITORS (sum of supplier balances) ───
    const { data: suppliers } = await sb
      .from('suppliers')
      .select('balance');
    const creditors = (suppliers || []).reduce((sum: number, s: any) => {
      const bal = Number(s.balance) || 0;
      return sum + (bal > 0 ? bal : 0);
    }, 0);

    // ─── 3. SALES THIS MONTH ───
    const now = new Date();
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const monthEnd = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    
    const { data: salesData } = await sb
      .from('sales_main')
      .select('gross_total')
      .gte('sale_date', monthStart)
      .lte('sale_date', monthEnd);
    const sales_month = (salesData || []).reduce((sum: number, s: any) => sum + (Number(s.gross_total) || 0), 0);

    // ─── 4. NET PROFIT (sales - (purchases - returns) - expenses) ───
    
    // A. Purchases this month
    const { data: purchaseData, error: pErr } = await sb
      .from('purchase_main')
      .select('total_amount')
      .gte('purchase_date', monthStart)
      .lte('purchase_date', monthEnd);
    if (pErr) console.error('Dashboard Sync Error (Purchases):', pErr);
    const purchases_month = (purchaseData || []).reduce((sum: number, p: any) => sum + (Number(p.total_amount) || 0), 0);

    // B. Purchase Returns this month
    const { data: returnData, error: rErr } = await sb
      .from('purchase_returns')
      .select('gross_return') // Fixed: was total_amount
      .gte('return_date', monthStart)
      .lte('return_date', monthEnd);
    if (rErr) console.error('Dashboard Sync Error (Returns):', rErr);
    const returns_month = (returnData || []).reduce((sum: number, r: any) => sum + (Number(r.gross_return) || 0), 0);

    // C. Expenses this month
    const { data: expenseAccounts } = await sb.from('expense_accounts').select('account_name');
    const expenseNames = (expenseAccounts || []).map((a: any) => a.account_name);
    const commonExpenses = ['Electricity', 'Fuel', 'Maintenance', 'Rent', 'Salaries', 'Others'];
    const allExpenseNames = Array.from(new Set([...expenseNames, ...commonExpenses]));

    const { data: voucherRows, error: vErr } = await sb
      .from('voucher_rows')
      .select('debit, credit, account, vouchers!inner(date)')
      .in('account', allExpenseNames)
      .gte('vouchers.date', monthStart)
      .lte('vouchers.date', monthEnd);
    if (vErr) console.error('Dashboard Sync Error (VoucherRows):', vErr);

    const expenses_month = (voucherRows || []).reduce((sum: number, r: any) => {
      return sum + (Number(r.debit) || 0) - (Number(r.credit) || 0);
    }, 0);

    const net_profit = (sales_month || 0) - ((purchases_month || 0) - (returns_month || 0)) - (expenses_month || 0);
    
    console.log(`[DashboardCompute] Sales: ${sales_month}, Purchases: ${purchases_month}, Returns: ${returns_month}, Expenses: ${expenses_month} => Net: ${net_profit}`);

    // ─── 5. CASH IN HAND (bank_accounts where name like cash) ───
    const { data: bankAccounts } = await sb
      .from('bank_accounts')
      .select('id, account_name, initial_balance');
    
    let cash_in_hand = 0;
    let cash_at_bank = 0;
    
    for (const bank of (bankAccounts || [])) {
      const { data: ledgerEntries } = await sb
        .from('bank_ledger')
        .select('debit, credit')
        .eq('bank_id', bank.id);
      
      const ledgerBalance = (ledgerEntries || []).reduce((sum: number, e: any) => {
        return sum + (Number(e.debit) || 0) - (Number(e.credit) || 0);
      }, 0);
      
      const totalBalance = (Number(bank.initial_balance) || 0) + ledgerBalance;
      
      if ((bank.account_name || '').toLowerCase().includes('cash')) {
        cash_in_hand += totalBalance;
      } else {
        cash_at_bank += totalBalance;
      }
    }

    // ─── 6. STOCK ITEMS (count of products) ───
    const { count: stockCount } = await sb
      .from('products')
      .select('*', { count: 'exact', head: true });
    const stock_items = stockCount || 0;

    // ─── 7. LIABILITIES (total creditors = suppliers with balance owed) ───
    const liabilities = creditors;

    // ─── 8. OWNER EQUITY (total assets - liabilities) ───
    const totalAssets = cash_in_hand + cash_at_bank + debtors;
    const equity = totalAssets - liabilities;

    return {
      status: 'success',
      data: {
        debtors,
        creditors,
        sales_month,
        net_profit,
        cash_in_hand,
        cash_at_bank,
        stock_items,
        liabilities,
        equity
      }
    };
  }
}
