/**
 * App Component
 * Root component with topbar + sidebar menu layout
 * Matches PHP header.php structure
 */

import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonApp, IonRouterOutlet, IonMenu, IonContent, MenuController } from '@ionic/angular/standalone';
import { SidebarComponent } from './shared/components/sidebar/sidebar.component';
import { AuthService } from './core/services/auth.service';
import { SeedDataService } from './core/services/seed-data.service';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { User } from './core/models/user.model';
import { Router, RouterModule } from '@angular/router';
import { OnlineStatusService } from './core/services/online-status.service';
import { DataSyncService } from './core/services/data-sync.service';
import { addIcons } from 'ionicons';
import { 
  gridOutline, 
  peopleOutline, 
  statsChartOutline, 
  settingsOutline, 
  logOutOutline,
  menuOutline,
  closeOutline,
  personOutline,
  bookOutline,
  trendingUpOutline,
  medalOutline,
  walletOutline,
  cartOutline,
  removeCircleOutline,
  buildOutline,
  cashOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-root',
  templateUrl: 'app.component.html',
  styleUrls: ['app.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    IonApp,
    IonRouterOutlet,
    IonMenu,
    IonContent,
    SidebarComponent
  ],
})
export class AppComponent implements OnInit {
  isLoggedIn$: Observable<boolean>;
  currentUser$: Observable<User | null>;
  isOnline$: Observable<boolean>;
  pendingCount$: Observable<number>;
  isSyncing$: Observable<boolean>;

  constructor(
    private authService: AuthService,
    private seedDataService: SeedDataService,
    private menuCtrl: MenuController,
    private router: Router,
    public onlineStatus: OnlineStatusService,
    public dataSync: DataSyncService
  ) {
    this.isOnline$ = this.onlineStatus.isOnline$;
    this.pendingCount$ = this.dataSync.pendingCount$;
    this.isSyncing$ = this.dataSync.isSyncing$;
    this.isLoggedIn$ = this.authService.currentUser$.pipe(
      map(user => !!user)
    );
    this.currentUser$ = this.authService.currentUser$;
    
    addIcons({ 
      gridOutline, 
      peopleOutline, 
      statsChartOutline, 
      settingsOutline, 
      logOutOutline,
      menuOutline,
      closeOutline,
      personOutline,
      bookOutline,
      trendingUpOutline,
      medalOutline,
      walletOutline,
      cartOutline,
      removeCircleOutline,
      buildOutline,
      cashOutline
    });
  }

  ngOnInit(): void {
    // Initialize seed data on first app load
    this.seedDataService.initialize();
  }

  toggleSidebar(): void {
    this.menuCtrl.toggle();
  }

  logout(): void {
    this.authService.logout();
  }
}
