import { Component, OnInit, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { walletOutline, createOutline, trashOutline, printOutline, arrowBackOutline } from 'ionicons/icons';
import { VoucherService } from '../../../core/services/voucher.service';
import { CustomerService } from '../../../core/services/customer.service';
import { SupplierService } from '../../../core/services/supplier.service';
import { Voucher, VoucherRow, AccountOption } from '../../../core/models/voucher.model';
import { BankService } from '../../../core/services/bank.service';
import { Bank } from '../../../core/models/bank.model';
import { SystemService, CompanySettings } from '../../../core/services/system.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-voucher-entry',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './voucher-entry.page.html',
  styleUrls: ['./voucher-entry.page.scss']
})
export class VoucherEntryPage implements OnInit {
  type: string = 'CR';
  pageTitle: string = 'Cash Receipt';

  voucher: Voucher = {
    date: new Date().toISOString().split('T')[0],
    voucher_number: '',
    rows: []
  };

  accounts: AccountOption[] = [];
  groupedAccounts: { [key: string]: string[] } = {
    'Customer': [],
    'Supplier': [],
    'Income': []
  };

  filteredGroupedAccounts: { type: string, names: string[] }[] = [];

  currentRow: VoucherRow = {
    account: '',
    description: '',
    amount: undefined as any,
    ref_no: '',
    chq_no: '',
    chq_date: ''
  };

  showDropdown = false;
  totalAmount = 0;
  banks: Bank[] = [];

  @ViewChild('accInput') accInput!: ElementRef;
  @ViewChild('descInput') descInput!: ElementRef;
  @ViewChild('refInput') refInput!: ElementRef;
  @ViewChild('chqNoInput') chqNoInput!: ElementRef;
  @ViewChild('chqDateInput') chqDateInput!: ElementRef;
  @ViewChild('amtInput') amtInput!: ElementRef;

