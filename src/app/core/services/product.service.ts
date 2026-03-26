/**
 * Product Service
 * Handles CRUD operations for products (both sale and purchase items).
 */

import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { StorageService } from './storage.service';
import { SupabaseService } from './supabase.service';
import { DataSyncService } from './data-sync.service';
import { Product, Unit } from '../models/product.model';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private readonly KEY = 'iceflow_products';
  private readonly UNITS_KEY = 'iceflow_units';

  private productsSubject = new BehaviorSubject<Product[]>([]);
  public products$ = this.productsSubject.asObservable();

  constructor(
    private storage: StorageService,
    private supabase: SupabaseService,
    private dataSync: DataSyncService
  ) {
    // Initialize with local data first
    this.refreshLocal();
    
    // Subscribe to sync changes to refresh local UI
    this.dataSync.pendingCount$.subscribe(() => {
      this.refreshLocal();
    });
  }

  private refreshLocal() {
    this.productsSubject.next(this.getAll());
  }

  async loadFromSupabase() {
    try {
      const { data, error } = await this.supabase.supabase
        .from('products')
        .select('*');
        
      if (error) throw error;
      if (data) {
        // Transform Supabase data to local format if needed
        const products = data.map((p: any) => ({
          ...p,
          serverId: p.id,
          localId: p.localId || `local_${p.id}`,
          pendingSync: false,
          actionType: null
        }));
        this.storage.setAll(this.KEY, products);
        this.refreshLocal();
      }
    } catch (e) {
      console.error('Error loading products from Supabase', e);
    }
  }

  getAll(): Product[] {
    return this.storage.getAll<Product>(this.KEY).filter(p => p.actionType !== 'delete');
  }
  
  getSaleItems(): Product[] {
    return this.getAll().filter(p => p.item_type === 'sale');
  }

  getPurchaseItems(): Product[] {
    return this.getAll().filter(p => p.item_type === 'purchase');
  }

  getById(localId: string): Product | undefined {
    return this.storage.getByLocalId<Product>(this.KEY, localId);
  }

  async save(product: Product): Promise<Product> {
    const saved = await this.dataSync.saveOfflineFirst<Product>('products', this.KEY, product);
    this.refreshLocal();
    return saved;
  }

  async delete(localId: string): Promise<void> {
    await this.dataSync.deleteOfflineFirst('products', this.KEY, localId);
    this.refreshLocal();
  }

  // --- UNIT MANAGEMENT ---
  
  getAllUnits(): Unit[] {
    return this.storage.getAll<Unit>(this.UNITS_KEY);
  }

  saveUnit(unitName: string): Unit {
    const existing = this.getAllUnits().find(u => u.unit_name.toLowerCase() === unitName.toLowerCase());
    if (existing) return existing;
    
    return this.storage.save<Unit>(this.UNITS_KEY, { unit_name: unitName });
  }

  deleteUnit(unitName: string) {
    const units = this.getAllUnits();
    const unit = units.find(u => u.unit_name === unitName);
    if (unit && unit.id) {
      this.storage.delete(this.UNITS_KEY, unit.id);
    } else {
      // Fallback if no ID (for hardcoded or malformed data)
      const filtered = units.filter(u => u.unit_name !== unitName);
      this.storage.setAll(this.UNITS_KEY, filtered);
    }
  }
}
