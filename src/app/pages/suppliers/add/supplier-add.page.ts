import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { 
  listOutline, 
  informationCircle, 
  businessOutline, 
  documentTextOutline, 
  cloudUploadOutline, 
  saveOutline, 
  closeOutline,
  chevronUpOutline,
  chevronDownOutline,
  closeCircleOutline
} from 'ionicons/icons';
import { SupplierService } from '../../../core/services/supplier.service';
import { Supplier } from '../../../core/models/supplier.model';
import { MasterSettingsService, ExpenseAccount } from '../../../core/services/master-settings.service';
import Swal from 'sweetalert2';
import { HostListener } from '@angular/core';

@Component({
  selector: 'app-supplier-add',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, IonicModule],
  templateUrl: './supplier-add.page.html',
  styleUrls: ['./supplier-add.page.scss']
})
export class SupplierAddPage implements OnInit {
  supplierForm: FormGroup;
  isEdit = false;
  supplierId?: number;
  isLoading = false;
  
  // Custom Dropdown for Expense Categories
  expenseAccounts: ExpenseAccount[] = [];
  isExpenseDropdownOpen = false;
  searchTerm = '';

  constructor(
    private fb: FormBuilder,
    private supplierService: SupplierService,
    private masterService: MasterSettingsService,
    private route: ActivatedRoute,
    private router: Router
  ) {
    addIcons({ 
      listOutline, 
      informationCircle, 
      businessOutline, 
      documentTextOutline, 
      cloudUploadOutline, 
      saveOutline, 
      closeOutline,
      chevronUpOutline,
      chevronDownOutline,
      closeCircleOutline
    });
    this.supplierForm = this.fb.group({
      id: [null],
      supplier_name: ['', Validators.required],
      contact_person: [''],
      mobile: ['', Validators.required],
      expense_category: ['Raw Material'],
      opening_balance: [undefined as any],
      address: ['']
    });
    this.loadExpenseAccounts();
  }

  loadExpenseAccounts() {
    this.expenseAccounts = this.masterService.getExpenseAccounts();
  }

  toggleExpenseDropdown() {
    this.isExpenseDropdownOpen = !this.isExpenseDropdownOpen;
  }

  selectExpenseCategory(cat: string) {
    this.supplierForm.patchValue({ expense_category: cat });
    this.isExpenseDropdownOpen = false;
  }

  async deleteExpenseCategory(event: Event, id: number) {
    event.stopPropagation();
    const res = await Swal.fire({
      title: 'Are you sure?',
      text: "You want to delete this category?",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Yes, delete it!'
    });

    if (res.isConfirmed) {
      await this.masterService.deleteExpenseAccount(id);
      this.loadExpenseAccounts();
      // If the deleted category was selected, reset it
      if (this.supplierForm.get('expense_category')?.value === id.toString()) {
         this.supplierForm.patchValue({ expense_category: '' });
      }
      Swal.fire('Deleted!', 'Category has been deleted.', 'success');
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.custom-dropdown-container')) {
      this.isExpenseDropdownOpen = false;
    }
  }

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.isEdit = true;
        this.supplierId = +id;
        this.loadSupplier(this.supplierId);
      }
    });
  }

  loadSupplier(id: number) {
    const supplier = this.supplierService.getById(id);
    if (supplier) {
      this.supplierForm.patchValue({
        id: supplier.id,
        supplier_name: supplier.supplier_name,
        contact_person: supplier.contact_person,
        mobile: supplier.mobile,
        expense_category: supplier.expense_category || 'Raw Material',
        opening_balance: supplier.opening_balance,
        address: supplier.address
      });

      if (this.isEdit) {
        this.supplierForm.get('opening_balance')?.disable();
      }
    }
  }

  async onSubmit() {
    if (this.supplierForm.invalid) {
      this.supplierForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    const formData = this.supplierForm.getRawValue();

    const supplier: Supplier = {
      id: formData.id,
      supplier_name: formData.supplier_name,
      contact_person: formData.contact_person,
      mobile: formData.mobile,
      expense_category: formData.expense_category,
      opening_balance: formData.opening_balance,
      address: formData.address
    };

    try {
      await this.supplierService.save(supplier);
      this.isLoading = false;
      
      Swal.fire('Success!', 'Supplier saved successfully!', 'success').then(() => {
        this.router.navigate(['/suppliers/list']);
      });
    } catch (err) {
      this.isLoading = false;
      Swal.fire('Error!', 'A network error occurred while saving.', 'error');
    }
  }
}
