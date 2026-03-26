import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, ActivatedRoute } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { SettlementService } from '../../core/services/settlement.service';
import { CustomerService } from '../../core/services/customer.service';
import { QuotaService } from '../../core/services/quota.service';
import { LedgerService } from '../../core/services/ledger.service';
import { Quota, LedgerRecord } from '../../core/models/settlement.model';
import { Customer } from '../../core/models/customer.model';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-settlement',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './settlement.page.html',
  styleUrls: ['./settlement.page.scss']
})
export class SettlementPage implements OnInit {

  filters = {
    customer: '',
    from: new Date().toLocaleDateString('en-CA'),
    to: new Date().toLocaleDateString('en-CA')
  };

  rateToApply = undefined as any;
  receiveAmount = undefined as any;
  paymentDate = new Date().toLocaleDateString('en-CA');
  totalBlocks = 0;
  totalAmount = 0;
  customers: Customer[] = [];
  ledger: any[] = [];
  activeQuota?: Quota;
  quotaUsage = 0;

  summary = {
    debit: 0,
    credit: 0,
    balance: 0
  };

  // NEW: Customer List Props
  filteredCustomers: Customer[] = [];
  customerSearchTerm = '';
  showCustomerTable = false;
  editingCustomer: any = null;
  isEditModalOpen = false;

  // NEW: Ledger Edit Props
  editingLedgerRecord: any = null;
  isLedgerEditModalOpen = false;
  isViewOnly = false;

  constructor(
    private settlementService: SettlementService,
    private customerService: CustomerService,
    private quotaService: QuotaService,
    private ledgerService: LedgerService,
    private route: ActivatedRoute
  ) { }

  ngOnInit() {
    this.refreshData();

    // Set default 'from' date to current local date
    this.filters.from = new Date().toLocaleDateString('en-CA');

    // Check if we are in view only mode
    this.route.queryParams.subscribe(params => {
      this.isViewOnly = params['mode'] === 'viewOnly';
    });
  }

  ionViewWillEnter() {
    this.refreshData();
  }

  async refreshData() {
    this.customers = await this.customerService.loadFromSupabase();
    this.filterSummaryTable();
  }

  filterSummaryTable() {
    const term = this.customerSearchTerm.toLowerCase();
    this.filteredCustomers = this.customers.filter(c =>
      c.name.toLowerCase().includes(term) ||
      (c.phone && c.phone.includes(term)) ||
      (c.zone && c.zone.toLowerCase().includes(term))
    );
  }

  toggleCustomerTable() {
    this.showCustomerTable = !this.showCustomerTable;
  }

  selectCustomerFromTable(name: string) {
    this.filters.customer = name;
    this.showCustomerTable = false;
    this.fetchLedger();
  }

  editCustomer(customer: Customer) {
    this.editingCustomer = { ...customer };
    this.isEditModalOpen = true;
  }

  closeEditModal() {
    this.isEditModalOpen = false;
    this.editingCustomer = null;
  }

  async saveCustomer() {
    if (!this.editingCustomer.name) {
      Swal.fire('Error', 'Name is required', 'error');
      return;
    }

    const res = await this.customerService.save(this.editingCustomer);
    if (res.success) {
      Swal.fire('Success', 'Customer details updated', 'success');
      this.closeEditModal();
      await this.refreshData();

      // If the edited customer was the one currently selected, refresh ledger
      if (this.filters.customer === this.editingCustomer.name) {
        this.fetchLedger();
      }
    } else {
      Swal.fire('Error', res.error || 'Update failed', 'error');
    }
  }

