import { SyncMetadata } from './sync.model';

export interface Product extends SyncMetadata {
  id?: number;
  item_name: string;
  item_type: 'sale' | 'purchase';
  item_price: number;     // sale price
  purchase_rate: number;   // purchase price
  item_unit?: string;
  opening_stock?: number;
}

export interface Unit {
  id?: number;
  unit_name: string;
}
