/**
 * Zone Service
 * Handles CRUD operations for delivery zones.
 */

import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';
import { Zone } from '../models/zone.model';

@Injectable({ providedIn: 'root' })
export class ZoneService {
  private readonly KEY = 'iceflow_zones';

  constructor(private storage: StorageService) {}

  getAll(): Zone[] {
    return this.storage.getAll<Zone>(this.KEY);
  }

  getById(id: number): Zone | undefined {
    return this.storage.getById<Zone>(this.KEY, id);
  }

  save(zoneName: string): Zone {
    // Make sure we don't save duplicates
    const existing = this.getAll().find(z => z.zone_name.toLowerCase() === zoneName.toLowerCase());
    if (existing) return existing;

    const newZone: Zone = { zone_name: zoneName };
    return this.storage.save<Zone>(this.KEY, newZone);
  }

  delete(id: number): void {
    this.storage.delete<Zone>(this.KEY, id);
  }
}
