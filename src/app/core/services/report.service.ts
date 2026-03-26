import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';
import { LedgerRecord, SupplierLedgerRecord } from '../models/settlement.model';
import { Observable, from, map, of } from 'rxjs';
import { SupabaseService } from './supabase.service';

export interface DailySummary {
  date: string;
  opening_balance: number;
  cash_in: number;
  cash_out: number;
  closing_balance: number;
  total_credit_sales: number;
  total_sales: number;
  sales_blocks: number;
  kpis: {
    total_revenue: number;
    cash_collected: number;
    credit_sales: number;
    total_items_sold: number;
    cash_percentage: number;
  };
  products: any[];
  expenses: any[];
  transactions: any[];
  // Expense Analysis fields
  totalExpense?: number;
  totalVouchers?: number;
  breakdown?: any[];
  // Customer Ranking fields
  totalUnitsSold?: number;
  totalRevenue?: number;
  activeCustomers?: number;
  topBuyer?: string;
  rankings?: any[];
}

export interface ExpenseAnalysis {
  date: string;
  cashInHand: number;
  totalExpense: number;
  totalVouchers: number;
  breakdown: any[];
}

export interface CustomerRanking {
  date: string;
  totalUnitsSold: number;
  totalRevenue: number;
  activeCustomers: number;
  topBuyer: string;
  rankings: any[];
}

export interface ProfitSummary {
  from: string;
  to: string;
  totalSales: number;
  totalPurchase: number;
  totalExpenses: number;
  operatingCosts: number;
  netProfit: number;
  expenseBreakdown: { label: string, value: number, color: string }[];
  weeklyTrends: { label: string, value: number }[];
}

@Injectable({ providedIn: 'root' })
export class ReportService {
  constructor(
    private storage: StorageService,
    private supabaseService: SupabaseService
  ) { }

  getDailySummary(date: string): Observable<{ data: DailySummary }> {
    return from(this.fetchDailySummaryFromSupabase(date)).pipe(
      map(summary => ({ data: summary }))
    );
  }

  private async fetchDailySummaryFromSupabase(date: string): Promise<DailySummary> {
    const supabase = this.supabaseService.supabase;

    // 1. Fetch "Cash in Hand" Account
    const { data: cashAccount } = await supabase
      .from('bank_accounts')
      .select('id, initial_balance')
      .eq('account_name', 'Cash in Hand')
      .single();
    
    const cashId = cashAccount?.id;
    const initialCash = cashAccount?.initial_balance || 0;

    // 2. Calculate Opening Balance (from bank_ledger before date)
    let openingBalance = initialCash;
    if (cashId) {
      const { data: preHistory } = await supabase
        .from('bank_ledger')
        .select('debit, credit')
        .eq('bank_id', cashId)
        .lt('date', date);
      
      if (preHistory) {
        openingBalance += preHistory.reduce((sum, r) => sum + (r.debit || 0) - (r.credit || 0), 0);
      }
    }

    // 3. Daily Ledger Activity
    const { data: dayTrx } = await supabase
      .from('ledger_records')
      .select('*')
      .eq('date', date);
    
    const records = dayTrx || [];
    let cashInFromLedger = 0;
    let creditSales = 0;
    let totalSales = 0;
    let totalItemsSold = 0;

    const transactions = records.map(r => {
      const desc = (r.description || '').toLowerCase();
      let type = '';
      let displayAmt = 0;
      let badge = '';

      if (r.debit > 0 && (desc.includes('sale') || desc.includes('inv'))) {
        type = 'Credit Sale';
        displayAmt = r.debit;
        creditSales += r.debit;
        badge = 'badge-out';
      } else if (r.credit > 0) {
        type = 'Cash In';
        displayAmt = r.credit;
        cashInFromLedger += r.credit;
        badge = 'badge-in';
      } else {
        type = 'Cash Out';
        displayAmt = r.debit;
        badge = 'badge-out';
      }

      if (r.credit > 0 && desc.includes('sale')) {
        totalSales += r.credit;
      }
      if (r.qty) totalItemsSold += r.qty;

      return {
        type,
        desc: r.description,
        amount: displayAmt,
        acc: r.customer_name,
        badge
      };
    });

    totalSales += creditSales;

    // 4. Daily Expenses (from vouchers involving expense accounts)
    const { data: expenseAccounts } = await supabase
      .from('expense_accounts')
      .select('account_name');
    
    const expenseNames = (expenseAccounts || []).map(a => a.account_name);

    const { data: vRows } = await supabase
      .from('voucher_rows')
      .select('*, vouchers!inner(date, voucher_number, type)')
      .eq('vouchers.date', date);
    
    let cashOut = 0;
    const expenses: any[] = [];
    
    if (vRows) {
        vRows.forEach((r: any) => {
            const isExpense = expenseNames.includes(r.account);
            if (isExpense || r.account_type === 'Expense') {
                const amt = r.amount || r.debit || 0;
                cashOut += amt;
                expenses.push({ account_name: r.account, amount: amt });
                transactions.push({
                    type: 'Cash Out',
                    desc: r.description || 'Expense',
                    amount: amt,
                    acc: r.account,
                    badge: 'badge-out'
                });
            }
        });
    }

    const closingBalance = (openingBalance + cashInFromLedger) - cashOut;

    // Product Breakdown
    const productMap = new Map();
    records.filter(r => r.qty && r.qty > 0).forEach(r => {
        const name = r.description.split(' - ')[1] || 'Ice Block';
        const existing = productMap.get(name) || { item_name: name, total_qty: 0, total_amount: 0 };
        existing.total_qty += r.qty;
        existing.total_amount += (r.credit || r.debit);
        productMap.set(name, existing);
    });

    return {
      date,
      opening_balance: openingBalance,
      cash_in: cashInFromLedger,
      cash_out: cashOut,
      closing_balance: closingBalance,
      total_credit_sales: creditSales,
      total_sales: totalSales,
      sales_blocks: totalItemsSold,
      kpis: {
        total_revenue: totalSales,
        cash_collected: cashInFromLedger,
        credit_sales: creditSales,
        total_items_sold: totalItemsSold,
        cash_percentage: totalSales > 0 ? Math.round((cashInFromLedger / totalSales) * 100) : 0
      },
      products: Array.from(productMap.values()),
      expenses,
      transactions
    };
  }

