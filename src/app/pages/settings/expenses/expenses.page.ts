import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { MasterSettingsService, ExpenseAccount } from '../../../core/services/master-settings.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-expenses',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './expenses.page.html',
})
export class ExpensesPage implements OnInit {
  expenses: ExpenseAccount[] = [];
  mainHeads: ExpenseAccount[] = [];
  newItem: ExpenseAccount = { account_name: '', parent_id: 0 };

  constructor(private mss: MasterSettingsService) {}

  ngOnInit() {
    this.loadData();
  }

  loadData() {
    this.expenses = this.mss.getExpenseAccounts();
    this.mainHeads = this.expenses.filter(e => !e.parent_id || e.parent_id === 0);
  }

  async saveItem() {
    if (!this.newItem.account_name) {
      Swal.fire('Error', 'Account Title is required', 'error');
      return;
    }
    await this.mss.saveExpenseAccount(this.newItem);
    Swal.fire({ icon: 'success',
      title: 'Saved!',
      text: `Expense account '${this.newItem.account_name}' created.`,
      timer: 1500,
      showConfirmButton: false
    });
    this.newItem = { account_name: '', parent_id: 0 };
    this.loadData();
  }

  async deleteItem(id: number) {
    Swal.fire({ title: 'Remove this account?',
      text: 'Deleting a Main Head will NOT delete its sub-accounts in this system, but they will become orphaned.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#d33',
      cancelButtonColor: '#3085d6',
      confirmButtonText: 'Yes, delete it!'
    }).then(async result => {
      if (result.isConfirmed) {
        await this.mss.deleteExpenseAccount(id);
        this.loadData();
        Swal.fire('Deleted', '', 'success');
      }
    });
  }

  getSubAccounts(parentId: number) {
    return this.expenses.filter(e => e.parent_id === parentId);
  }
}
