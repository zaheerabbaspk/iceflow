import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { 
  addCircle, 
  search, 
  eyeOutline, 
  trashOutline,
  createOutline
} from 'ionicons/icons';
import { SalesService } from '../../../core/services/sales.service';
import { Sale } from '../../../core/models/transaction.model';
import { AlertController, ToastController } from '@ionic/angular';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-sales-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './sales-list.page.html',
  styleUrls: ['./sales-list.page.scss']
})
export class SalesListPage implements OnInit {

  sales: Sale[] = [];
  filteredSales: Sale[] = [];
  searchTerm = '';
  fromDate = new Date().toLocaleDateString('en-CA');
  toDate = new Date().toLocaleDateString('en-CA');

  // Modal State
  isEditModalOpen = false;
  editingSale: any = null;
  editingSaleItem: any = null;
  isLoading = false;

  constructor(
    private salesService: SalesService,
    private alertController: AlertController,
    private toastController: ToastController
  ) {
    addIcons({ 
      addCircle, 
      search, 
      eyeOutline, 
      trashOutline,
      createOutline
    });
    
    // Set fromDate to current local date
    this.fromDate = new Date().toLocaleDateString('en-CA');
  }

  ngOnInit() {
    this.salesService.loadFromSupabase().then(() => {
      this.loadSales();
    });
  }

  loadSales() {
    this.sales = this.salesService.getAll().reverse();
    this.filterSales();
  }

  filterSales() {
    const term = this.searchTerm.toLowerCase();
    this.filteredSales = this.sales.filter(s => {
      const matchTerm = (s.invoice_no?.toLowerCase().includes(term) || s.customer_name.toLowerCase().includes(term)) ?? false;
      const dateOnly = s.sale_date ? s.sale_date.substring(0, 10) : '';
      const matchFrom = this.fromDate ? dateOnly >= this.fromDate : true;
      const matchTo = this.toDate ? dateOnly <= this.toDate : true;
      return matchTerm && matchFrom && matchTo;
    });
  }

  async deleteSale(localId: any) {
    const result = await Swal.fire({ 
      title: 'Confirm Delete',
      text: 'Kya aap waqai is sale ko delete karna chahte hain? Is ke tamam ledger records bi delete ho jayen gy.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#6d42e6',
      cancelButtonColor: '#f1f5f9',
      confirmButtonText: 'Yes, delete it!',
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          await this.salesService.delete(localId);
          return { success: true };
        } catch (error) {
          Swal.showValidationMessage(`Request failed: ${error}`);
          return { success: false, error: String(error) };
        }
      },
      allowOutsideClick: () => !Swal.isLoading()
    });

    if (result.isConfirmed) {
      const deleteResult = result.value;
      if (deleteResult?.success) {
        this.loadSales();
        Swal.fire({ 
          title: 'Deleted!',
          text: 'Sale has been removed permanently.',
          icon: 'success',
          timer: 2000,
          showConfirmButton: false
        });
      }
    }
  }

  async syncFromServer() {
    this.isLoading = true;
    try {
      await this.salesService.loadFromSupabase();
      this.loadSales();
      const toast = await this.toastController.create({
        message: 'Sales History Synced from Server',
        duration: 2000,
        position: 'top',
        color: 'primary'
      });
      toast.present();
    } catch (err) {
      console.error('Sync Error:', err);
    } finally {
      this.isLoading = false;
    }
  }

  // Edit Modal Implementation
  openEditModal(sale: Sale) {
    this.editingSale = JSON.parse(JSON.stringify(sale));
    // Focus on the first item for simplicity, as per user's modal screenshot
    this.editingSaleItem = this.editingSale.items[0] || { name: 'Item', qty: 0, rate: 0, total: 0 };
    this.isEditModalOpen = true;
  }

  closeEditModal() {
    this.isEditModalOpen = false;
    this.editingSale = null;
    this.editingSaleItem = null;
  }

  async saveSaleChanges() {
    if (!this.editingSale || !this.editingSaleItem) return;

    this.isLoading = true;
    try {
      // 1. Recalculate totals
      this.editingSaleItem.total = this.editingSaleItem.qty * this.editingSaleItem.rate;
      this.editingSale.items[0] = this.editingSaleItem;
      this.editingSale.gross_total = this.editingSale.items.reduce((sum: number, i: any) => sum + i.total, 0);

      // 2. Save using Service (which we will update to handle ledger sync)
      await this.salesService.save(this.editingSale);

      this.isLoading = false;
      this.closeEditModal();
      this.loadSales();

      const toast = await this.toastController.create({
        message: 'Sale Updated & Synced',
        duration: 2000,
        position: 'top',
        color: 'success'
      });
      toast.present();
    } catch (err) {
      this.isLoading = false;
      const alert = await this.alertController.create({
        header: 'Error',
        message: 'Update failed',
        buttons: ['OK']
      });
      alert.present();
    }
  }

  getSaleTotalQty(sale: Sale): number {
    return sale.items?.reduce((sum, item) => sum + (item.qty || 0), 0) || 0;
  }
}
