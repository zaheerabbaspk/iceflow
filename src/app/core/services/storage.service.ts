/**
 * Generic Storage Service
 * A helper service to handle localStorage CRUD operations for any entity
 * Provides standard ID generation and entity caching
 */

import { Injectable } from '@angular/core';

export interface Entity {
  id?: number;
  [key: string]: any;
}

@Injectable({
  providedIn: 'root'
})
export class StorageService {

  constructor() {}

  /**
   * Retrieves all items from a localStorage key
   */
  getAll<T>(key: string): T[] {
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : [];
  }

  /**
   * Retrieves a single item by ID
   */
  getById<T extends Entity>(key: string, id: number): T | undefined {
    const items = this.getAll<T>(key);
    return items.find(item => item.id === id);
  }

  /**
   * Saves or updates an item in localStorage
   * If item has no ID, auto-generates one and appends
   */
  save<T extends Entity>(key: string, item: T): T {
    const items = this.getAll<T>(key);
    
    if (item.id) {
      // Update existing
      const index = items.findIndex(i => i.id === item.id);
      if (index !== -1) {
        items[index] = item;
      } else {
        items.push(item);
      }
    } else {
      // Create new
      item.id = this.generateId(items);
      items.push(item);
    }

    localStorage.setItem(key, JSON.stringify(items));
    return item;
  }

  /**
   * Deletes an item by ID
   */
  delete<T extends Entity>(key: string, id: number): T[] {
    const items = this.getAll<T>(key);
    const updated = items.filter(item => item.id !== id);
    localStorage.setItem(key, JSON.stringify(updated));
    return updated;
  }

  /**
   * Generates a unique, incrementing ID based on the existing max ID
   */
  private generateId(items: Entity[]): number {
    if (!items || items.length === 0) return 1;
    const maxId = Math.max(...items.map(i => i.id || 0));
    return maxId + 1;
  }

  /**
   * Saves or updates an item in localStorage by localId
   */
  saveByLocalId<T extends { localId?: string, [key: string]: any }>(key: string, item: T): T {
    const items = this.getAll<T>(key);
    const index = items.findIndex(i => i.localId === item.localId);
    
    if (index !== -1) {
      items[index] = item;
    } else {
      items.push(item);
    }

    localStorage.setItem(key, JSON.stringify(items));
    return item;
  }

  /**
   * Retrieves a single item by localId
   */
  getByLocalId<T extends { localId?: string, [key: string]: any }>(key: string, localId: string): T | undefined {
    const items = this.getAll<T>(key);
    return items.find(item => item.localId === localId);
  }

  /**
   * Deletes an item by localId
   */
  deleteByLocalId<T extends { localId?: string, [key: string]: any }>(key: string, localId: string): T[] {
    const items = this.getAll<T>(key);
    const updated = items.filter(item => item.localId !== localId);
    localStorage.setItem(key, JSON.stringify(updated));
    return updated;
  }

  /**
   * Overwrites entire collection array for a given key
   */
  setAll<T>(key: string, items: T[]): void {
    localStorage.setItem(key, JSON.stringify(items));
  }
}
