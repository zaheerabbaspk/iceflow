import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { IonContent, IonIcon, IonButton } from '@ionic/angular/standalone';
import { AlertController, LoadingController } from '@ionic/angular';
import Swal from 'sweetalert2';
import { addIcons } from 'ionicons';
import { 
  searchOutline, 
  addOutline, 
  createOutline, 
  callOutline, 
  folderOpenOutline,
  trashOutline
} from 'ionicons/icons';
import { SupplierService } from '../../../core/services/supplier.service';
import { Supplier } from '../../../core/models/supplier.model';

@Component({
  selector: 'app-supplier-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonContent, IonIcon, IonButton],
  templateUrl: './supplier-list.page.html',
  styleUrls: ['./supplier-list.page.scss']
})
export class SupplierListPage implements OnInit {
  suppliers: Supplier[] = [];
  filteredSuppliers: Supplier[] = [];
  searchTerm = '';

  constructor(
    private supplierService: SupplierService,
    private alertController: AlertController,
    private loadingController: LoadingController,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ 
      searchOutline, 
      addOutline, 
      callOutline, 
      folderOpenOutline,
      trashOutline
    });
  }

  async ngOnInit() {
    await this.supplierService.loadFromSupabase();
    this.loadSuppliers();
  }

  async ionViewWillEnter() {
    await this.supplierService.loadFromSupabase();
    this.loadSuppliers();
  }

  loadSuppliers() {
    this.suppliers = this.supplierService.getAll();
    this.filterSuppliers();
  }

  filterSuppliers() {
    const term = this.searchTerm.toLowerCase();
    if (!term) {
      this.filteredSuppliers = [...this.suppliers];
      return;
    }

    this.filteredSuppliers = this.suppliers.filter(s => 
      (s.supplier_name?.toLowerCase().includes(term)) ||
      (s.expense_category?.toLowerCase().includes(term)) ||
      (s.mobile?.includes(term))
    );
  }

  editSupplier(id: number | undefined) {
    if (!id) return;
    this.router.navigate(['/suppliers/edit', id]);
  }

  viewLedger(id: number | undefined) {
    if (!id) return;
    this.router.navigate(['/settlements'], { queryParams: { type: 'supplier', id }});
  }

  async deleteSupplier(id: number | undefined) {
    if (!id) return;

    const result = await Swal.fire({ title: 'Confirm Delete',
      text: 'Are you sure you want to delete this supplier and all their transactions permanently?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Yes, delete it!',
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          return await this.supplierService.delete(id);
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
        // Immediate UI Update
        this.suppliers = this.suppliers.filter(s => s.id !== id);
        this.filterSuppliers();
        this.cdr.detectChanges();

        Swal.fire({ title: 'Deleted!',
          text: 'Supplier has been removed permanently.',
          icon: 'success',
          timer: 2000,
          showConfirmButton: false
        });
      } else {
        Swal.fire('Error!', deleteResult?.error || 'Could not delete supplier.', 'error');
      }
    }
  }

  makePayment(id: number | undefined) {
    if (!id) return;
    console.log('Make payment for supplier', id);
  }
}
