export interface VoucherRow {
  account: string;
  description: string;
  amount: number;
  debit?: number;
  credit?: number;
  ref_no?: string;
  chq_no?: string;
  chq_date?: string;
}

import { SyncMetadata } from './sync.model';

export interface Voucher extends SyncMetadata {
  id?: number;
  date: string;
  voucher_number: string;
  bank_id?: string;
  total_amount?: number;
  rows: VoucherRow[];
}

export interface AccountOption {
  account_name: string;
  type: 'Customer' | 'Supplier' | 'Bank' | 'Expense' | 'Equity' | 'Partner';
}
