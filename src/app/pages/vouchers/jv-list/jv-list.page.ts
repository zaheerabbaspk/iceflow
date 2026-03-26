import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonContent, IonIcon, IonButton } from '@ionic/angular/standalone';
import { AlertController, LoadingController } from '@ionic/angular';
import Swal from 'sweetalert2';
import { addIcons } from 'ionicons';
import { bookOutline, documentTextOutline, ellipsisHorizontal, trashOutline } from 'ionicons/icons';
import { VoucherService } from '../../../core/services/voucher.service';

@Component({
  selector: 'app-jv-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonContent, IonIcon, IonButton],
  templateUrl: './jv-list.page.html',
  styleUrls: ['./jv-list.page.scss']
})
export class JVListPage implements OnInit {
  vouchers: any[] = [];
  filteredVouchers: any[] = [];
  
  fromDate = '';
  toDate = '';
  searchTerm = '';

  constructor(
    private voucherService: VoucherService,
    private alertController: AlertController,
    private loadingController: LoadingController,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ bookOutline, documentTextOutline, ellipsisHorizontal, trashOutline });
  }

  async ngOnInit() {
    await this.voucherService.loadFromSupabase();
    this.loadVouchers();
  }

  loadVouchers() {
    this.voucherService.getVoucherList('JV').subscribe((res: any) => {
      this.vouchers = res.data || [];
      this.filteredVouchers = [...this.vouchers].reverse();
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
        const inRows = v.rows?.some((r: any) => r.account?.toLowerCase().includes(term) || r.description?.toLowerCase().includes(term));
        if (!inVoucherNum && !inRows) match = false;
      }

      return match;
    });
  }

  formatDate(date: string): string {
    if (!date) return '';
    const d = new Date(date);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  exportExcel() {
    // Simple CSV export
    let csv = 'JV#,Date,Details,Total Amount\n';
    for (const v of this.filteredVouchers) {
      const details = (v.rows || []).map((r: any) => `${r.account}: ${r.amount}`).join(' | ');
      csv += `"${v.voucher_number}","${this.formatDate(v.date)}","${details}","${v.total_amount || 0}"\n`;
    }
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'JV_Vouchers.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  }

  async deleteVoucher(localId: string) {
    const result = await Swal.fire({ title: 'Confirm Delete',
      text: 'Are you sure you want to delete this Journal Voucher?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Yes, delete it!',
      showLoaderOnConfirm: true,
      preConfirm: async () => {
        try {
          return await this.voucherService.deleteVoucher(localId);
        } catch (error) {
          Swal.showValidationMessage(`Request failed: ${error}`);
          return { success: false, error: String(error) };
        }
      },
      allowOutsideClick: () => !Swal.isLoading()
    });

    if (result.isConfirmed) {
      const deleteResult = result.value;
      if (deleteResult?.success) {
        this.loadVouchers();
        this.cdr.detectChanges();

        Swal.fire({ title: 'Queued for deletion!',
          text: 'Will sync to server when online.',
          icon: 'success',
          timer: 2000,
          showConfirmButton: false
        });
      } else {
        Swal.fire('Error!', deleteResult?.error || 'Could not delete voucher.', 'error');
      }
    }
  }
}

