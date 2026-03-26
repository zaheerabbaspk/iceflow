import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { 
  cart, 
  refreshOutline, 
  addOutline, 
  createOutline, 
  trashOutline 
} from 'ionicons/icons';
import { PurchaseService } from '../../../core/services/purchase.service';
import { SystemService, CompanySettings } from '../../../core/services/system.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-purchase-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './purchase-list.page.html',
  styleUrls: ['./purchase-list.page.scss']
})
export class PurchaseListPage implements OnInit {
  company: CompanySettings;

  constructor(
    private purchaseService: PurchaseService,
    private systemService: SystemService,
    private cdr: ChangeDetectorRef
  ) {
    this.company = this.systemService.getSettings();
    addIcons({ 
      cart, 
      refreshOutline, 
      addOutline, 
      createOutline, 
      trashOutline 
    });
  }

  ngOnInit() {
    this.purchaseService.loadFromSupabase().then(() => {
      this.loadPurchases();
    });
  }

  purchases: any[] = [];
  filteredPurchases: any[] = [];
  searchTerm = '';
  fromDate = new Date().toLocaleDateString('en-CA');
  toDate = new Date().toLocaleDateString('en-CA');

  loadPurchases() {
    this.purchases = this.purchaseService.getAll();
    this.filterPurchases(); // Now uses the default dates
  }

  filterPurchases() {
    let results = [...this.purchases];

    if (this.searchTerm) {
      const term = this.searchTerm.toLowerCase();
      results = results.filter(p =>
        (p.id && p.id.toString().includes(term)) ||
        (p.supplier_name && p.supplier_name.toLowerCase().includes(term)) ||
        (p.bill_no && p.bill_no.toLowerCase().includes(term))
      );
    }

    if (this.fromDate) {
      results = results.filter(p => p.purchase_date >= this.fromDate);
    }
    if (this.toDate) {
      results = results.filter(p => p.purchase_date <= this.toDate);
    }

    this.filteredPurchases = results;
  }

  async deletePurchase(localId: string) {
    const result = await Swal.fire({ title: 'Delete Purchase Record?',
      text: 'This will remove the purchase locally and queue it for deletion on the server.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      confirmButtonText: 'Yes, delete it!',
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          await this.purchaseService.delete(localId);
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
        this.loadPurchases();
        this.cdr.detectChanges();
        
        Swal.fire({ title: 'Queued for deletion!',
          text: 'Will sync to server when online.',
          icon: 'success',
          timer: 2000,
          showConfirmButton: false
        });
      } else {
        Swal.fire('Error!', deleteResult?.error || 'Failed to delete record.', 'error');
      }
    }
  }


  resetFilters() {
    this.searchTerm = '';
    this.fromDate = '';
    this.toDate = '';
    this.loadPurchases();
  }
}
