import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { BankService } from '../../../core/services/bank.service';
import { Bank, BankLedgerSummary, BankEntry } from '../../../core/models/bank.model';

interface BankEntryWithBalance extends BankEntry {
  runningBalance: number;
}

@Component({
  selector: 'app-bank-ledger',
  standalone: true,
  imports: [CommonModule, FormsModule, IonicModule],
  templateUrl: './bank-ledger.page.html',
  styleUrls: ['./bank-ledger.page.scss']
})
export class BankLedgerPage implements OnInit {

  banks: Bank[] = [];
  summary?: BankLedgerSummary;
  entriesWithRunningBalance: BankEntryWithBalance[] = [];

  selectedBankId: string = 'HBL-001';
  fromDate: string = new Date().toLocaleDateString('en-CA');
  toDate: string = new Date().toLocaleDateString('en-CA');

  constructor(private bankService: BankService) { }

  ngOnInit() {
    this.bankService.getBanks().subscribe(res => {
      this.banks = res;
      this.loadLedger();
    });
  }

  loadLedger() {
    this.bankService.getLedger(this.selectedBankId, this.fromDate, this.toDate).subscribe(res => {
      this.summary = res;
      this.calculateRunningBalances();
    });
  }

  private calculateRunningBalances() {
    if (!this.summary) return;

    let currentBal = this.summary.opening_balance;
    this.entriesWithRunningBalance = this.summary.entries.map(e => {
      currentBal += (e.deposit - e.withdrawal);
      return {
        ...e,
        runningBalance: currentBal
      };
    });
  }

  print() {
    window.print();
  }
}
