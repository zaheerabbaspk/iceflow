/**
 * Topbar Component
 * Replaces: header.php top navigation bar
 *
 * Preserves legacy UI: User info, role badge, and logout button
 */

import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonHeader, IonToolbar, IonButtons, IonButton, IonIcon, IonAvatar, IonLabel, IonBadge, IonMenuButton, IonTitle, MenuController } from '@ionic/angular/standalone';
import { AuthService } from '../../../core/services/auth.service';
import { User } from '../../../core/models/user.model';
import { Observable } from 'rxjs';
import { addIcons } from 'ionicons';
import { logOutOutline, personCircleOutline, person, chevronDownOutline, 
  gridOutline, cubeOutline, peopleOutline, businessOutline, 
  pricetagsOutline, walletOutline, documentTextOutline, 
  arrowDownCircleOutline, arrowUpCircleOutline, cardOutline, 
  cartOutline, addCircleOutline, returnDownBackOutline, 
  listOutline, trendingUpOutline, layersOutline, cashOutline, 
  shieldCheckmarkOutline, barChartOutline, settingsOutline, 
  cloudDownloadOutline } from 'ionicons/icons';
import { NavService } from '../../../core/services/nav.service';
import { MenuItem } from '../../models/menu-item.model';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-topbar',
  standalone: true,
  imports: [
    CommonModule,
    IonHeader, IonToolbar, IonButtons, IonButton, IonIcon, IonAvatar, IonLabel, IonBadge, IonMenuButton, IonTitle,
    RouterModule
  ],
  templateUrl: './topbar.component.html',
  styleUrls: ['./topbar.component.scss']
})
export class TopbarComponent {
  
  currentUser$: Observable<User | null>;
  menuItems: MenuItem[];

  constructor(
    private authService: AuthService, 
    private navService: NavService,
    private menuCtrl: MenuController
  ) {
    this.currentUser$ = this.authService.currentUser$;
    this.menuItems = this.navService.getMenuItems();
    addIcons({ 
      logOutOutline, personCircleOutline, person, chevronDownOutline,
      gridOutline, cubeOutline, peopleOutline, businessOutline, 
      pricetagsOutline, walletOutline, documentTextOutline, 
      arrowDownCircleOutline, arrowUpCircleOutline, cardOutline, 
      cartOutline, addCircleOutline, returnDownBackOutline, 
      listOutline, trendingUpOutline, layersOutline, cashOutline, 
      shieldCheckmarkOutline, barChartOutline, settingsOutline, 
      cloudDownloadOutline 
    });
  }

  toggleSidebar() {
    this.menuCtrl.toggle();
  }

  onLogout() {
    this.authService.logout();
  }
}
