import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';
import { IonContent, IonIcon, IonButton } from '@ionic/angular/standalone';
import { AlertController, LoadingController } from '@ionic/angular/standalone';
import Swal from 'sweetalert2';
import { addIcons } from 'ionicons';
import {
  searchOutline,
  addOutline,
  createOutline,
  printOutline,
  trashOutline,
  callOutline, arrowBackOutline, peopleOutline
} from 'ionicons/icons';
import { CustomerService } from '../../../core/services/customer.service';
import { Customer } from '../../../core/models/customer.model';

@Component({
  selector: 'app-customer-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonContent, IonIcon, IonButton],
  templateUrl: './customer-list.page.html',
  styleUrls: ['./customer-list.page.scss']
})
export class CustomerListPage implements OnInit {
  customers: Customer[] = [];
  filteredCustomers: Customer[] = [];
  searchTerm = '';

  constructor(
    private customerService: CustomerService,
    private alertController: AlertController,
    private loadingController: LoadingController,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ arrowBackOutline, peopleOutline, searchOutline, addOutline, createOutline, printOutline, trashOutline, callOutline });
  }

  async ngOnInit() {
    await this.customerService.loadFromSupabase();
    this.loadCustomers();
  }

  async ionViewWillEnter() {
    await this.customerService.loadFromSupabase();
    this.loadCustomers();
  }

  loadCustomers() {
    this.customers = this.customerService.getAll();
    this.filterCustomers();
  }

  filterCustomers() {
    const term = this.searchTerm.toLowerCase();
    if (!term) {
      this.filteredCustomers = [...this.customers];
      return;
    }

    this.filteredCustomers = this.customers.filter(c =>
      (c.name?.toLowerCase().includes(term)) ||
      (c.phone?.includes(term)) ||
      (c.zone?.toLowerCase().includes(term))
    );
  }

  async confirmDelete(customer: Customer) {
    if (!customer.id) return;

    const result = await Swal.fire({
      title: 'Confirm Delete',
      text: `Kya aap waqai "${customer.name}" ko delete karna chahte hain? Is ke tamam sales aur ledger records bi delete ho jayen gy.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Yes, delete it!',
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          return await this.customerService.delete(customer.id!);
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
        this.customers = this.customers.filter(c => c.id !== customer.id);
        this.filterCustomers();
        this.cdr.detectChanges();

        Swal.fire({
          title: 'Deleted!',
          text: 'Customer has been removed permanently.',
          icon: 'success',
          timer: 2000,
          showConfirmButton: false
        });
      } else {
        Swal.fire('Error!', deleteResult?.error || 'Failed to delete customer.', 'error');
      }
    }
  }

  printLedger(id: number | undefined) {
    if (!id) return;
    window.open(`/print-ledger/${id}`, '_blank');
  }

  editCustomer(id: number | undefined) {
    if (!id) return;
    this.router.navigate(['/customers/edit', id]);
  }
}
