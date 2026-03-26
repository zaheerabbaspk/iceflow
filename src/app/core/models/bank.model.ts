export interface Bank {
  id: string;
  name: string;
  acc_no: string;
}

export interface BankEntry {
  date: string;
  ref: string;
  desc: string;
  deposit: number;
  withdrawal: number;
}

export interface BankLedgerSummary {
  bank: Bank;
  opening_balance: number;
  available_balance: number;
  entries: BankEntry[];
}
