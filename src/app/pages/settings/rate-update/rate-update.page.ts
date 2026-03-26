import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { 
  IonContent, 
  IonHeader, 
  IonToolbar, 
  IonTitle, 
  IonButtons, 
  IonBackButton, 
  IonIcon 
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { arrowBackOutline, checkmarkCircleOutline, starOutline } from 'ionicons/icons';
import { ProductService } from '../../../core/services/product.service';
import { DailyRateService, DailyRate } from '../../../core/services/daily-rate.service';
import { Product } from '../../../core/models/product.model';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-rate-update',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule, 
    RouterModule, 
    IonContent, 
    IonHeader, 
    IonToolbar, 
    IonTitle, 
    IonButtons, 
    IonBackButton, 
    IonIcon
  ],
  templateUrl: './rate-update.page.html',
  styleUrls: ['./rate-update.page.scss']
})
export class RateUpdatePage implements OnInit {
  products: Product[] = [];
  activeIceProduct?: Product;
  newRate: number = undefined as any;
  displayDate: string = '';

  constructor(
    private productService: ProductService,
    private dailyRateService: DailyRateService
  ) {
    addIcons({ arrowBackOutline, checkmarkCircleOutline, starOutline });
    this.formatDate();
  }

  ngOnInit() {
    this.loadData();
  }

  loadData() {
    this.products = this.productService.getSaleItems();
    // Try to find "Ice" product, else take first
    this.activeIceProduct = this.products.find(p => p.item_name.toLowerCase().includes('ice')) || this.products[0];
    if (this.activeIceProduct) {
      this.newRate = this.activeIceProduct.item_price || undefined as any;
    }
  }

  onProductChange() {
    if (this.activeIceProduct) {
      this.newRate = this.activeIceProduct.item_price || 0;
    }
  }

  formatDate() {
    const today = new Date();
    const options: any = { day: 'numeric', month: 'long', year: 'numeric' };
    this.displayDate = today.toLocaleDateString('en-GB', options);
  }

  async updateRate() {
    if (!this.activeIceProduct) return;
    
    if (this.newRate < 0) {
      Swal.fire('Error', 'Price cannot be negative', 'error');
      return;
    }
    
    this.activeIceProduct.item_price = this.newRate;
    
    // 1. Update Product Price (Base Price)
    this.productService.save(this.activeIceProduct);
    
    // 2. Log to Daily Rates (Historical/Current Rate)
    const newRateEntry: DailyRate = {
      item_name: this.activeIceProduct.item_name,
      rate: this.newRate,
      valid_date: new Date().toISOString().split('T')[0]
    };
    await this.dailyRateService.save(newRateEntry);

    Swal.fire({ title: 'Success!',
      text: 'New price has been saved and synced.',
      icon: 'success',
      timer: 2000,
      showConfirmButton: false
    });
    this.loadData();
  }
}
