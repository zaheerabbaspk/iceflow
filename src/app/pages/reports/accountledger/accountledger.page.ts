import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { LedgerService } from '../../../core/services/ledger.service';
import { VoucherService } from '../../../core/services/voucher.service';
import { QuotaService } from '../../../core/services/quota.service';
import { AccountOption } from '../../../core/models/voucher.model';
import { SystemService, CompanySettings } from '../../../core/services/system.service';
import { addIcons } from 'ionicons';
import { bookOutline, searchOutline, printOutline, arrowBackOutline, documentTextOutline, logoWhatsapp } from 'ionicons/icons';
import { RouterModule } from '@angular/router';

@Component({
  selector: 'app-ledger-report',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule, RouterModule],
  templateUrl: './accountledger.page.html',
  styleUrls: ['./accountledger.page.scss']
})
export class LedgerReportPage implements OnInit {
  accounts: AccountOption[] = [];
  groupedAccounts: { type: string; accounts: AccountOption[] }[] = [];
  
  selectedAccount: string = '';
  selectedType: string = '';
  
  fromDate: string = new Date().toLocaleDateString('en-CA');
  toDate: string = new Date().toLocaleDateString('en-CA');
  
  ledger: any[] = [];
  openingBalance: number = 0;
  totalDebit: number = 0;
  totalCredit: number = 0;
  
  isLoading = false;
  company: CompanySettings;

  constructor(
    private ledgerService: LedgerService,
    private voucherService: VoucherService,
    private quotaService: QuotaService,
    private systemService: SystemService
  ) {
    this.company = this.systemService.getSettings();
    addIcons({ bookOutline, searchOutline, printOutline, arrowBackOutline, documentTextOutline, logoWhatsapp });
  }

  ngOnInit() {
    this.voucherService.getAccounts().subscribe(res => {
      this.accounts = res.data;
      this.groupAccounts();
    });
  }

  groupAccounts() {
    const types = [...new Set(this.accounts.map(a => a.type))];
    this.groupedAccounts = types.map(t => ({
      type: t,
      accounts: this.accounts.filter(a => a.type === t)
    }));
  }

  activeQuota: any = null;

  async onAccountChange() {
    const acc = this.accounts.find(a => a.account_name === this.selectedAccount);
    if (acc) {
      this.selectedType = acc.type;
      
      // Fetch active quota for customers to help categorize legacy records
      if (acc.type === 'Customer') {
        try {
          await this.quotaService.loadFromSupabase();
          this.activeQuota = this.quotaService.getActiveQuota(acc.account_name);
        } catch (e) { this.activeQuota = null; }
      } else {
        this.activeQuota = null;
      }
    }
  }

  async loadReport() {
    if (!this.selectedAccount) return;
    
    this.isLoading = true;
    try {
      const res = await this.ledgerService.getUnifiedAccountLedger(
        this.selectedAccount,
        this.selectedType,
        this.fromDate,
        this.toDate
      );
      
      this.openingBalance = res.openingBalance;
      this.loadRecords(res.records);
      this.calculateTotals();
    } catch (err) {
      console.error('Error loading ledger', err);
    } finally {
      this.isLoading = false;
    }
  }

