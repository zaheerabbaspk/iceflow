import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { PurchaseReturnService } from '../../../core/services/purchase-return.service';
import { PurchaseReturn } from '../../../core/models/transaction.model';
import { addIcons } from 'ionicons';
import { listOutline, trashOutline, searchOutline, arrowUndoOutline, addOutline, hourglassOutline, refreshOutline, createOutline, cartOutline } from 'ionicons/icons';
import { AlertController } from '@ionic/angular';

@Component({
  selector: 'app-purchase-return-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './purchase-return-list.page.html'
})
export class PurchaseReturnListPage implements OnInit {
  returns: PurchaseReturn[] = [];
  searchTerm: string = '';
  
  // Date Filtering
  fromDate: string = '';
  toDate: string = '';

  constructor(
    private returnService: PurchaseReturnService,
    private alertCtrl: AlertController
  ) {
    addIcons({ listOutline, trashOutline, searchOutline, arrowUndoOutline, addOutline, hourglassOutline, refreshOutline, createOutline, cartOutline });
  }

  async ngOnInit() {
    await this.loadData();
  }

  async loadData() {
    await this.returnService.loadFromSupabase();
    this.returns = this.returnService.getAll();
    this.filterReturns();
  }

  filteredReturns: PurchaseReturn[] = [];

  filterReturns() {
    let filtered = [...this.returns];

    if (this.searchTerm) {
      const term = this.searchTerm.toLowerCase();
      filtered = filtered.filter(r => 
        r.return_no.toLowerCase().includes(term) || 
        r.supplier_name.toLowerCase().includes(term)
      );
    }

    if (this.fromDate) {
      filtered = filtered.filter(r => r.return_date >= this.fromDate);
    }

    if (this.toDate) {
      filtered = filtered.filter(r => r.return_date <= this.toDate);
    }

    this.filteredReturns = filtered.sort((a, b) => 
      new Date(b.return_date).getTime() - new Date(a.return_date).getTime()
    );
  }

  resetFilters() {
    this.searchTerm = '';
    this.fromDate = '';
    this.toDate = '';
    this.filterReturns();
  }

  async deleteReturn(localId: string | undefined) {
    if (!localId) return;
    const alert = await this.alertCtrl.create({
      header: 'Confirm Delete',
      message: 'Are you sure you want to delete this return record?',
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        { 
          text: 'Delete', 
          role: 'destructive',
          handler: async () => {
            await this.returnService.delete(localId);
            this.loadData();
          }
        }
      ]
    });
    await alert.present();
  }
}