  getProfitSummary(fromDate: string, toDate: string): Observable<{ data: ProfitSummary }> {
    return from(this.fetchProfitSummaryFromSupabase(fromDate, toDate)).pipe(
      map(data => ({ data }))
    );
  }

  private async fetchProfitSummaryFromSupabase(fromDate: string, toDate: string): Promise<ProfitSummary> {
    const sb = this.supabaseService.supabase;
    
    // 1. Sales
    const { data: sales } = await sb.from('sales_main').select('gross_total').gte('sale_date', fromDate).lte('sale_date', toDate);
    const totalSales = (sales || []).reduce((sum, s) => sum + (Number(s.gross_total) || 0), 0);
    
    // 2. Purchases
    const { data: purchases } = await sb.from('purchase_main').select('total_amount').gte('purchase_date', fromDate).lte('purchase_date', toDate);
    const totalPurchase = (purchases || []).reduce((sum, p) => sum + (Number(p.total_amount) || 0), 0);
    
    // 3. Expenses (Voucher rows with expense accounts)
    const { data: expenseAccounts } = await sb.from('expense_accounts').select('account_name');
    const expenseNames = (expenseAccounts || []).map(a => a.account_name);
    const { data: vRows } = await sb.from('voucher_rows').select('debit, credit, vouchers!inner(date)').in('account', expenseNames).gte('vouchers.date', fromDate).lte('vouchers.date', toDate);
    const totalExp = (vRows || []).reduce((sum, r) => sum + (Number(r.debit) || 0) - (Number(r.credit) || 0), 0);

    const netProfit = totalSales - (totalPurchase + totalExp);

    return {
      from: fromDate, to: toDate,
      totalSales,
      totalPurchase,
      totalExpenses: totalPurchase + totalExp,
      operatingCosts: totalExp,
      netProfit,
      expenseBreakdown: [
        { label: 'Purchase', value: totalPurchase, color: '#3498db' },
        { label: 'Expenses', value: totalExp, color: '#f1c40f' },
        { label: 'Profit', value: Math.max(0, netProfit), color: '#27ae60' }
      ],
      weeklyTrends: [] // Can be expanded if needed
    };
  }

  getExpenseAnalysis(date: string): Observable<{ data: ExpenseAnalysis }> {
    return from(this.fetchExpenseAnalysisFromSupabase(date)).pipe(
      map(data => ({ data }))
    );
  }

  private async fetchExpenseAnalysisFromSupabase(date: string): Promise<ExpenseAnalysis> {
    const sb = this.supabaseService.supabase;
    
    // 1. Get Expense Accounts
    const { data: expenseAccounts } = await sb.from('expense_accounts').select('account_name');
    const expenseNames = (expenseAccounts || []).map(a => a.account_name);
    
    // 2. Fetch Voucher Rows
    const { data: vRows } = await sb.from('voucher_rows').select('account, description, debit, vouchers!inner(date)').in('account', expenseNames).eq('vouchers.date', date);
    
    const breakdown = (vRows || []).map(r => ({
      category: r.account,
      description: r.description || 'N/A',
      amount: Number(r.debit) || 0
    }));
    
    const totalExp = breakdown.reduce((sum, b) => sum + b.amount, 0);

    return {
      date,
      cashInHand: 0, // Should be fetched if needed, but often shown separately
      totalExpense: totalExp,
      totalVouchers: vRows?.length || 0,
      breakdown
    };
  }

  getCustomerRanking(date: string): Observable<{ data: CustomerRanking }> {
    return from(this.fetchCustomerRankingFromSupabase(date)).pipe(
      map(data => ({ data }))
    );
  }

  private async fetchCustomerRankingFromSupabase(date: string): Promise<CustomerRanking> {
    const sb = this.supabaseService.supabase;
    const { data: dayTrx } = await sb.from('ledger_records').select('customer_name, qty, credit, debit').eq('date', date).gt('qty', 0);
    
    const customerMap = new Map();
    let totalQty = 0;
    let totalRev = 0;

    (dayTrx || []).forEach(r => {
      const qty = Number(r.qty) || 0;
      const rev = (Number(r.credit) || 0) + (Number(r.debit) || 0);
      const existing = customerMap.get(r.customer_name) || { customer_name: r.customer_name, total_purchased: 0, billing_amount: 0, item_name: 'Ice Block' };
      existing.total_purchased += qty;
      existing.billing_amount += rev;
      totalQty += qty;
      totalRev += rev;
      customerMap.set(r.customer_name, existing);
    });

    const rankings = Array.from(customerMap.values()).sort((a: any, b: any) => b.total_purchased - a.total_purchased);

    return {
      date,
      totalUnitsSold: totalQty,
      totalRevenue: totalRev,
      activeCustomers: customerMap.size,
      topBuyer: rankings.length > 0 ? rankings[0].customer_name : 'N/A',
      rankings
    };
  }
}