  loadRecords(records: any[]) {
    const grouped: { [key: string]: any } = {};

    records.forEach(record => {
      let ref = 'Other';
      const desc = record.description || '';
      const match = desc.match(/Sale Inv:\s*([^\s]+)/) || desc.match(/Inv#\s*([^\s]+)/) || desc.match(/#\s*([^\s]+)/);
      if (match) ref = match[1];
      
      const dateKey = record.date;
      const rate = Number(record.rate || 0);
      const debit = Number(record.debit || 0);
      const credit = Number(record.credit || 0);
      
      // Check if it's a quota record
      // Try database field first, then fallback to active quota check
      let isQuota = false;
      if (rate > 0) {
        if (record.quota_rate && rate === record.quota_rate) isQuota = true;
        else if (this.activeQuota && rate === this.activeQuota.dealRate) isQuota = true;
      }
      
      const groupKey = `${dateKey}_${ref}`;

      if (!grouped[groupKey]) {
        grouped[groupKey] = {
          date: dateKey,
          ref: ref,
          description: desc,
          qty: 0,
          debit: 0,
          credit: 0,
          quota_qty: 0,
          quota_rate: 0,
          quota_debit: 0,
          market_qty: 0,
          market_rate: 0,
          market_debit: 0
        };
      }

      const g = grouped[groupKey];
      g.qty += Number(record.qty || 0);
      g.debit += debit;
      g.credit += credit;
      
      if (isQuota) {
        g.quota_qty += Number(record.qty || 0);
        g.quota_rate = rate;
        g.quota_debit += debit;
      } else if (debit > 0) {
        g.market_qty += Number(record.qty || 0);
        g.market_rate = rate;
        g.market_debit += debit;
      }

      if (desc.length > g.description.length) g.description = desc;
    });

    this.ledger = Object.values(grouped).sort((a: any, b: any) => new Date(a.date).getTime() - new Date(b.date).getTime()).map((g: any) => {
      const isCustomer = this.selectedType === 'Customer';
      
      return {
        ...g,
        quota_total: isCustomer ? g.quota_debit : (!isCustomer ? g.debit : 0),
        market_total: isCustomer ? g.market_debit : 0,
        // Fallback for non-customer types to show in primary columns
        quota_qty: isCustomer ? g.quota_qty : (!isCustomer ? g.qty : 0),
        quota_rate: isCustomer ? g.quota_rate : (!isCustomer ? g.rate : 0)
      };
    });
  }

  groupByDate(records: any[]): any[] { return []; } // Legacy stub

  totalQty = 0;
  totalMarketQty = 0;

  calculateTotals() {
    this.totalDebit = this.ledger.reduce((sum, r) => sum + (r.debit || 0), 0);
    this.totalCredit = this.ledger.reduce((sum, r) => sum + (r.credit || 0), 0);
    this.totalQty = this.ledger.reduce((sum, r) => sum + (r.quota_qty || 0), 0);
    this.totalMarketQty = this.ledger.reduce((sum, r) => sum + (r.market_qty || 0), 0);
  }

  getRunningBalance(index: number): number {
    let bal = this.openingBalance;
    const isCreditNature = this.selectedType === 'Supplier' || this.selectedType === 'Revenue' || this.selectedType === 'Liability' || this.selectedType === 'Equity';
    
    for (let i = 0; i <= index; i++) {
        const r = this.ledger[i];
        if (isCreditNature) {
          bal += (Number(r.credit) || 0) - (Number(r.debit) || 0);
        } else {
          bal += (Number(r.debit) || 0) - (Number(r.credit) || 0);
        }
    }
    return bal;
  }

  printReport() {
    window.print();
  }

  downloadPDF() {
    // Opens browser print dialog — user can select 'Save as PDF'
    const originalTitle = document.title;
    document.title = `Ledger_${this.selectedAccount}_${this.fromDate}_${this.toDate}`;
    window.print();
    document.title = originalTitle;
  }

  shareWhatsApp() {
    const closingBal = this.openingBalance + this.totalDebit - this.totalCredit;
    const balLabel = closingBal >= 0 ? 'DR' : 'CR';
    const fmt = (n: number) => Math.abs(n).toLocaleString();

    const lines: string[] = [
      `*${this.company.name}*`,
      `_${this.company.address}_`,
      ``,
      `*📊 ACCOUNT LEDGER STATEMENT*`,
      `━━━━━━━━━━━━━━━━━━━━━━━━`,
      `*Account:* ${this.selectedAccount}`,
      `*Type:* ${this.selectedType}`,
      `*Period:* ${this.formatD(this.fromDate)} → ${this.formatD(this.toDate)}`,
      `━━━━━━━━━━━━━━━━━━━━━━━━`,
      `*Total Debit  (+):* Rs ${fmt(this.totalDebit)}`,
      `*Total Credit (-):* Rs ${fmt(this.totalCredit)}`,
      `*Closing Balance:* Rs ${fmt(closingBal)} ${balLabel}`,
      `━━━━━━━━━━━━━━━━━━━━━━━━`,
      `_Transactions: ${this.ledger.length} entries_`,
      ``,
      `_Generated by Iceflow ERP_`
    ];

    const text = encodeURIComponent(lines.join('\n'));
    window.open(`https://wa.me/?text=${text}`, '_blank');
  }

  private formatD(d: string): string {
    return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  }
}

