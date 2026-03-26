import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { IonicModule, AlertController, ToastController } from '@ionic/angular';
import { PurchaseReturnService } from '../../../core/services/purchase-return.service';
import { SupplierService } from '../../../core/services/supplier.service';
import { ProductService } from '../../../core/services/product.service';
import { PurchaseReturn, PurchaseReturnItem } from '../../../core/models/transaction.model';
import { Supplier } from '../../../core/models/supplier.model';
import { Product } from '../../../core/models/product.model';

@Component({
  selector: 'app-purchase-return-entry',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './purchase-return-entry.page.html',
  styleUrls: ['./purchase-return-entry.page.scss']
})
export class PurchaseReturnEntryPage implements OnInit {

  // Master Data
  suppliers: Supplier[] = [];
  products: Product[] = [];

  // Form Model
  ret: PurchaseReturn = {
    return_no: '',
    supplier_name: '',
    return_date: new Date().toISOString().split('T')[0],
    ref_bill_no: '',
    gross_return: 0,
    adj_amount: 0,
    is_adj_percent: false,
    cash_received: 0,
    remarks: '',
    items: []
  };

  // Current Item Input
  currentItem: PurchaseReturnItem = {
    name: '',
    desc: '',
    qty: undefined as any,
    rate: undefined as any,
    disc: undefined as any,
    is_percent: false,
    total: undefined as any
  };

  supplierBalance: number = 0;

  constructor(
    private returnService: PurchaseReturnService,
    private supplierService: SupplierService,
    private productService: ProductService,
    private alertCtrl: AlertController,
    private toastCtrl: ToastController,
    private router: Router
  ) { }

  async ngOnInit() {
    await this.supplierService.loadFromSupabase();
    await this.productService.loadFromSupabase();
    
    this.suppliers = this.supplierService.getAll();
    this.products = this.productService.getAll();
    this.ret.return_no = this.returnService.generateReturnNo();
  }

  moveFocus(nextId: string, event?: any) {
    if (event) event.preventDefault();
    const element = document.getElementById(nextId);
    if (element) {
      element.focus();
      if (element instanceof HTMLInputElement) {
        element.select();
      }
    }
  }

  onSupplierChange() {
    const s = this.suppliers.find(sup => sup.supplier_name === this.ret.supplier_name);
    this.supplierBalance = s ? (s['balance'] || 0) : 0;
    this.calculateGrandTotal();
  }

  onItemChange() {
    const p = this.products.find(prod => prod.item_name === this.currentItem.name);
    if (p) {
      this.currentItem.rate = p.purchase_rate || 0;
      this.calculateRow();
    }
  }

  calculateRow() {
    const qty = Number(this.currentItem.qty) || 0;
    const rate = Number(this.currentItem.rate) || 0;
    const sub = qty * rate;
    const d = Number(this.currentItem.disc) || 0;
    if (this.currentItem.is_percent) {
      this.currentItem.total = sub - (sub * d / 100);
    } else {
      this.currentItem.total = sub - d;
    }
  }

  async addItem() {
    if (!this.currentItem.name || (Number(this.currentItem.qty) || 0) <= 0) {
      const alert = await this.alertCtrl.create({
        header: 'Error',
        message: 'Please select an item and enter quantity.',
        buttons: ['OK']
      });
      await alert.present();
      return;
    }

    this.ret.items.push({ ...this.currentItem });
    this.resetItemInput();
    this.calculateGrandTotal();
    this.moveFocus('item-select');
  }

  removeItem(index: number) {
    this.ret.items.splice(index, 1);
    this.calculateGrandTotal();
  }

  editItem(index: number) {
    const item = this.ret.items[index];
    this.currentItem = { ...item };
    this.removeItem(index);
  }

  resetItemInput() {
    this.currentItem = {
      name: '',
      desc: '',
      qty: undefined as any,
      rate: undefined as any,
      disc: undefined as any,
      is_percent: false,
      total: undefined as any
    };
  }

  calculateGrandTotal() {
    this.ret.gross_return = this.ret.items.reduce((sum, i) => sum + i.total, 0);
  }

  get netCredit(): number {
    const adj = Number(this.ret.adj_amount) || 0;
    const gross = Number(this.ret.gross_return) || 0;
    const cash = Number(this.ret.cash_received) || 0;
    const finalAdj = this.ret.is_adj_percent ? (gross * adj / 100) : adj;
    return gross - finalAdj - cash;
  }

  async save() {
    if (!this.ret.supplier_name || this.ret.items.length === 0) {
      const alert = await this.alertCtrl.create({
        header: 'Error',
        message: 'Please select a supplier and add items.',
        buttons: ['OK']
      });
      await alert.present();
      return;
    }

    try {
      await this.returnService.save(this.ret);
      const toast = await this.toastCtrl.create({
        message: 'Purchase Return saved successfully.',
        duration: 2000,
        color: 'success',
        position: 'bottom'
      });
      await toast.present();
      this.router.navigate(['/purchases/return/list']);
    } catch (e) {
      const alert = await this.alertCtrl.create({
        header: 'Error',
        message: 'Failed to save return.',
        buttons: ['OK']
      });
      await alert.present();
    }
  }
}
