import { Component, OnInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule, ToastController, AlertController } from '@ionic/angular';
import { CustomerService } from '../../../core/services/customer.service';
import { Customer } from '../../../core/models/customer.model';
import { SalesService } from '../../../core/services/sales.service';
import { Sale } from '../../../core/models/transaction.model';
import { ProductService } from '../../../core/services/product.service';
import Swal from 'sweetalert2';

interface BulkRow {
  customer_name: string;
  item_name: string;
  remarks: string;
  qty: number;
  rate: number;
  disc_perc: number;
  amount: number;
  cash_received: number;
}

@Component({
  selector: 'app-bulk-sales',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './bulk-sales.page.html',
  styleUrls: ['./bulk-sales.page.scss']
})
export class BulkSalesPage implements OnInit {

  customers: Customer[] = [];
  rows: BulkRow[] = [];

  @ViewChild('customerSelect') customerSelect!: ElementRef;

  // Current pending entry
  newEntry: BulkRow = {
    customer_name: '',
    item_name: 'Ice Block',
    remarks: 'PC Only',
    qty: undefined as any,
    rate: 1000,
    disc_perc: undefined as any,
    amount: 0,
    cash_received: undefined as any
  };

  saleDate: string = new Date().toLocaleDateString('en-CA');

  constructor(
    private customerService: CustomerService,
    private salesService: SalesService,
    private productService: ProductService,
    private toastController: ToastController,
    private alertController: AlertController
  ) { }

  async ngOnInit() {
    this.addRow();
  }

  async ionViewWillEnter() {
    await this.loadData();
  }

  async loadData() {
    await this.customerService.loadFromSupabase();
    this.customers = this.customerService.getAll();

    await this.productService.loadFromSupabase();
    this.updateCurrentRate();
  }

  updateCurrentRate() {
    if (!this.newEntry.item_name) return;
    const products = this.productService.getSaleItems();
    const product = products.find(p => p.item_name.toLowerCase() === this.newEntry.item_name.toLowerCase());
    if (product && product.item_price) {
      this.newEntry.rate = product.item_price;
      this.calculateNewEntry();
    }
  }

  async doRefresh(event: any) {
    await this.loadData();
    event.target.complete();
  }

  checkBlank(field: keyof BulkRow) {
    if (this.newEntry[field] === null || this.newEntry[field] === undefined || this.newEntry[field] === '') {
      (this.newEntry as any)[field] = 0;
      this.calculateNewEntry();
    }
  }

  calculateNewEntry() {
    const base = (Number(this.newEntry.qty) || 0) * (Number(this.newEntry.rate) || 0);
    const disc = base * (Number(this.newEntry.disc_perc || 0) / 100);
    this.newEntry.amount = base - disc;
  }

  async addRow() {
    if (!this.newEntry.customer_name || !this.newEntry.qty) {
      const toast = await this.toastController.create({
        message: 'Customer & Qty required',
        duration: 2000,
        position: 'top',
        color: 'warning'
      });
      toast.present();
      return;
    }

    this.rows.push({ ...this.newEntry });
    // Reset for next entry
    // Keep customer_name selected: this.newEntry.customer_name = '';
    this.newEntry.qty = undefined as any;
    this.newEntry.disc_perc = undefined as any;
    this.newEntry.cash_received = undefined as any;
    this.calculateNewEntry();

    // Auto-focus back to customer search
    setTimeout(() => {
      if (this.customerSelect && this.customerSelect.nativeElement) {
        this.customerSelect.nativeElement.focus();
      }
    }, 100);
  }

  removeRow(index: number) {
    this.rows.splice(index, 1);
  }

  getTotalQty() {
    return this.rows.reduce((sum, r) => sum + (Number(r.qty) || 0), 0);
  }

  getTotalNet() {
    return this.rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  }

  getTotalRec() {
    return this.rows.reduce((sum, r) => sum + (Number(r.cash_received) || 0), 0);
  }

  async postBulkSales() {
    const validRows = this.rows.filter(r => r.customer_name && r.qty > 0);

    if (validRows.length === 0) {
      const alert = await this.alertController.create({
        header: 'Error',
        message: 'Please enter at least one valid row',
        buttons: ['OK']
      });
      alert.present();
      return;
    }

    try {
      validRows.forEach(row => {
        const sale: Sale = {
          invoice_no: 'SL-B' + Math.floor(1000 + Math.random() * 9000),
          customer_name: row.customer_name,
          sale_date: this.saleDate,
          gross_total: row.amount,
          cash_paid: row.cash_received,
          old_ledger: 0,
          remarks: `Bulk Sale: ${row.remarks}`,
          items: [{
            name: row.item_name,
            qty: row.qty,
            rate: row.rate,
            total: row.amount,
            disc: row.disc_perc,
            is_perc: true
          }]
        };
        this.salesService.save(sale);
      });

      this.rows = [];
      Swal.fire({
        title: '✅ Sales Finalized!',
        text: `${validRows.length} Bulk Sales have been recorded successfully.`,
        icon: 'success',
        timer: 2000,
        showConfirmButton: false
      });

    } catch (e) {
      const alert = await this.alertController.create({
        header: 'Error',
        message: 'Failed to post bulk sales',
        buttons: ['OK']
      });
      alert.present();
    }
  }
}
