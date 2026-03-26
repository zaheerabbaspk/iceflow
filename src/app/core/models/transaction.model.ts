export interface SaleItem {
  id?: number | string;
  name: string;
  desc?: string;
  qty: number;
  rate: number;
  disc?: number;
  is_perc?: boolean;
  total: number;
  quota_rate?: number;
  market_rate?: number;
}

import { SyncMetadata } from './sync.model';

export interface Sale extends SyncMetadata {
  id?: number;
  invoice_no?: string;
  manual_ref?: string;
  customer_name: string;
  sale_date?: string;
  gross_total: number;
  total_discount?: number;
  is_perc_total?: boolean;
  cash_paid: number;
  old_ledger?: number;
  remarks?: string;
  items: SaleItem[];
  created_at?: string;
}

export interface PurchaseItem {
  name: string;
  desc?: string;
  qty: number;
  rate: number;
  disc?: number;
  is_percent?: boolean;
  total: number;
}

export interface Purchase extends SyncMetadata {
  id?: number;
  edit_id?: number | string;
  invoice_no: string;
  supplier_name: string;
  purchase_date: string;
  bill_no: string;
  total_amount: number;
  discount: number;
  is_total_percent?: boolean;
  cash_paid: number;
  remarks?: string;
  items: PurchaseItem[];
  total_qty?: number;
  item_summary?: string;
}

export interface PurchaseReturnItem {
  name: string;
  desc?: string;
  qty: number;
  rate: number;
  disc?: number;
  is_percent?: boolean;
  total: number;
}

export interface PurchaseReturn extends SyncMetadata {
  id?: number;
  return_no: string;
  supplier_name: string;
  return_date: string;
  ref_bill_no?: string;
  gross_return: number;
  adj_amount: number;
  is_adj_percent?: boolean;
  cash_received: number;
  remarks?: string;
  items: PurchaseReturnItem[];
}
