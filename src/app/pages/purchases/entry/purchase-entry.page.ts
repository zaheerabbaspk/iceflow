import { Component, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import {
  IonContent,
  IonHeader,
  IonToolbar,
  IonTitle,
  IonButtons,
  IonMenuButton,
  IonButton,
  IonIcon,
  IonToggle,
  IonModal
} from '@ionic/angular/standalone';
import { PurchaseService } from '../../../core/services/purchase.service';
import { SupplierService } from '../../../core/services/supplier.service';
import { ProductService } from '../../../core/services/product.service';
import { Purchase, PurchaseItem } from '../../../core/models/transaction.model';
import { Supplier } from '../../../core/models/supplier.model';
import { Product } from '../../../core/models/product.model';
import { SystemService, CompanySettings } from '../../../core/services/system.service';
import { addIcons } from 'ionicons';
import {
  saveOutline,
  listOutline,
  cartOutline,
  calendarOutline,
  checkmarkCircleOutline,
  alertCircleOutline,
  warningOutline,
  chevronDownOutline,
  printOutline,
  arrowBackOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-purchase-entry',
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
    IonMenuButton,
    IonButton,
    IonIcon,
    IonToggle,
    IonModal
  ],
  templateUrl: './purchase-entry.page.html',
  styleUrls: ['./purchase-entry.page.scss']
})
export class PurchaseEntryPage implements OnInit {

  purchase: Purchase = {
    invoice_no: 'PUR-' + Math.floor(1000 + Math.random() * 9000),
    supplier_name: '',
    purchase_date: new Date().toISOString().split('T')[0],
    bill_no: '',
    total_amount: undefined as any,
    discount: undefined as any,
    is_total_percent: false,
    cash_paid: undefined as any,
    remarks: '',
    items: [],
    total_qty: undefined as any,
    item_summary: ''
  };

  company!: CompanySettings;

  // Alert Control
  alertOpen = false;
  alertHeader = '';
  alertMsg = '';
  alertType: 'success' | 'error' | 'warning' = 'success';
  alertButtons = ['OK'];

  suppliers: Supplier[] = [];
  filteredSuppliers: Supplier[] = [];

  products: Product[] = [];
  filteredProducts: Product[] = [];

  currentItem: PurchaseItem = {
    name: '',
    desc: '',
    qty: undefined as any,
    rate: undefined as any,
    disc: undefined as any,
    is_percent: false,
    total: 0
  };

  showSupplierDropdown = false;
  showProductDropdown = false;
  supplierBalance = 0;
  supplierSearchTerm = '';
  productSearchTerm = '';
  highlightedIndex = -1;

  constructor(
    private purchaseService: PurchaseService,
    private supplierService: SupplierService,
    private productService: ProductService,
    private systemService: SystemService,
    private router: Router
  ) {
    addIcons({
      saveOutline,
      listOutline,
      cartOutline,
      calendarOutline,
      checkmarkCircleOutline,
      alertCircleOutline,
      warningOutline,
      chevronDownOutline,
      printOutline,
      arrowBackOutline
    });
  }

  async ngOnInit() {
    await this.supplierService.loadFromSupabase();
    await this.productService.loadFromSupabase();
    this.company = this.systemService.getSettings();
    
    // Subscribe to reactive product updates
    this.productService.products$.subscribe(items => {
      this.products = items;
      this.filteredProducts = items;
      console.log('[PurchaseEntry] Multi-page Sync:', items.length, 'items loaded');
    });
    
    this.loadOptions();
  }

  loadOptions() {
    this.suppliers = this.supplierService.getAll();
    this.filteredSuppliers = this.suppliers;
    this.purchase.invoice_no = this.purchaseService.generateInvoiceNo();
  }

  toggleSupplierDropdown() {
    this.showSupplierDropdown = !this.showSupplierDropdown;
    if (this.showSupplierDropdown) {
      this.supplierSearchTerm = '';
      this.filteredSuppliers = this.suppliers;
      this.highlightedIndex = -1;
      // Focus search input after a short delay
      setTimeout(() => {
        const el = document.querySelector('.dropdown-search-input') as HTMLInputElement;
        el?.focus();
      }, 100);
    }
  }

  filterSuppliers() {
    const term = this.supplierSearchTerm.toLowerCase();
    this.filteredSuppliers = this.suppliers.filter(s =>
      s.supplier_name.toLowerCase().includes(term)
    );
  }

