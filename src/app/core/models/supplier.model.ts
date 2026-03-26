import { SyncableEntity } from './sync.model';

export interface Supplier extends SyncableEntity {
  id?: number;
  supplier_name: string;
  contact_person: string;
  mobile: string;
  expense_category: 'Raw Material' | 'Electricity' | 'Maintenance' | 'Fuel' | 'Others' | string;
  opening_balance: number;
  balance?: number;
  address: string;
}
