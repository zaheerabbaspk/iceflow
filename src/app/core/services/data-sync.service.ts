import { Injectable } from '@angular/core';
import { SupabaseService } from './supabase.service';
import { OnlineStatusService } from './online-status.service';
import { SyncableEntity } from '../models/sync.model';
import { StorageService } from './storage.service';
import { BehaviorSubject } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class DataSyncService {
  private syncingSubject = new BehaviorSubject<boolean>(false);
  public isSyncing$ = this.syncingSubject.asObservable();

  private pendingCountSubject = new BehaviorSubject<number>(0);
  public pendingCount$ = this.pendingCountSubject.asObservable();

  constructor(
    private supabase: SupabaseService,
    private onlineStatus: OnlineStatusService,
    private storage: StorageService
  ) {
    // Attempt sync on start if online
    if (this.onlineStatus.isOnline) {
      this.syncAll();
    }

    // Auto-sync when coming online
    this.onlineStatus.isOnline$.subscribe(online => {
      if (online) {
        this.syncAll();
      }
    });

    // Initial count
    this.updatePendingCount();
  }

  /**
   * Generates a unique local ID
   */
  private generateLocalId(): string {
    return 'local_' + Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  }

  /**
   * Generic save/update with offline-first approach
   */
  async saveOfflineFirst<T extends SyncableEntity>(tableName: string, storageKey: string, data: T): Promise<T> {
    const isOnline = this.onlineStatus.isOnline;
    const now = new Date().toISOString();

    if (!data.localId) {
      data.localId = this.generateLocalId();
      data.createdAt = now;
      data.actionType = 'create';
    } else {
      data.actionType = data.serverId ? 'update' : 'create';
    }
    
    data.updatedAt = now;
    data.pendingSync = true;

    // Save locally first
    const savedLocally = this.storage.saveByLocalId(storageKey, data as T & { localId: string });
    this.updatePendingCount();

    if (isOnline) {
      // Try to sync immediately if online
      this.syncItem(tableName, storageKey, savedLocally);
    }

    return savedLocally;
  }

  /**
   * Generic delete with offline-first approach
   */
  async deleteOfflineFirst(tableName: string, storageKey: string, localId: string): Promise<void> {
    const item = this.storage.getByLocalId<SyncableEntity>(storageKey, localId);
    if (!item) return;

    if (!item.serverId) {
      // Never synced, just remove locally
      this.storage.deleteByLocalId(storageKey, localId);
      this.updatePendingCount();
      return;
    }

    // Mark as pending delete
    item.pendingSync = true;
    item.actionType = 'delete';
    item.updatedAt = new Date().toISOString();
    
    this.storage.saveByLocalId(storageKey, item as SyncableEntity & { localId: string });
    this.updatePendingCount();

    if (this.onlineStatus.isOnline) {
      this.syncItem(tableName, storageKey, item);
    }
  }

  /**
   * Mapping for entities that have child rows in separate tables
   */
  private readonly childTableMap: { [key: string]: { table: string, fk: string, property: string } } = {
    'vouchers': { table: 'voucher_rows', fk: 'voucher_id', property: 'rows' },
    'sales_main': { table: 'sales_items', fk: 'sale_id', property: 'items' },
    'purchase_main': { table: 'purchase_items', fk: 'purchase_id', property: 'items' },
    'purchase_returns': { table: 'purchase_return_items', fk: 'return_id', property: 'items' }
  };

  /**
   * Mapping for localStorage keys to exact Supabase table names.
   * e.g. 'iceflow_sales' strips down to 'sales', which translates to 'sales_main'
   */
  private readonly tableNameMap: { [key: string]: string } = {
    'sales': 'sales_main',
    'sales_main': 'sales_main',
    'purchases': 'purchase_main',
    'purchase_main': 'purchase_main',
    'customer_ledger': 'ledger_records',
    'supplier_ledger': 'supplier_ledger',
    'customers': 'customers',
    'suppliers': 'suppliers'
  };

  /**
   * Sync a single item to Supabase
   */
  async syncItem(tableName: string, storageKey: string, item: SyncableEntity): Promise<boolean> {
    if (!item.localId) return false;
    try {
      console.log(`[SyncEngine] Starting sync for item [${tableName}] ID: ${item.localId} | Action: ${item.actionType || 'create'}`);
      
      // Classify the entity being synchronized for explicit debugging
      let detectedType = 'Unknown';
      if (tableName === 'sales_main') detectedType = 'Sale Header';
      else if (tableName === 'purchase_main') detectedType = 'Purchase Header';
      else if (tableName === 'ledger_records') detectedType = 'Customer Ledger Record';
      else if (tableName === 'supplier_ledger') detectedType = 'Supplier Ledger Record';
      
      console.log(`[SyncEngine] Classified Payload as: ${detectedType}`);

      if (item.actionType === 'delete') {
        if (item.serverId) {
          // 0. Handle cascading deletes for child tables before deleting parent
          const childConfig = this.childTableMap[tableName];
          if (childConfig) {
            console.log(`[SyncEngine] 🧹 Cleaning up child rows from ${childConfig.table} (FK: ${childConfig.fk} = ${item.serverId})`);
            const { error: childDelError } = await this.supabase.supabase
              .from(childConfig.table)
              .delete()
              .eq(childConfig.fk, item.serverId);
            if (childDelError) {
              console.warn(`[SyncEngine] ⚠️ Warning: Failed to clean up children for ${tableName} ${item.serverId}:`, childDelError.message);
              // We continue because the parent delete might still work or child rows might already be gone
            }
          }

          // 1. Delete the parent record
          const { error } = await this.supabase.supabase
            .from(tableName)
            .delete()
            .eq('id', item.serverId);
          if (error) throw error;
        }
        this.storage.deleteByLocalId(storageKey, item.localId);
        console.log(`[SyncEngine] ✅ Successfully deleted item [${tableName}] ID: ${item.localId}`);
      } else {
        // Create or Update Parent
        let childConfig = this.childTableMap[tableName]; // Existing child config lookup, now mutable
        const payload: any = { ...item };
        
        // Extract children if any
        let children: any[] = [];

        // Special handling for sales_main and purchase_main to prevent ledger records from being synced as items
        if (tableName === 'sales_main' && payload.items) {
          // Prevent accidental mixing of ledger records into sales items array
          const validItems = payload.items.filter((i: any) => i.debit === undefined && i.credit === undefined && i.customer_name === undefined);
          const invalidItems = payload.items.filter((i: any) => i.debit !== undefined || i.credit !== undefined || i.customer_name !== undefined);
          
          if (invalidItems.length > 0) {
            console.warn(`[SyncEngine] 🛡️ Shield Blocked ${invalidItems.length} ledger-style records from intertwining into sales_items!`);
          }
          
          children = [...validItems];
          delete payload.items; // Remove from parent payload
          childConfig = { table: 'sales_items', fk: 'sale_id', property: 'items' }; // Re-assign childConfig for this case
        } else if (tableName === 'purchase_main' && payload.items) {
          const validItems = payload.items.filter((i: any) => i.debit === undefined && i.credit === undefined && i.customer_name === undefined);
          const invalidItems = payload.items.filter((i: any) => i.debit !== undefined || i.credit !== undefined || i.customer_name !== undefined);

          if (invalidItems.length > 0) {
            console.warn(`[SyncEngine] 🛡️ Shield Blocked ${invalidItems.length} ledger-style records from intertwining into purchase_items!`);
          }

          children = [...validItems];
          delete payload.items; // Remove from parent payload
          childConfig = { table: 'purchase_items', fk: 'purchase_id', property: 'items' }; // Re-assign childConfig for this case
        } else if (childConfig && Array.isArray(payload[childConfig.property])) { // Original generic child extraction
          children = payload[childConfig.property];
          delete payload[childConfig.property]; // Don't send children in parent upsert
        }

        // Clean metadata completely before sending to Supabase
        delete payload.localId;
        delete payload.pendingSync;
        delete payload.actionType;
        delete payload.serverId;
        delete payload.createdAt;
        delete payload.updatedAt;
        
        // Remove locally calculated or UI-only properties that don't belong in the remote schema
        if (tableName === 'sales_main') {
          delete payload.old_ledger;
        }
        if (tableName === 'purchase_main') {
          delete payload.edit_id;
          delete payload.item_summary;
        }
        if (tableName === 'ledger_records' || tableName === 'supplier_ledger') {
          // Strict Allowlist: Only map columns that definitively exist on Supabase
          const allowedProps = [
             'customer_name',
             'supplier_name',
             'date',
             'description',
             'debit',
             'credit',
             'qty',
             'rate',
             'sale_id',
             'purchase_id',
             'bill_no',
             'id'
          ];
          
          for (const key of Object.keys(payload)) {
             if (!allowedProps.includes(key)) {
                delete payload[key];
             }
          }

          // Just in case it sneaks in as a string timestamp
          // if payload.id is extremely large we probably shouldn't send it to an INT4 Serial
          if (typeof payload.id === 'number' && payload.id > 2147483647) {
             delete payload.id;
          }
        }

        // Special Mapping for Vouchers Parent Table (Derive type on load instead of sending to DB)
        if (tableName === 'vouchers') {
          delete payload.type;
          delete payload.voucher_type;
        }

        // Special Mapping for Purchase Main Table (Exclude local-only fields)
        if (tableName === 'purchase_main') {
          delete payload.is_total_percent;
          delete payload.item_summary;
        }

        // Special Mapping for Purchase Returns Table
        if (tableName === 'purchase_returns') {
          delete payload.is_adj_percent;
        }

        let parentData;
        let parentError;

        let isInsert = item.actionType === 'create' || !item.serverId;

        // Proactive duplicate detection by identifiers (invoice_no, voucher_number, or bill_no)
        if (isInsert) {
          let lookupField = '';
          let lookupValue = '';

          if (payload.invoice_no) { lookupField = 'invoice_no'; lookupValue = payload.invoice_no; }
          else if (payload.voucher_number) { lookupField = 'voucher_number'; lookupValue = payload.voucher_number; }
          else if (payload.return_no) { lookupField = 'return_no'; lookupValue = payload.return_no; }
          else if (payload.item_name && tableName === 'products') {
            lookupField = 'item_name';
            lookupValue = payload.item_name;
          }
          else if (payload.bill_no && (tableName === 'ledger_records' || tableName === 'supplier_ledger')) { 
            lookupField = 'bill_no'; 
            lookupValue = payload.bill_no; 
          }

          if (lookupField && lookupValue) {
            const { data: existing, error: existErr } = await this.supabase.supabase
              .from(tableName)
              .select('id')
              .eq(lookupField, lookupValue)
              .limit(1);

            if (!existErr && existing && existing.length > 0) {
              console.log(`[SyncEngine] ⚠️ Duplicate detected for ${lookupField} ${lookupValue}. Converting INSERT to UPDATE.`);
              item.serverId = existing[0].id;
              isInsert = false;
            }
          }
        }

        if (isInsert) {
          // Explicit INSERT logic for new records
          delete payload.id; // Ensure Supabase auto-generates the database ID
          const res = await this.supabase.supabase
            .from(tableName)
            .insert(payload)
            .select()
            .single();
          parentData = res.data;
          parentError = res.error;
          
          // Reactive duplicate fallback (Postgres unique violation code 23505)
          if (parentError && parentError.code === '23505') {
            let fallbackField = '';
            let fallbackValue = '';

            if (payload.invoice_no) { fallbackField = 'invoice_no'; fallbackValue = payload.invoice_no; }
            else if (tableName === 'products' && payload.item_name) { fallbackField = 'item_name'; fallbackValue = payload.item_name; }

            if (fallbackField && fallbackValue) {
              console.log(`[SyncEngine] ⚠️ Constraint violation on insert for ${fallbackField} ${fallbackValue}. Re-attempting as UPDATE.`);
              const { data: existing } = await this.supabase.supabase
                .from(tableName)
                .select('id')
                .eq(fallbackField, fallbackValue)
                .limit(1);
              if (existing && existing.length > 0) {
                item.serverId = existing[0].id;
                payload.id = existing[0].id;
                const updateRes = await this.supabase.supabase
                  .from(tableName)
                  .update(payload)
                  .eq('id', item.serverId)
                  .select()
                  .single();
                parentData = updateRes.data;
                parentError = updateRes.error;
              }
            }
          }
        } else {
          // Explicit UPDATE logic for existing records
          payload.id = item.serverId; // Map the tracked server ID
          const res = await this.supabase.supabase
            .from(tableName)
            .update(payload)
            .eq('id', item.serverId)
            .select()
            .single();
          parentData = res.data;
          parentError = res.error;
        }

        if (parentError) throw parentError;

        // Sync Children if applicable
        if (childConfig && children.length > 0) {
          // If update, delete old children first to prevent partial updates (or use more complex logic)
          // For simplicity in this offline-first MVP, we'll replace children
          await this.supabase.supabase.from(childConfig.table).delete().eq(childConfig.fk, parentData.id);
          
          const childrenToSave = children.map(child => {
            const mappedChild = {
              ...child,
              [childConfig.fk]: parentData.id
            };
            
            // Explicit table mapping for Supabase schema compatibility
            if (mappedChild.desc !== undefined) {
              mappedChild.desc_text = mappedChild.desc;
              delete mappedChild.desc;
            }
            // Ensure ID is generated dynamically for array rows
            delete mappedChild.id;

            // Map amount to debit/credit for voucher rows if necessary
            if (childConfig.table === 'voucher_rows') {
              const vNum = parentData.voucher_number || '';
              const isReceipt = vNum.startsWith('CR') || vNum.startsWith('BR');
              const isPayment = vNum.startsWith('CP') || vNum.startsWith('BP');

              if (mappedChild.amount !== undefined) {
                if (isReceipt) {
                  mappedChild.credit = mappedChild.amount;
                  mappedChild.debit = 0;
                } else if (isPayment) {
                  mappedChild.debit = mappedChild.amount;
                  mappedChild.credit = 0;
                }
                delete mappedChild.amount; // Remove invalid column
              }
              delete mappedChild.ref_no; // ref_no is also not in schema cache

              // Sanitize chq_date for PostgreSQL compatibility (empty string to null)
              if (mappedChild.chq_date === "") {
                mappedChild.chq_date = null;
              }
            }

            // Sanitize purchase_items children (remove local-only fields)
            if (childConfig.table === 'purchase_items') {
              delete mappedChild.is_percent;
              delete mappedChild.disc;
            }

            // Sanitize purchase_return_items children
            if (childConfig.table === 'purchase_return_items') {
              delete mappedChild.is_percent;
              delete mappedChild.disc;
            }

            return mappedChild;
          });

          const { error: childrenError } = await this.supabase.supabase
            .from(childConfig.table)
            .insert(childrenToSave);

          if (childrenError) throw childrenError;
        }

        // Update local item with server data
        item.serverId = parentData.id;
        item['id'] = parentData.id; // Keep both for compatibility
        item.pendingSync = false;
        item.actionType = null;
        
        this.storage.saveByLocalId(storageKey, item as SyncableEntity & { localId: string });
        console.log(`[SyncEngine] ✅ Successfully synced item [${tableName}] ID: ${item.localId}`);
      }
      
      this.updatePendingCount();
      return true;
    } catch (e: any) {
      console.error(`[SyncEngine] ❌ Error syncing ${tableName} item (ID: ${item.localId}):`, e.message || e);
      return false;
    }
  }

  /**
   * Find and sync all pending items across all known storage keys
   */
  async syncAll(): Promise<void> {
    if (this.syncingSubject.value) return;
    this.syncingSubject.next(true);

    console.log('[SyncEngine] =======================================');
    console.log('[SyncEngine] 🔄 Starting global sync process...');

    let totalPendingFound = 0;
    let totalSynced = 0;
    let totalFailed = 0;

    try {
      // For each key in localStorage that looks like an iceflow key
      for (let i = 0; i < localStorage.length; i++) {
        const rawKey = localStorage.key(i);
        if (rawKey && rawKey.startsWith('iceflow_')) {
          const strippedKey = rawKey.replace('iceflow_', '');
          const tableName = this.tableNameMap[strippedKey] || strippedKey;
          const items = this.storage.getAll<SyncableEntity>(rawKey);
          
          // Normalize and validate the array
          if (Array.isArray(items)) {
            const pending = items.filter(item => item.pendingSync === true);
            
            if (pending.length > 0) {
              console.log(`[SyncEngine] Found ${pending.length} pending items for table '${tableName}'`);
              totalPendingFound += pending.length;

              for (const item of pending) {
                const success = await this.syncItem(tableName, rawKey, item);
                if (success) {
                  totalSynced++;
                } else {
                  totalFailed++;
                }
              }
            }
          }
        }
      }
      
      console.log(`[SyncEngine] Sync cycle complete. Total found: ${totalPendingFound}, Synced: ${totalSynced}, Failed: ${totalFailed}`);
      console.log('[SyncEngine] =======================================');

    } catch (e: any) {
      console.error('[SyncEngine] 🚨 CRITICAL FLIGHT ERROR IN syncAll:', e.message || e);
    } finally {
      this.syncingSubject.next(false);
      this.updatePendingCount();
    }
  }

  private updatePendingCount() {
    let count = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('iceflow_')) {
        const items = this.storage.getAll<SyncableEntity>(key);
        if (Array.isArray(items)) {
          count += items.filter(item => item.pendingSync).length;
        }
      }
    }
    this.pendingCountSubject.next(count);
  }
}
