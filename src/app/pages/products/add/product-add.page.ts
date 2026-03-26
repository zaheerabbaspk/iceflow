import { Component, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import {
  IonContent,
  IonIcon,
  IonSpinner,
  IonButton,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonBackButton
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { pricetag, cart, save, trashOutline, addCircleOutline, starOutline, chevronDownOutline, closeCircleOutline, arrowBackOutline } from 'ionicons/icons';
import { ProductService } from '../../../core/services/product.service';
import { Unit, Product } from '../../../core/models/product.model';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-product-add',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterModule,
    IonContent,
    IonIcon,
    IonSpinner,
    IonButton,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton
  ],
  templateUrl: './product-add.page.html',
  styleUrls: ['./product-add.page.scss']
})
export class ProductAddPage implements OnInit {
  productForm: FormGroup;
  units: Unit[] = [];
  products: Product[] = [];
  isLoading = false;
  mode: 'sale' | 'purchase' = 'sale';
  isDropdownOpen = false;

  constructor(
    private fb: FormBuilder,
    private productService: ProductService,
    private router: Router
  ) {
    addIcons({ arrowBackOutline, addCircleOutline, pricetag, cart, chevronDownOutline, closeCircleOutline, save, trashOutline, starOutline });
    this.productForm = this.fb.group({
      item_type: ['sale'],
      item_name: ['', Validators.required],
      item_price: [undefined as any, Validators.required],
      item_unit: ['', Validators.required],
      opening_stock: [undefined as any]
    });
  }

  ngOnInit() {
    this.loadUnits();
    this.productService.loadFromSupabase().then(() => {
      this.loadProducts();
    });
  }

  loadProducts() {
    this.products = this.productService.getAll();
  }

  get filteredProducts() {
    return this.products.filter(p => p.item_type === this.mode).reverse();
  }

  loadUnits() {
    this.units = this.productService.getAllUnits();

    // Default to 'Bag' or 'Block' if units are empty as seed fallback
    if (this.units.length === 0) {
      this.productService.saveUnit('Bag');
      this.productService.saveUnit('Block');
      this.productService.saveUnit('Kg');
      this.units = this.productService.getAllUnits();
    }

    if (this.units.length > 0 && !this.productForm.get('item_unit')?.value) {
      this.productForm.patchValue({ item_unit: this.units[0].unit_name });
    }
  }

  switchMode(mode: 'sale' | 'purchase') {
    this.mode = mode;
    this.productForm.patchValue({ item_type: mode });
    this.productForm.get('item_name')?.setValue('');
  }

  async addNewUnit() {
    const { value: unitName } = await Swal.fire({
      title: 'New Unit',
      input: 'text',
      inputLabel: 'e.g. Box, Kg',
      inputPlaceholder: 'Enter unit name...',
      showCancelButton: true,
      confirmButtonText: 'Save',
      cancelButtonColor: '#bdc3c7',
      confirmButtonColor: '#27ae60'
    });

    if (unitName) {
      this.productService.saveUnit(unitName);
      this.loadUnits();
      this.productForm.patchValue({ item_unit: unitName });

      const Toast = Swal.mixin({
        toast: true,
        position: 'bottom',
        showConfirmButton: false,
        timer: 3000,
        timerProgressBar: true
      });
      Toast.fire({
        icon: 'success',
        title: `✅ Unit Added Successfully!`
      });
    }
  }

  toggleDropdown() {
    this.isDropdownOpen = !this.isDropdownOpen;
  }

  selectUnit(unitName: string) {
    this.productForm.patchValue({ item_unit: unitName });
    this.isDropdownOpen = false;
  }

  async deleteUnit(unitName: string, event: Event) {
    event.stopPropagation(); // Prevent dropdown from closing or item being selected

    const result = await Swal.fire({
      title: 'Delete Unit?',
      text: `Are you sure you want to delete '${unitName}'?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete it',
      confirmButtonColor: '#e74c3c'
    });

    if (result.isConfirmed) {
      this.productService.deleteUnit(unitName);
      this.loadUnits();

      // If deleted unit was selected, clear it
      if (this.productForm.get('item_unit')?.value === unitName) {
        this.productForm.patchValue({ item_unit: this.units.length > 0 ? this.units[0].unit_name : '' });
      }

      Swal.fire({
        toast: true,
        position: 'bottom',
        showConfirmButton: false,
        timer: 1500,
        icon: 'success',
        title: 'Unit deleted'
      });
    }
  }

  @HostListener('document:click', ['$event'])
  onClickOutside(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.custom-dropdown-container')) {
      this.isDropdownOpen = false;
    }
  }

  onSubmit() {
    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    const formData = this.productForm.getRawValue();

    const product: Product = {
      item_name: formData.item_name,
      item_type: formData.item_type,
      item_price: formData.item_type === 'sale' ? formData.item_price : 0,
      purchase_rate: formData.item_type === 'purchase' ? formData.item_price : 0,
      item_unit: formData.item_unit,
      opening_stock: formData.opening_stock
    };

    setTimeout(() => {
      this.isLoading = false;
      this.productService.save(product);
      this.loadProducts(); // Refresh list

      Swal.fire({
        icon: 'success',
        title: `✅ ${product.item_name} Added Successfully!`,
        showConfirmButton: false,
        timer: 2000
      });

      this.productForm.reset({
        item_type: this.mode,
        item_price: undefined as any,
        opening_stock: undefined as any,
        item_unit: this.units.length > 0 ? this.units[0].unit_name : ''
      });
    }, 300);
  }

  async deleteProduct(localId: string | undefined) {
    if (!localId) return;

    const result = await Swal.fire({
      title: 'Delete Item?',
      text: "This item will be removed from inventory setup.",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete',
      cancelButtonText: 'No'
    });

    if (result.isConfirmed) {
      this.productService.delete(localId);
      this.loadProducts();
      Swal.fire('Deleted!', 'Item has been removed.', 'success');
    }
  }
}