  toggleProductDropdown() {
    this.showProductDropdown = !this.showProductDropdown;
    if (this.showProductDropdown) {
      this.productSearchTerm = '';
      this.filteredProducts = this.products;
      this.highlightedIndex = -1;
      // Focus search input after a short delay
      setTimeout(() => {
        const el = document.querySelector('.product-search-input') as HTMLInputElement;
        el?.focus();
      }, 100);
    }
  }

  filterProducts() {
    const term = this.productSearchTerm.toLowerCase();
    this.filteredProducts = this.products.filter(p =>
      p.item_name.toLowerCase().includes(term)
    );
  }

  selectSupplier(s: Supplier) {
    this.purchase.supplier_name = s.supplier_name;
    this.supplierBalance = s.balance !== undefined ? s.balance : (s.opening_balance || 0);
    this.showSupplierDropdown = false;
    // Move focus to item selector
    setTimeout(() => document.getElementById('itemSelector')?.focus(), 100);
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.form-group.relative')) {
      this.showSupplierDropdown = false;
      this.showProductDropdown = false;
    }
  }

  selectProduct(p: Product) {
    this.currentItem.name = p.item_name;
    this.currentItem.rate = p.purchase_rate || p.item_price;
    this.showProductDropdown = false;
    this.productSearchTerm = '';
    this.calculateItemTotal();
    // Move focus to QTY input
    setTimeout(() => document.getElementById('itemQtyInput')?.focus(), 100);
  }

  calculateItemTotal() {
    const qty = this.currentItem.qty || 0;
    const rate = this.currentItem.rate || 0;
    const disc = this.currentItem.disc || 0;
    const subtotal = qty * rate;

    if (this.currentItem.is_percent) {
      this.currentItem.total = subtotal - (subtotal * (disc / 100));
    } else {
      this.currentItem.total = subtotal - disc;
    }
  }

  showAlert(header: string, msg: string, type: 'success' | 'error' | 'warning' = 'success') {
    this.alertHeader = header;
    this.alertMsg = msg;
    this.alertType = type;
    this.alertOpen = true;
  }

  onAlertDismiss() {
    this.alertOpen = false;
    if (this.alertType === 'success' && this.alertHeader === 'Purchase Saved') {
      this.router.navigate(['/purchases/list']);
    }
  }

  getAlertIcon() {
    if (this.alertType === 'success') return 'checkmark-circle-outline';
    if (this.alertType === 'error') return 'alert-circle-outline';
    return 'warning-outline';
  }

  addItem() {
    if (!this.currentItem.name || !this.currentItem.qty) {
      this.showAlert('Error', 'Please select item and quantity', 'error');
      return;
    }
    this.purchase.items.push({ ...this.currentItem });
    this.updateGrandTotal();
    this.currentItem = {
      name: '', desc: '',
      qty: undefined as any,
      rate: undefined as any,
      disc: undefined as any,
      is_percent: false, total: 0
    };
  }

  removeItem(index: number) {
    this.purchase.items.splice(index, 1);
    this.updateGrandTotal();
  }

  updateGrandTotal() {
    const itemsTotal = this.purchase.items.reduce((sum, item) => sum + (item.total || 0), 0);
    this.purchase.total_qty = this.purchase.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
    
    // Generate Item Summary
    if (this.purchase.items.length > 0) {
      const firstItem = this.purchase.items[0].name;
      const others = this.purchase.items.length - 1;
      this.purchase.item_summary = others > 0 ? `${firstItem} (+${others} more)` : firstItem;
    } else {
      this.purchase.item_summary = '';
    }

    const discInput = this.purchase.discount || 0;
    const finalDisc = this.purchase.is_total_percent ? (itemsTotal * (discInput / 100)) : discInput;
    
    // In our system, total_amount should reflect the Net amount (Gross - Discount)
    this.purchase.total_amount = itemsTotal - finalDisc;
    
    console.log(`[PurchaseCalc] Gross: ${itemsTotal}, Disc: ${finalDisc}, Net: ${this.purchase.total_amount}, Qty: ${this.purchase.total_qty}, Items: ${this.purchase.item_summary}`);
  }

  getRemaining(): number {
    const gross = Number(this.purchase.total_amount) || 0;
    const disc = Number(this.purchase.discount) || 0;
    let finalDisc = 0;

    if (this.purchase.is_total_percent) {
      finalDisc = gross * (disc / 100);
    } else {
      finalDisc = disc;
    }

    const cash = Number(this.purchase.cash_paid) || 0;
    const prev = Number(this.supplierBalance) || 0;

    return (gross - finalDisc - cash) + prev;
  }

  // --- Print Helpers ---
  getItemsTotalQty(): number {
    return this.purchase.items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
  }

  getItemsTotalDisc(): number {
    return this.purchase.items.reduce((sum, item) => sum + (Number(item.disc) || 0), 0);
  }

  getItemsTotal(): number {
    return this.purchase.items.reduce((sum, item) => sum + (item.total || 0), 0);
  }

  printReceipt() {
    window.print();
  }

  // Legacy Keyboard Navigation
  @HostListener('keydown.enter', ['$event'])
  onEnter(event: KeyboardEvent) {
    const target = event.target as HTMLElement;
    const id = target.id;

    if (id === 'billNoInput') {
      setTimeout(() => document.getElementById('supplierSelector')?.focus(), 100);
    } else if (id === 'supplierSelector') {
      this.toggleSupplierDropdown();
    } else if (id === 'itemSelector') {
      this.toggleProductDropdown();
    } else if (id === 'itemQtyInput') {
      document.getElementById('itemRateInput')?.focus();
    } else if (id === 'itemRateInput') {
      document.getElementById('itemDiscInput')?.focus();
    } else if (id === 'itemDiscInput') {
      this.addItem();
      setTimeout(() => document.getElementById('itemSelector')?.focus(), 50);
    } else if (id === 'totalDiscInput') {
      document.getElementById('cashPaidInput')?.focus();
    } else if (id === 'cashPaidInput') {
      this.postPurchase();
    }
  }

  isLoading = false;

  async postPurchase() {
    if (this.currentItem.name && this.currentItem.qty) {
      this.addItem();
    }
    if (this.purchase.items.length === 0) {
      this.showAlert('Warning', 'Add items first!', 'warning');
      return;
    }

    this.isLoading = true;
    try {
      await this.purchaseService.save(this.purchase);
      this.isLoading = false;
      this.showAlert('Purchase Saved', 'Record posted to supplier ledger successfully!', 'success');
      this.resetForm();
    } catch (err) {
      this.isLoading = false;
      this.showAlert('Error', 'Failed to save purchase', 'error');
    }
  }

  resetForm() {
    this.purchase = {
      invoice_no: 'PUR-' + Math.floor(1000 + Math.random() * 9000),
      supplier_name: '',
      purchase_date: new Date().toISOString().split('T')[0],
      bill_no: '',
      total_amount: undefined as any,
      discount: undefined as any,
      is_total_percent: false,
      cash_paid: undefined as any,
      remarks: '',
      items: [],
      total_qty: undefined as any,
      item_summary: ''
    };
    this.supplierBalance = 0;
    this.supplierSearchTerm = '';
    this.highlightedIndex = -1;
  }

  // --- Keyboard Helpers ---
  handleSelectorKey(event: any, type: 'supplier' | 'product') {
    if (event && (event.key === ' ' || event.key === 'Enter')) {
      event.preventDefault();
      if (type === 'supplier') this.toggleSupplierDropdown();
      else if (type === 'product') this.toggleProductDropdown();
    }
  }

  handleSearchKeyDown(event: any, type: 'supplier' | 'product') {
    if (!event) return;
    if (type === 'supplier') {
      const list = this.filteredSuppliers;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.highlightedIndex = (this.highlightedIndex + 1) % list.length;
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        this.highlightedIndex = (this.highlightedIndex - 1 + list.length) % list.length;
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const index = this.highlightedIndex >= 0 ? this.highlightedIndex : 0;
        if (list.length > 0) this.selectSupplier(list[index]);
      } else if (event.key === 'Escape') {
        this.showSupplierDropdown = false;
      }
    } else {
      const list = this.filteredProducts;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.highlightedIndex = (this.highlightedIndex + 1) % list.length;
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        this.highlightedIndex = (this.highlightedIndex - 1 + list.length) % list.length;
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const index = this.highlightedIndex >= 0 ? this.highlightedIndex : 0;
        if (list.length > 0) this.selectProduct(list[index]);
      } else if (event.key === 'Escape') {
        this.showProductDropdown = false;
      }
    }
  }
}