  company: CompanySettings;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private voucherService: VoucherService,
    private customerService: CustomerService,
    private supplierService: SupplierService,
    private bankService: BankService,
    private systemService: SystemService
  ) {
    addIcons({ walletOutline, createOutline, trashOutline, printOutline, arrowBackOutline });
    this.company = this.systemService.getSettings();
  }

  isEdit = false;
  editId: string | null = null;

  ngOnInit() {
    this.route.params.subscribe(params => {
      this.type = params['type']?.toUpperCase() || 'CR';
      this.setPageIdentity();
      this.loadInitialData();
    });

    // Handle edit mode via query params
    this.route.queryParams.subscribe(qp => {
      if (qp['id']) {
        this.editId = qp['id'];
        this.isEdit = true;
        const existing = this.voucherService.getById(this.editId!);
        if (existing) {
          this.voucher = JSON.parse(JSON.stringify(existing));
          this.totalAmount = (this.voucher.rows || []).reduce((s: number, r: any) => s + (Number(r.amount) || 0), 0);
        }
      }
    });
  }

  setPageIdentity() {
    const titles: { [key: string]: string } = {
      'CR': 'Cash Receipt',
      'CP': 'Cash Payment',
      'BR': 'Bank Receipt',
      'BP': 'Bank Payment'
    };
    this.pageTitle = titles[this.type] || 'Voucher';
  }

  async loadInitialData() {
    this.voucherService.getNextNumber(this.type).subscribe(res => {
      this.voucher.voucher_number = res.nextNumber;
    });

    // Ensure we have fresh accounts from DB
    await this.customerService.loadFromSupabase();
    await this.supplierService.loadFromSupabase();
    
    this.bankService.getBanks().subscribe(res => {
      this.banks = res;
      // Default bank_id based on type
      if (this.type === 'CR' || this.type === 'CP') {
        const cash = this.banks.find(b => b.name.toLowerCase().includes('cash'));
        if (cash) this.voucher.bank_id = cash.id;
      } else if (this.type === 'BR' || this.type === 'BP') {
        const bank = this.banks.find(b => !b.name.toLowerCase().includes('cash'));
        if (bank) this.voucher.bank_id = bank.id;
      }
    });

    this.voucherService.getAccounts().subscribe(res => {
      this.accounts = res.data;
      this.groupAccounts();
    });
  }

  groupAccounts() {
    this.groupedAccounts = {};
    this.accounts.forEach(acc => {
      if (!this.groupedAccounts[acc.type]) {
        this.groupedAccounts[acc.type] = [];
      }
      this.groupedAccounts[acc.type].push(acc.account_name);
    });
  }

  filterAccounts() {
    const term = this.currentRow.account.toLowerCase();
    if (!term) {
      this.filteredGroupedAccounts = Object.keys(this.groupedAccounts).map(type => ({
        type,
        names: this.groupedAccounts[type]
      })).filter(g => g.names.length > 0);
      this.showDropdown = true;
      return;
    }

    this.filteredGroupedAccounts = Object.keys(this.groupedAccounts).map(type => ({
      type,
      names: this.groupedAccounts[type].filter(name => name.toLowerCase().includes(term))
    })).filter(g => g.names.length > 0);

    this.showDropdown = this.filteredGroupedAccounts.length > 0;
  }

  selectAccount(acc: string) {
    this.currentRow.account = acc;
    this.showDropdown = false;
    setTimeout(() => this.descInput.nativeElement.focus(), 100);
  }

  handleEnter(field: string) {
    if (field === 'acc') {
      if (this.currentRow.account) {
        this.showDropdown = false;
        this.descInput.nativeElement.focus();
      }
    } else if (field === 'desc') {
      this.refInput.nativeElement.focus();
    } else if (field === 'ref') {
      this.chqNoInput.nativeElement.focus();
    } else if (field === 'chqNo') {
      this.chqDateInput.nativeElement.focus();
    } else if (field === 'chqDate') {
      this.amtInput.nativeElement.focus();
    } else if (field === 'amt') {
      this.addRow();
    }
  }

  addRow() {
    if (!this.currentRow.account || !this.currentRow.amount) {
      return;
    }
    this.voucher.rows.push({ ...this.currentRow });
    this.calculateTotal();
    this.currentRow = { account: '', description: '', amount: undefined as any, ref_no: '', chq_no: '', chq_date: '' };
    setTimeout(() => this.accInput.nativeElement.focus(), 100);
  }

  editRow(index: number) {
    const row = this.voucher.rows[index];
    this.currentRow = { ...row };
    this.voucher.rows.splice(index, 1);
    this.calculateTotal();
    this.accInput.nativeElement.focus();
  }

  removeRow(index: number) {
    this.voucher.rows.splice(index, 1);
    this.calculateTotal();
  }

  calculateTotal() {
    this.totalAmount = this.voucher.rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  }

  isLoading = false;

  async saveVoucher() {
    if (this.voucher.rows.length === 0) {
      Swal.fire('Warning', 'Add at least one entry!', 'warning');
      return;
    }

    this.isLoading = true;
    try {
      await this.voucherService.saveVoucher(this.type, this.voucher);
      this.isLoading = false;
      Swal.fire({ icon: 'success',
        title: '✅ Receipt Posted!',
        text: `${this.pageTitle} has been recorded successfully.`,
        timer: 1500,
        showConfirmButton: false
      }).then(() => {
        this.router.navigate(['/dashboard']);
      });
    } catch (err) {
      this.isLoading = false;
      Swal.fire('Error', 'Failed to save voucher', 'error');
    }
  }

  printVoucher() {
    window.print();
  }

  downloadPDF() {
    const originalTitle = document.title;
    document.title = `${this.type}_${this.voucher.voucher_number}`;
    window.print();
    document.title = originalTitle;
  }

  shareWhatsApp() {
    const fmt = (n: number) => Number(n || 0).toLocaleString();
    const date = this.voucher.date
      ? new Date(this.voucher.date).toLocaleDateString('en-GB', {day:'2-digit', month:'short', year:'numeric'})
      : 'N/A';
    const lines: string[] = [
      `*${this.company?.name || 'Iceflow ERP'}*`,
      ``,
      `*💳 ${this.pageTitle.toUpperCase()} VOUCHER*`,
      `━━━━━━━━━━━━━━━━━━━━━━━━`,
      `*Voucher #:* ${this.voucher.voucher_number}`,
      `*Date:* ${date}`,
      `━━━━━━━━━━━━━━━━━━━━━━━━`,
    ];
    this.voucher.rows.forEach(row => {
      lines.push(`  • *${row.account}*: Rs ${fmt(row.amount)}`);
      if (row.description) lines.push(`    _${row.description}_`);
    });
    lines.push(
      `━━━━━━━━━━━━━━━━━━━━━━━━`,
      `*TOTAL: Rs ${fmt(this.totalAmount)}*`,
      ``,
      `_Powered by Iceflow ERP_`
    );
    const text = encodeURIComponent(lines.join('\n'));
    window.open(`https://wa.me/?text=${text}`, '_blank');
  }
}
