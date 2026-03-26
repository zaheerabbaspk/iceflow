import { SyncableEntity } from './sync.model';

export interface Customer extends SyncableEntity {
  id?: number;
  name: string;           // unique
  owner_name: string;
  phone: string;
  zone: string;
  area: string;
  balance: number;
  opening_balance: number;
  username?: string;
  password?: string;
}
