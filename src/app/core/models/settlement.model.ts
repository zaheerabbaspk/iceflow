export interface SettlementRateRequest {
  customer_name: string;
  from_date: string;
  to_date: string;
  manual_rate: number;
}

export interface LedgerRecord {
  id: number;
  customer_name: string;
  date: string;
  description: string;
  bill_no?: string;
  debit: number;
  credit: number;
  rate?: number;
  quota_rate?: number;
  market_rate?: number;
  qty?: number;
  total_price?: number;
  sale_id?: number;
}

export interface SupplierLedgerRecord {
  id: number;
  supplier_name: string;
  date: string;
  description: string;
  bill_no?: string;
  debit: number;
  credit: number;
  qty?: number;
  rate?: number;
  purchase_id?: number;
}

export interface Quota {
  id?: number;
  customer_name: string;
  dailyLimit: number;
  dealRate: number;
  securityAmount: number;
  securityStatus: 'Active' | 'Deactive';
  startDate: string;
  endDate: string;
}
