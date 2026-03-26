import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { IonContent, IonSpinner } from '@ionic/angular/standalone';
import { DashboardService, DashboardSummary } from '../../core/services/dashboard.service';
import { AuthService } from '../../core/services/auth.service';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { addIcons } from 'ionicons';
import { trendingUp, wallet, business, cube, warning, cash, person, logOut, statsChart, library, barChart, people, pieChart, analytics } from 'ionicons/icons';
import { User } from '../../core/models/user.model';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, IonContent, IonSpinner],
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss']
})
export class DashboardPage implements OnInit {
  summary$!: Observable<DashboardSummary>;
  canSeeProfit: boolean = true;

  constructor(
    private dashboardService: DashboardService,
    private authService: AuthService
  ) {
    addIcons({ 
      trendingUp, wallet, business, cube, 
      warning, cash, person, logOut, 
      statsChart, library, 
      barChart, people, pieChart, analytics
    });
  }

  ngOnInit() {
    this.canSeeProfit = this.authService.hasPermission('net_profit');
    this.summary$ = this.dashboardService.getSummary().pipe(
      map(res => res.data)
    );
  }

  getRotation(value: number, max: number): number {
    const percentage = Math.min(Math.max(value / max, 0), 1);
    return (percentage * 180) - 90;
  }
}
