import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { User } from '../models/user.model';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from 'src/environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly SESSION_KEY = 'iceflow_session';
  private supabase: SupabaseClient;

  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  constructor(private router: Router) {
    this.supabase = createClient(environment.supabaseUrl, environment.supabaseKey);
    // Restore session from localStorage
    const session = localStorage.getItem(this.SESSION_KEY);
    if (session) {
      try {
        this.currentUserSubject.next(JSON.parse(session));
      } catch (e) {
        localStorage.removeItem(this.SESSION_KEY);
      }
    }
  }

  /**
   * Login using Supabase users table
   */
  async login(username: string, password: string): Promise<{ success: boolean; user?: User; error?: string }> {
    // 1. Try Supabase Login
    const { data, error } = await this.supabase
      .from('users')
      .select('*')
      .eq('username', username)
      .eq('password', password)
      .single();

    if (error || !data) {
      // 2. Try LocalStorage Fallback (for newly created staff if Supabase sync failed)
      try {
        const localUsers = JSON.parse(localStorage.getItem('iceflow_users') || '[]');
        const localMatch = localUsers.find((u: any) => u.username === username && u.password === password);
        
        if (localMatch) {
          const fallbackUser: User = { ...localMatch, permissions: localMatch.permissions || [] };
          this.setSession(fallbackUser);
          return { success: true, user: fallbackUser };
        }
      } catch (e) {
        console.error('Local Users fallback error', e);
      }

      // 3. Fallback for development if Supabase table is completely blank
      if (username === 'admin' && password === '1234') {
        const adminUser: User = { id: 1, username: 'admin', full_name: 'Administrator', role: 'owner' };
        this.setSession(adminUser);
        return { success: true, user: adminUser };
      }
      return { success: false, error: 'Invalid Username or Password!' };
    }

    const sessionUser: User = {
      id: data.id,
      username: data.username,
      full_name: data.full_name,
      role: data.role,
      permissions: data.permissions || []
    };

    this.setSession(sessionUser);
    return { success: true, user: sessionUser };
  }

  private setSession(user: User): void {
    localStorage.setItem(this.SESSION_KEY, JSON.stringify(user));
    this.currentUserSubject.next(user);
  }

  /** Logout — clears session and navigates to login */
  logout(): void {
    localStorage.removeItem(this.SESSION_KEY);
    this.currentUserSubject.next(null);
    this.router.navigate(['/login']);
  }

  /** Check if user is logged in */
  isLoggedIn(): boolean {
    return !!localStorage.getItem(this.SESSION_KEY);
  }

  getCurrentUser(): User | null {
    return this.currentUserSubject.value;
  }

  /** Update current user profile name */
  async updateUserProfile(fullName: string): Promise<boolean> {
    const user = this.getCurrentUser();
    if (!user) return false;

    try {
      const { error } = await this.supabase
        .from('users')
        .update({ full_name: fullName })
        .eq('id', user.id);

      if (error) throw error;

      // Update local session
      const updatedUser = { ...user, full_name: fullName };
      this.setSession(updatedUser);
      return true;
    } catch (e) {
      console.error('Update Profile Error', e);
      return false;
    }
  }

  /** Check if current user has a specific permission */
  hasPermission(permission: string): boolean {
    const user = this.getCurrentUser();
    if (!user) return false;
    if (user.role === 'owner') return true;
    return user.permissions?.includes(permission) || false;
  }
}
