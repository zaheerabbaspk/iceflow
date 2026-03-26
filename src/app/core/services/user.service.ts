import { Injectable } from '@angular/core';
import { StorageService } from './storage.service';
import { User } from '../models/user.model';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from 'src/environments/environment';

@Injectable({ providedIn: 'root' })
export class UserService {
  private readonly KEY = 'iceflow_users';
  private supabase: SupabaseClient;

  constructor(private storage: StorageService) {
    this.supabase = createClient(environment.supabaseUrl, environment.supabaseKey);
  }

  getAll(): User[] {
    return this.storage.getAll<User>(this.KEY);
  }

  async loadFromSupabase(): Promise<User[]> {
    const { data, error } = await this.supabase.from('users').select('*');
    if (data && !error) {
      localStorage.setItem(this.KEY, JSON.stringify(data));
      return data;
    }
    return this.getAll();
  }

  async save(user: User): Promise<User> {
    const saved = this.storage.save<User>(this.KEY, user);
    try {
      // Use onConflict: 'username' to ensure we update existing users by their name
      await this.supabase.from('users').upsert({
        username: saved.username,
        password: (user as any).password || '1234',
        full_name: saved.full_name,
        role: saved.role,
        status: (saved as any).status || 'ACTIVE',
        permissions: saved.permissions || []
      }, { onConflict: 'username' });
    } catch (e) { console.error('User Sync Error', e); }
    return saved;
  }

  async delete(id: number): Promise<void> {
    this.storage.delete<User>(this.KEY, id);
    try {
      await this.supabase.from('users').delete().eq('id', id);
    } catch (e) { console.error('User Delete Sync Error', e); }
  }
}