  async fetchLedger() {
    if (!this.filters.customer) return;

    // Fetch active quota info
    await this.quotaService.loadFromSupabase();

    const today = new Date().toISOString().split('T')[0];
    this.activeQuota = this.quotaService.getActiveQuota(this.filters.customer);

    // FETCH LATEST FROM SUPABASE
    await this.ledgerService.loadRecordsFromSupabase(this.filters.customer);
    this.quotaUsage = this.ledgerService.getTodayUsageCount(this.filters.customer, today);

    this.settlementService.getLedger(this.filters.customer, this.filters.from, this.filters.to)
      .subscribe((res: any) => {
        const initialRow: LedgerRecord = {
          id: 0,
          date: this.filters.from,
          description: 'Opening Balance (Carried Forward)',
          debit: res.initialBalance > 0 ? res.initialBalance : 0,
          credit: res.initialBalance < 0 ? Math.abs(res.initialBalance) : 0,
          customer_name: this.filters.customer
        };

        // Individual entries
        const sortedData = res.data.sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime());

        // Final Ledger includes the initial carry forward
        this.ledger = this.groupByDate([initialRow, ...sortedData]);
        this.calculateSummary();
      });
  }

  groupByDate(records: LedgerRecord[]): any[] {
    const grouped: { [key: string]: any } = {};

    records.forEach(record => {
      const dateKey = record.date;

      if (!grouped[dateKey]) {
        grouped[dateKey] = {
          date: record.date,
          description: record.description,
          quota_qty: 0,
          quota_rate: record.quota_rate || 0,
          quota_total: 0,
          market_qty: 0,
          market_rate: record.market_rate || 0,
          market_total: 0,
          debit: 0,
          credit: 0,
          isOpeningBalance: record.id === 0,
          id: record.id, // Keep ID for potential single-entry actions
          rawRecords: [record]
        };
      } else {
        grouped[dateKey].rawRecords.push(record);
      }

      const g = grouped[dateKey];

      // Update rates if not set or zero
      const rRate = Number(record.rate || 0);
      let qRate = Number(record.quota_rate || 0);
      const mRate = Number(record.market_rate || 0);

      // Legacy Fallback: If qRate is 0, try to use activeQuota deal rate
      if (!qRate && this.activeQuota) qRate = this.activeQuota.dealRate;

      if (!g.quota_rate && qRate) g.quota_rate = qRate;
      if (!g.market_rate && mRate) g.market_rate = mRate;
      // If market_rate missing, try to infer from a record that isn't quota
      if (!g.market_rate && rRate !== qRate) g.market_rate = rRate;

      // If it's a sale with quantity
      const qty = Number(record.qty || 0);
      if (qty > 0) {
        if (rRate === qRate && qRate > 0) {
          g.quota_qty += qty;
          g.quota_total += (qty * rRate);
        } else {
          g.market_qty += qty;
          g.market_total += (qty * rRate);
        }
      }

      // Sum totals
      g.debit += Number(record.debit || 0);
      g.credit += Number(record.credit || 0);

      // Update description if it's not the opening balance
      if (!g.isOpeningBalance && g.description !== record.description) {
        if (!g.description.includes(record.description)) {
          g.description += ` | ${record.description}`;
        }
      }
    });

    return Object.values(grouped).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }

  calculateSummary() {
    this.summary.debit = this.ledger.reduce((sum, r) => sum + (r.debit || 0), 0);
    this.summary.credit = this.ledger.reduce((sum, r) => sum + (r.credit || 0), 0);
    this.summary.balance = this.summary.debit - this.summary.credit;

    // Totals for the legacy footer
    this.totalBlocks = this.ledger.reduce((sum, r) => sum + (r.qty || 0), 0);
    this.totalAmount = this.summary.debit; // We'll show both in HTML now
  }

  async applyRate() {
    if (!this.filters.customer || this.rateToApply <= 0) {
      Swal.fire('Warning', 'Select customer and set valid rate', 'warning');
      return;
    }

    const { isConfirmed } = await Swal.fire({
      title: 'Apply Rate?',
      text: `Apply Rs. ${this.rateToApply} to all records in this range? Quota rates will be respected automatically.`,
      icon: 'question',
      showCancelButton: true
    });

    if (isConfirmed) {
      await this.settlementService.applyRate({
        customer_name: this.filters.customer,
        from_date: this.filters.from,
        to_date: this.filters.to,
        manual_rate: this.rateToApply
      });

      Swal.fire({
        icon: 'success',
        title: 'Rates Applied',
        text: 'Account ledger has been synchronized with the new rate!',
        timer: 2000
      });
      this.fetchLedger();
    }
  }
  async postPayment() {
    if (!this.filters.customer || this.receiveAmount <= 0) {
      Swal.fire('Error', 'Enter amount and select customer', 'warning');
      return;
    }

    this.settlementService.postPayment(this.filters.customer, this.receiveAmount, this.paymentDate)
      .subscribe(() => {
        Swal.fire('Success', 'Payment Recorded', 'success');
        this.receiveAmount = 0;
        this.fetchLedger();
      });
  }

  // NEW: Ledger Record Editing
  editLedgerRow(row: LedgerRecord) {
    if (this.isViewOnly || row.id === 0) return; // Ignore Opening Balance dummy row and view-only mode
    this.editingLedgerRecord = { ...row };
    this.isLedgerEditModalOpen = true;
  }

  closeLedgerEditModal() {
    this.isLedgerEditModalOpen = false;
    this.editingLedgerRecord = null;
  }

  async saveLedgerEdit() {
    if (!this.editingLedgerRecord) return;

    await this.ledgerService.updateCustomerEntry(this.editingLedgerRecord);
    Swal.fire('Success', 'Entry updated successfully', 'success');
    this.closeLedgerEditModal();
    this.fetchLedger();
  }

  async confirmDeleteLedgerRow(row: LedgerRecord) {
    if (this.isViewOnly || row.id === 0) return;

    const { isConfirmed } = await Swal.fire({
      title: 'Delete Entry?',
      text: `Are you sure you want to delete this entry: "${row.description}"? This will affect the customer balance!`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      confirmButtonText: 'Yes, delete it!'
    });

    if (isConfirmed) {
      await this.ledgerService.deleteCustomerEntry(row.id, row.customer_name);
      Swal.fire('Deleted!', 'Entry has been removed.', 'success');
      this.fetchLedger();
    }
  }
}
