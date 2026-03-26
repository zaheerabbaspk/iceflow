import { Component, OnInit, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { VoucherService } from '../../../core/services/voucher.service';
import { Voucher, VoucherRow, AccountOption } from '../../../core/models/voucher.model';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-jv-entry',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './jv-entry.page.html',
  styleUrls: ['./jv-entry.page.scss']
})
export class JVEntryPage implements OnInit, AfterViewInit {
  voucher: Voucher = {
    date: new Date().toISOString().split('T')[0],
    voucher_number: 'AUTO-GEN',
    rows: []
  };

  accounts: AccountOption[] = [];
  groupedAccounts: { type: string; accounts: AccountOption[] }[] = [];

  currentRow: VoucherRow = { account: '', description: '', amount: undefined as any, debit: undefined as any, credit: undefined as any };

  totalDebit = 0;
  totalCredit = 0;

  @ViewChild('accountSelect') accountSelect!: ElementRef;
  @ViewChild('descriptionInput') descriptionInput!: ElementRef;
  @ViewChild('debitInput') debitInput!: ElementRef;
  @ViewChild('creditInput') creditInput!: ElementRef;

  constructor(
    private router: Router,
    private voucherService: VoucherService
  ) { }

  ngOnInit() {
    this.voucherService.getNextNumber('JV').subscribe(res => {
      this.voucher.voucher_number = res.nextNumber;
    });
    this.voucherService.getAccounts().subscribe(res => {
      this.accounts = res.data;
      this.groupAccounts();
    });
  }

  ngAfterViewInit() {
    setTimeout(() => {
      this.focusField('account');
    }, 500);
  }

  groupAccounts() {
    const typeOrder = ['Customer', 'Supplier', 'Bank', 'Equity', 'Expense', 'Partner'];
    const map: { [key: string]: AccountOption[] } = {};
    for (const acc of this.accounts) {
      if (!map[acc.type]) map[acc.type] = [];
      map[acc.type].push(acc);
    }
    this.groupedAccounts = typeOrder
      .filter(t => map[t])
      .map(t => ({ type: t, accounts: map[t] }));
  }

  addRow() {
    if (!this.currentRow.account || (this.currentRow.debit === 0 && this.currentRow.credit === 0)) {
      Swal.fire('Error', 'Please select account and set either Debit or Credit', 'error');
      return;
    }
    this.voucher.rows.push({ ...this.currentRow });
    this.calculateTotals();
    this.currentRow = { account: '', description: '', amount: undefined as any, debit: undefined as any, credit: undefined as any };
    
    // Return focus to account selector
    setTimeout(() => {
      this.accountSelect.nativeElement.focus();
    }, 100);
  }

  handleKeydown(event: KeyboardEvent, nextField?: string) {
    if (event.key === 'Enter') {
      event.preventDefault();
      if (nextField) {
        this.focusField(nextField);
      } else {
        this.addRow();
      }
    } else if (event.key === 'ArrowRight') {
      if (nextField) {
        event.preventDefault();
        this.focusField(nextField);
      }
    } else if (event.key === 'ArrowLeft') {
      const prevFieldMap: { [key: string]: string } = {
        'description': 'account',
        'debit': 'description',
        'credit': 'debit'
      };
      
      const currentField = Object.keys(prevFieldMap).find(key => {
        const elementMap: { [key: string]: ElementRef } = {
          'description': this.descriptionInput,
          'debit': this.debitInput,
          'credit': this.creditInput
        };
        return elementMap[key]?.nativeElement === event.target;
      });

      if (currentField && prevFieldMap[currentField]) {
        event.preventDefault();
        this.focusField(prevFieldMap[currentField]);
      }
    }
  }

  focusField(field: string) {
    const elementMap: { [key: string]: ElementRef } = {
      'account': this.accountSelect,
      'description': this.descriptionInput,
      'debit': this.debitInput,
      'credit': this.creditInput
    };
    
    if (elementMap[field]) {
      elementMap[field].nativeElement.focus();
    }
  }

  removeRow(index: number) {
    this.voucher.rows.splice(index, 1);
    this.calculateTotals();
  }

  calculateTotals() {
    this.totalDebit = this.voucher.rows.reduce((sum, r) => sum + (r.debit || 0), 0);
    this.totalCredit = this.voucher.rows.reduce((sum, r) => sum + (r.credit || 0), 0);
  }

  async saveJV() {
    if (this.voucher.rows.length < 2) {
      Swal.fire({ icon: 'warning',
        title: 'Incomplete Voucher',
        text: 'Journal Voucher requires at least two account entries (e.g., one Debit and one Credit).'
      });
      return;
    }
    if (this.totalDebit !== this.totalCredit) {
      Swal.fire({ icon: 'error',
        title: 'Unbalanced Voucher',
        text: `Total Debit (${this.totalDebit}) must equal Total Credit (${this.totalCredit}). Difference: ${Math.abs(this.totalDebit - this.totalCredit)}`
      });
      return;
    }

    try {
      this.voucherService.saveVoucher('JV', this.voucher);
      Swal.fire({ icon: 'success',
        title: 'JV Posted',
        text: 'Journal Voucher has been saved successfully!',
        timer: 2000
      });
      this.router.navigate(['/dashboard']);
    } catch (err) {
      Swal.fire('Error', 'Failed to save JV', 'error');
    }
  }
}
