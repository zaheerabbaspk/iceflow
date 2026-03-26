import { Component, OnInit, ElementRef, ViewChild, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { SalesService } from '../../../core/services/sales.service';
import { QuotaService } from '../../../core/services/quota.service';
import { CustomerService } from '../../../core/services/customer.service';
import { ProductService } from '../../../core/services/product.service';
import { LedgerService } from '../../../core/services/ledger.service';
import { Sale, SaleItem } from '../../../core/models/transaction.model';
import { Customer } from '../../../core/models/customer.model';
import { Quota } from '../../../core/models/settlement.model';
import { Product } from '../../../core/models/product.model';
import { SystemService, CompanySettings } from '../../../core/services/system.service';
import Swal from 'sweetalert2';
import { addIcons } from 'ionicons';
import {
  fileTrayFullOutline,
  listOutline,
  chevronDownOutline,
  trashOutline,
  chatboxEllipsesOutline,
  checkmarkDoneCircleOutline,
  printOutline,
  arrowBackOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-sales-entry',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './sales-entry.page.html',
  styleUrls: ['./sales-entry.page.scss']
})
export class SalesEntryPage implements OnInit {

  sale: Sale = {
    invoice_no: 'SL-' + Math.floor(1000 + Math.random() * 9000),
    manual_ref: '',
    customer_name: '',
    sale_date: new Date().toLocaleDateString('en-CA'),
    gross_total: undefined as any,
    total_discount: undefined as any,
    is_perc_total: false,
    cash_paid: undefined as any,
    old_ledger: undefined as any,
    remarks: '',
    items: []
  };
  
  isEdit = false;
  company!: CompanySettings;

  customers: Customer[] = [];
  filteredCustomers: Customer[] = [];
  activeQuota: Quota | undefined;

  products: Product[] = [];
  filteredProducts: Product[] = [];

  currentItem: SaleItem = {
    name: '',
    desc: '',
    qty: undefined as any,
    rate: undefined as any,
    disc: undefined as any,
    is_perc: false,
    total: 0
  };

  quotaInfo: any = {
    isApplied: false,
    quotaQty: 0,
    excessQty: 0,
    dealRate: 0,
    marketRate: 0,
    usedToday: 0
  };

  showCustomerDropdown = false;
  showProductDropdown = false;
  customerSearchTerm = '';
  productSearchTerm = '';
  highlightedIndex = -1;

  @ViewChild('dateInput') dateInput!: ElementRef;
  @ViewChild('refInput') refInput!: ElementRef;
  @ViewChild('customerInput') customerInput!: ElementRef;
  @ViewChild('itemInput') itemInput!: ElementRef;
  @ViewChild('descInput') descInput!: ElementRef;
  @ViewChild('qtyInput') qtyInput!: ElementRef;
  @ViewChild('rateInput') rateInput!: ElementRef;
  @ViewChild('discInput') discInput!: ElementRef;
  @ViewChild('totalDiscInput') totalDiscInput!: ElementRef;
  @ViewChild('cashInput') cashInput!: ElementRef;

  constructor(
    private salesService: SalesService,
    private quotaService: QuotaService,
    private customerService: CustomerService,
    private productService: ProductService,
    private systemService: SystemService,
    private ledgerService: LedgerService,
    private route: ActivatedRoute,
    private router: Router
  ) {
    addIcons({
      fileTrayFullOutline,
      listOutline,
      chevronDownOutline,
      trashOutline,
      chatboxEllipsesOutline,
      checkmarkDoneCircleOutline,
      printOutline,
      arrowBackOutline
    });
  }

