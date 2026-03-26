import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { SettlementService } from '../../core/services/settlement.service';
import { CustomerService } from '../../core/services/customer.service';
import { Quota } from '../../core/models/settlement.model';
import { Customer } from '../../core/models/customer.model';
import Swal from 'sweetalert2';

import { addIcons } from 'ionicons';
import { idCardOutline, saveOutline, createOutline, trashOutline, closeOutline } from 'ionicons/icons';

@Component({
  selector: 'app-quota',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './quota.page.html',
  styleUrls: ['./quota.page.scss']
})
export class QuotaPage implements OnInit {

  quotas: Quota[] = [];
  customers: Customer[] = [];

  newQuota: Quota = {
    customer_name: '',
    dailyLimit: undefined as any,
    dealRate: undefined as any,
    securityAmount: undefined as any,
    securityStatus: 'Active',
    startDate: new Date().toLocaleDateString('en-CA'), // YYYY-MM-DD
    endDate: new Date().toLocaleDateString('en-CA')    // YYYY-MM-DD
  };

  constructor(
    private settlementService: SettlementService,
    private customerService: CustomerService
  ) {
    addIcons({ idCardOutline, saveOutline, createOutline, trashOutline, closeOutline });
  }


  async ngOnInit() {
    await this.customerService.loadFromSupabase();
    await this.settlementService.loadQuotasFromSupabase();
    this.loadData();
  }

  loadData() {
    this.settlementService.getQuotas().subscribe((res: any) => this.quotas = res.data);
    this.customers = this.customerService.getAll();
  }

  saveQuota() {
    if (!this.newQuota.customer_name || !this.newQuota.dailyLimit) {
      Swal.fire('Error', 'Please fill required fields', 'error');
      return;
    }

    this.settlementService.saveQuota(this.newQuota).subscribe(() => {
      Swal.fire({
        icon: 'success',
        title: 'Quota Saved',
        text: 'Customer block limit has been updated!',
        timer: 2000
      });
      this.loadData();
      this.resetForm();
    });
  }

  editQuota(q: Quota) {
    this.newQuota = { ...q };
  }

  deleteQuota(id: number) {
    Swal.fire({
      title: 'Delete Quota?',
      icon: 'warning',
      showCancelButton: true
    }).then((result) => {
      if (result.isConfirmed) {
        this.settlementService.deleteQuota(id).subscribe(() => {
          Swal.fire('Deleted', 'Quota removed successfully', 'success');
          this.loadData();
        });
      }
    });
  }

  resetForm() {
    this.newQuota = {
      customer_name: '',
      dailyLimit: undefined as any,
      dealRate: undefined as any,
      securityAmount: undefined as any,
      securityStatus: 'Active',
      startDate: new Date().toLocaleDateString('en-CA'),
      endDate: new Date().toLocaleDateString('en-CA')
    };
  }
}
