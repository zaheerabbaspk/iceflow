import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { AlertController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { 
  bookOutline, 
  documentTextOutline, 
  ellipsisHorizontal, 
  trashOutline, 
  searchOutline, 
  downloadOutline,
  walletOutline,
  printOutline
} from 'ionicons/icons';
import { VoucherService } from '../../../core/services/voucher.service';
import { Voucher, VoucherRow } from '../../../core/models/voucher.model';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-voucher-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './voucher-list.page.html',
  styleUrls: ['./voucher-list.page.scss']
})
export class VoucherListPage implements OnInit {
  type: string = 'CR';
  pageTitle: string = 'Vouchers';
  
  vouchers: Voucher[] = [];
  filteredVouchers: Voucher[] = [];
  
  fromDate = new Date().toLocaleDateString('en-CA');
  toDate = new Date().toLocaleDateString('en-CA');
  searchTerm = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private voucherService: VoucherService,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ 
      bookOutline, 
      documentTextOutline, 
      ellipsisHorizontal, 
      trashOutline, 
      searchOutline, 
      downloadOutline,
      walletOutline,
      printOutline
    });
  }

  async ngOnInit() {
    this.route.params.subscribe(async params => {
      this.type = params['type']?.toUpperCase() || 'CR';
      this.setPageIdentity();
      await this.voucherService.loadFromSupabase();
      this.loadVouchers();
    });
  }

  setPageIdentity() {
    const titles: { [key: string]: string } = {
      'CR': 'Cash Receipts',
      'CP': 'Cash Payments',
      'BR': 'Bank Receipts',
      'BP': 'Bank Payments',
      'JV': 'Journal Vouchers'
    };
    this.pageTitle = titles[this.type] || 'Voucher List';
  }

  loadVouchers() {
    this.voucherService.getVoucherList(this.type).subscribe((res: any) => {
      this.vouchers = res.data || [];
      this.applyFilters();
    });
  }

  applyFilters() {
    this.filteredVouchers = this.vouchers.filter(v => {
      let match = true;

      // Date range filter
      if (this.fromDate) {
        const vDate = new Date(v.date).getTime();
        const from = new Date(this.fromDate).getTime();
        if (vDate < from) match = false;
      }
      if (this.toDate) {
        const vDate = new Date(v.date).getTime();
        const to = new Date(this.toDate).getTime();
        if (vDate > to) match = false;
      }

      // Search filter
      if (this.searchTerm) {
        const term = this.searchTerm.toLowerCase();
        const inVoucherNum = v.voucher_number?.toLowerCase().includes(term);
        const inRows = v.rows?.some((r: any) => 
          r.account?.toLowerCase().includes(term) || 
          r.description?.toLowerCase().includes(term) ||
          r.chq_no?.toLowerCase().includes(term)
        );
        if (!inVoucherNum && !inRows) match = false;
      }

      return match;
    }).sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    
    this.cdr.detectChanges();
  }

  getTotalAmount(v: Voucher): number {
    if (v.total_amount) return v.total_amount;
    return (v.rows || []).reduce((sum: number, r: VoucherRow) => sum + (Number(r.amount) || Number(r.debit) || 0), 0);
  }

  formatDate(date: string): string {
    if (!date) return '';
    const [year, month, day] = date.split('-');
    return `${day}-${month}-${year}`;
  }

  async deleteVoucher(localId: string) {
    const result = await Swal.fire({ 
      title: 'Confirm Delete',
      text: `Are you sure you want to delete this ${this.pageTitle}?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, delete it!'
    });

    if (result.isConfirmed) {
      try {
        const res = await this.voucherService.deleteVoucher(localId);
        if (res.success) {
          Swal.fire({
            title: 'Deleted!',
            text: 'Voucher has been removed.',
            icon: 'success',
            timer: 1500,
            showConfirmButton: false
          });
          this.loadVouchers();
        } else {
          Swal.fire('Error', res.error || 'Failed to delete', 'error');
        }
      } catch (err) {
        Swal.fire('Error', 'An unexpected error occurred', 'error');
      }
    }
  }

  editVoucher(localId: string) {
    this.router.navigate(['/vouchers/entry', this.type], { queryParams: { id: localId } });
  }

  exportToCSV() {
    let csv = 'Voucher#,Date,Accounts,Total Amount\n';
    this.filteredVouchers.forEach(v => {
      const accounts = (v.rows || []).map((r: any) => r.account).join('; ');
      csv += `${v.voucher_number},${v.date},"${accounts}",${this.getTotalAmount(v)}\n`;
    });
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${this.type}_Vouchers_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  }
}