  async ngOnInit() {
    await this.customerService.loadFromSupabase();
    await this.productService.loadFromSupabase();
    await this.quotaService.loadFromSupabase();
    this.company = this.systemService.getSettings();

    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.isEdit = true;
        const existingSale = this.salesService.getById(id);
        if (existingSale) {
          // Deep copy to avoid direct mutation before save
          this.sale = JSON.parse(JSON.stringify(existingSale));
          // If editing, gross_total and cash_paid might be 0, but if we want them blank for entry, 
          // we check if they exist. Usually for edit we show existing values.
        } else {
          Swal.fire('Error', 'Sale not found locally.', 'error');
          this.router.navigate(['/sales/list']);
        }
      }
    });
    
    // Subscribe to reactive product updates
    this.productService.products$.subscribe(items => {
      this.products = items;
      this.filteredProducts = items;
    });
    
    this.loadOptions();
  }

  loadOptions() {
    this.customers = this.customerService.getAll();
    this.filteredCustomers = this.customers; // Initialize with all customers
  }

  // --- Customer Search ---
  toggleCustomerDropdown() {
    this.showCustomerDropdown = !this.showCustomerDropdown;
    if (this.showCustomerDropdown) {
      this.customerSearchTerm = '';
      this.filteredCustomers = this.customers;
      this.highlightedIndex = -1;
      setTimeout(() => {
        const el = document.querySelector('.dropdown-search-input') as HTMLInputElement;
        el?.focus();
      }, 100);
    }
  }

  filterCustomers() {
    const term = this.customerSearchTerm.toLowerCase();
    this.filteredCustomers = this.customers.filter(c =>
      c.name.toLowerCase().includes(term)
    );
  }

  async selectCustomer(c: Customer) {
    this.sale.customer_name = c.name;
    this.sale.old_ledger = c.balance || 0;
    
    // Live Quota & Usage Check
    await this.quotaService.loadFromSupabase();
    const q = this.quotaService.getActiveQuota(c.name);
    this.activeQuota = q;
    
    if (q) {
      const date = this.sale.sale_date || new Date().toLocaleDateString('en-CA');
      let used = await this.ledgerService.getTodayUsageFromSupabase(c.name, date);
      
      // If editing, subtract current items from 'used' so they don't count against themselves
      if (this.isEdit) {
        const currentQty = this.sale.items
          .filter(i => i.name.toLowerCase().includes('ice') || i.name.toLowerCase().includes('block'))
          .reduce((sum, i) => sum + (i.qty || 0), 0);
        used = Math.max(0, used - currentQty);
      }
      
      this.quotaInfo.usedToday = used;
    } else {
      this.quotaInfo.usedToday = 0;
    }

    this.showCustomerDropdown = false;
    this.calculateGrossTotal();
    this.focusNative(this.itemInput);
  }

  async onDateChange() {
    if (this.sale.customer_name) {
      const q = this.quotaService.getActiveQuota(this.sale.customer_name);
      this.activeQuota = q;
      if (q) {
        const date = this.sale.sale_date || new Date().toLocaleDateString('en-CA');
        let used = await this.ledgerService.getTodayUsageFromSupabase(this.sale.customer_name, date);
        
        if (this.isEdit) {
          const currentQty = this.sale.items
            .filter(i => i.name.toLowerCase().includes('ice') || i.name.toLowerCase().includes('block'))
            .reduce((sum, i) => sum + (i.qty || 0), 0);
          used = Math.max(0, used - currentQty);
        }
        
        this.quotaInfo.usedToday = used;
      } else {
        this.quotaInfo.usedToday = 0;
      }
      this.calculateItemTotal();
      this.calculateGrossTotal();
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.form-group.relative')) {
      this.showCustomerDropdown = false;
      this.showProductDropdown = false;
    }
  }

  // --- Product Search ---
  toggleProductDropdown() {
    this.showProductDropdown = !this.showProductDropdown;
    if (this.showProductDropdown) {
      this.productSearchTerm = '';
      this.filteredProducts = this.products;
      this.highlightedIndex = -1;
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

  selectProduct(p: Product) {
    this.currentItem.name = p.item_name;
    this.currentItem.rate = p.item_price || p.purchase_rate;
    this.showProductDropdown = false;
    this.productSearchTerm = '';
    this.calculateItemTotal();
    this.focusNative(this.qtyInput);
  }

  calculateItemTotal() {
    const currentCartQty = this.sale.items
      .filter(i => i.name === this.currentItem.name)
      .reduce((sum, i) => sum + i.qty, 0);

    const calc = this.salesService.calculateItemTotalWithQuota(
      this.sale.customer_name,
      this.currentItem.name,
      this.currentItem.qty || 0,
      this.currentItem.rate || 0,
      this.currentItem.disc || 0,
      this.currentItem.is_perc || false,
      currentCartQty,
      this.quotaInfo.usedToday
    );

    this.currentItem.total = calc.total;
    this.quotaInfo = {
      isApplied: calc.isQuotaApplied,
      quotaQty: calc.quotaQty,
      excessQty: calc.excessQty,
      dealRate: calc.dealRate,
      marketRate: calc.marketRate
    };
  }

  handleEnter(currentField: string, event?: Event) {
    if (event) event.preventDefault();

    switch (currentField) {
      case 'date':
        this.focusNative(this.refInput);
        break;
      case 'ref':
        this.focusNative(this.customerInput);
        break;
      case 'customer':
        if (!this.sale.customer_name) {
          Swal.fire({ toast: true, position: 'top', icon: 'warning', title: 'Customer is required', timer: 1500, showConfirmButton: false });
          return;
        }
        this.showCustomerDropdown = false;
        setTimeout(() => document.getElementById('itemSelector')?.focus(), 100);
        break;
      case 'item':
        this.toggleProductDropdown();
        break;
      case 'desc':
        this.focusNative(this.qtyInput);
        break;
      case 'qty':
        if (!this.currentItem.qty || this.currentItem.qty <= 0) {
          Swal.fire({ toast: true, position: 'top', icon: 'warning', title: 'Enter a valid quantity', timer: 1500, showConfirmButton: false });
          return;
        }
        this.focusNative(this.rateInput);
        break;
      case 'rate':
        this.focusNative(this.discInput);
        break;
      case 'disc':
        this.addItem();
        break;
      case 'totalDisc':
        this.focusNative(this.cashInput);
        break;
      case 'cash':
        this.postSale();
        break;
    }
  }

  /** Reusable focus helper — works for both native <input> and Ionic inputs */
  private focusNative(ref: ElementRef | undefined, delay = 60) {
    if (!ref) return;
    setTimeout(() => {
      const el = ref.nativeElement;
      if (el?.setFocus) { el.setFocus(); } else if (el?.focus) { el.focus(); }
    }, delay);
  }

  addItem() {
    if (!this.currentItem.name || !this.currentItem.qty) {
      return;
    }
    // Round QTY to nearest 0.5 as per legacy logic
    const totalQty = Math.round(this.currentItem.qty * 2) / 2;

    // Check if we need to split based on quotaInfo (from calculateItemTotal)
    if (this.quotaInfo.isApplied && this.quotaInfo.quotaQty > 0 && this.quotaInfo.excessQty > 0) {
      // 1. Add Quota Portion
      this.sale.items.push({
        ...this.currentItem,
        qty: this.quotaInfo.quotaQty,
        rate: this.quotaInfo.dealRate,
        total: this.quotaInfo.quotaQty * this.quotaInfo.dealRate,
        quota_rate: this.quotaInfo.dealRate,
        market_rate: this.quotaInfo.marketRate
      });

      // 2. Add Market Portion
      this.sale.items.push({
        ...this.currentItem,
        qty: this.quotaInfo.excessQty,
        rate: this.quotaInfo.marketRate,
        total: this.quotaInfo.excessQty * this.quotaInfo.marketRate,
        quota_rate: this.quotaInfo.dealRate,
        market_rate: this.quotaInfo.marketRate
      });
    } else {
      // Normal addition (fully quota, fully market, or non-quota item)
      this.currentItem.qty = totalQty;
      this.calculateItemTotal(); // Recalculate total after rounding
      this.sale.items.push({
        ...this.currentItem,
        quota_rate: this.quotaInfo.dealRate,
        market_rate: this.quotaInfo.marketRate
      });
    }

    this.calculateGrossTotal();
    this.currentItem = {
      name: '', desc: '',
      qty: undefined as any,
      rate: undefined as any,
      disc: undefined as any,
      is_perc: false, total: 0
    };
    this.quotaInfo = { isApplied: false, quotaQty: 0, excessQty: 0, dealRate: 0, marketRate: 0 };
    setTimeout(() => document.getElementById('itemSelector')?.focus(), 100);
  }

  removeItem(index: number) {
    this.sale.items.splice(index, 1);
    this.calculateGrossTotal();
  }

  calculateGrossTotal() {
    const itemsTotal = this.sale.items.reduce((sum, item) => sum + (item.total || 0), 0);
    const discInput = this.sale.total_discount || 0;
    const extraDisc = this.sale.is_perc_total ? (itemsTotal * (discInput / 100)) : discInput;
    this.sale.gross_total = itemsTotal - extraDisc;
  }

  getItemsTotal(): number {
    return this.sale.items.reduce((sum, item) => sum + item.total, 0);
  }

  getNetDue(): number {
    const total = (Number(this.sale.gross_total) || 0) + (Number(this.sale.old_ledger) || 0) - (Number(this.sale.cash_paid) || 0);
    return Math.max(0, total);
  }

  getItemsTotalQty(): number {
    return this.sale.items.reduce((sum, item) => sum + (item.qty || 0), 0);
  }

  getItemsTotalDisc(): number {
    return this.sale.items.reduce((sum, item) => sum + (item.disc || 0), 0);
  }

  isLoading = false;

  async postSale() {
    if (this.currentItem.name && this.currentItem.qty) {
      this.addItem();
    }
    if (this.sale.items.length === 0) {
      Swal.fire('Warning', 'Add items first!', 'warning');
      return;
    }

    this.isLoading = true;
    try {
      await this.salesService.save(this.sale);
      this.isLoading = false;
      Swal.fire({ title: '✅ Sale Finalized!',
        text: `Invoice ${this.sale.invoice_no} has been recorded.`,
        icon: 'success',
        timer: 2000,
        showConfirmButton: false
      }).then(() => {
        if (this.isEdit) {
          this.router.navigate(['/sales/list']);
        } else {
          this.resetForm();
        }
      });
    } catch (err) {
      this.isLoading = false;
      Swal.fire('Error', 'Failed to post sale', 'error');
    }
  }

  resetForm() {
    this.sale = {
      invoice_no: 'SL-' + Math.floor(1000 + Math.random() * 9000),
      manual_ref: '',
      customer_name: '',
      sale_date: new Date().toLocaleDateString('en-CA'),
      gross_total: undefined as any,
      total_discount: undefined as any,
      is_perc_total: false,
      cash_paid: undefined as any,
      old_ledger: undefined as any,
      remarks: '',
      items: []
    };
    this.activeQuota = undefined;
    this.customerSearchTerm = '';
    this.highlightedIndex = -1;
    setTimeout(() => this.focusNative(this.customerInput), 100);
  }

  // --- Keyboard Helpers ---
  handleSelectorKey(event: any, type: 'customer' | 'product') {
    if (event && (event.key === ' ' || event.key === 'Enter')) {
      event.preventDefault();
      if (type === 'customer') this.toggleCustomerDropdown();
      else if (type === 'product') this.toggleProductDropdown();
    }
  }

  handleSearchKeyDown(event: any, type: 'customer' | 'product') {
    if (!event) return;
    if (type === 'customer') {
      const list = this.filteredCustomers;
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.highlightedIndex = (this.highlightedIndex + 1) % list.length;
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        this.highlightedIndex = (this.highlightedIndex - 1 + list.length) % list.length;
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const index = this.highlightedIndex >= 0 ? this.highlightedIndex : 0;
        if (list.length > 0) this.selectCustomer(list[index]);
      } else if (event.key === 'Escape') {
        this.showCustomerDropdown = false;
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

  printReceipt() {
    window.print();
  }

  downloadPDF() {
    const originalTitle = document.title;
    document.title = `Invoice_${this.sale.invoice_no}_${this.sale.customer_name}`;
    window.print();
    document.title = originalTitle;
  }

  shareWhatsApp() {
    const fmt = (n: number) => Number(n || 0).toLocaleString();
    const invDate = this.sale.sale_date
      ? new Date(this.sale.sale_date).toLocaleDateString('en-GB', {day:'2-digit', month:'short', year:'numeric'})
      : 'N/A';
    const lines: string[] = [
      `*${this.company?.name || 'Iceflow ERP'}*`,
      `_${this.company?.address || ''}_`,
      ``,
      `*🧾 SALES INVOICE*`,
      `━━━━━━━━━━━━━━━━━━━━━━━━`,
      `*Invoice #:* ${this.sale.invoice_no}`,
      `*Customer:* ${this.sale.customer_name}`,
      `*Date:* ${invDate}`,
      `━━━━━━━━━━━━━━━━━━━━━━━━`,
    ];
    this.sale.items.forEach(item => {
      lines.push(`  • ${item.name} x${item.qty} @ ${item.rate} = Rs ${fmt(item.total)}`);
    });
    lines.push(
      `━━━━━━━━━━━━━━━━━━━━━━━━`,
      `*Sub Total:* Rs ${fmt(this.getItemsTotal())}`,
      `*Discount:* Rs ${fmt(this.getItemsTotal() - (this.sale.gross_total || 0))}`,
      `*GRAND TOTAL: Rs ${fmt(this.sale.gross_total)}*`,
      `*Cash Paid:* Rs ${fmt(this.sale.cash_paid)}`,
      `*Balance Due:* Rs ${fmt(this.getNetDue())}`,
      ``,
      `_Thank you for your business!_`,
      `_Powered by Iceflow ERP_`
    );
    const text = encodeURIComponent(lines.join('\n'));
    window.open(`https://wa.me/?text=${text}`, '_blank');
  }
}
