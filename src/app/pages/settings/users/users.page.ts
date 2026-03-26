import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { UserService } from '../../../core/services/user.service';
import { User } from '../../../core/models/user.model';
import Swal from 'sweetalert2';
import { addIcons } from 'ionicons';
import { 
  peopleCircleOutline, 
  arrowBackOutline, 
  createOutline, 
  personAddOutline, 
  shieldCheckmarkOutline, 
  checkmarkOutline, 
  cloudUploadOutline, 
  close, 
  business, 
  person, 
  mailOutline, 
  star, 
  personCircleOutline, 
  trashOutline, 
  searchOutline,
  walletOutline,
  cartOutline,
  pricetagOutline,
  swapHorizontalOutline,
  peopleOutline,
  barChartOutline,
  settingsOutline,
  cashOutline
} from 'ionicons/icons';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './users.page.html',
  styleUrls: ['./users.page.scss']
})
export class UsersPage implements OnInit {
  users: User[] = [];
  filteredUsers: User[] = [];
  roleFilter: string = 'all';
  newItem: any = { username: '', full_name: '', role: 'staff', password: '', mobile: '', email: '', permissions: [] };

  availablePermissions = [
    { id: 'vouchers', label: 'Cash & Bank Vouchers', icon: 'wallet-outline' },
    { id: 'purchases', label: 'Purchases Entry & Return', icon: 'cart-outline' },
    { id: 'sales', label: 'Sales Entry & History', icon: 'pricetag-outline' },
    { id: 'settlements', label: 'Settlements', icon: 'swap-horizontal-outline' },
    { id: 'customers', label: 'Customers Registry', icon: 'people-outline' },
    { id: 'reports', label: 'Reports & Analytics', icon: 'bar-chart-outline' },
    { id: 'settings', label: 'System Settings & Masters', icon: 'settings-outline' },
    { id: 'net_profit', label: 'Show Net Profit', icon: 'cash-outline' }
  ];

  constructor(private userService: UserService) {
    addIcons({ 
      peopleCircleOutline, 
      arrowBackOutline, 
      createOutline, 
      personAddOutline, 
      shieldCheckmarkOutline, 
      checkmarkOutline, 
      cloudUploadOutline, 
      close, 
      business, 
      person, 
      mailOutline, 
      star, 
      personCircleOutline, 
      trashOutline, 
      searchOutline,
      walletOutline,
      cartOutline,
      pricetagOutline,
      swapHorizontalOutline,
      peopleOutline,
      barChartOutline,
      settingsOutline,
      cashOutline
    });
  }

  async ngOnInit() {
    await this.userService.loadFromSupabase();
    this.loadData();
  }

  loadData() {
    this.users = this.userService.getAll();
    this.applyFilter();
  }

  setFilter(role: string) {
    this.roleFilter = role;
    this.applyFilter();
  }

  applyFilter() {
    if (this.roleFilter === 'all') {
      this.filteredUsers = this.users;
    } else {
      this.filteredUsers = this.users.filter(u => u.role === this.roleFilter);
    }
  }

  async saveItem() {
    if (!this.newItem.username || !this.newItem.full_name || (!this.newItem.id && !this.newItem.password)) {
      Swal.fire('Error', 'Please fill all required fields including password for new users', 'error');
      return;
    }
    
    // Prevent overriding password if empty on edit
    if (this.newItem.id && !this.newItem.password) {
      const existing = this.users.find(u => u.id === this.newItem.id);
      if (existing) this.newItem.password = (existing as any).password;
    }

    await this.userService.save(this.newItem);
    Swal.fire('Success', 'User saved successfully', 'success');
    this.newItem = { username: '', full_name: '', role: 'staff', password: '', mobile: '', email: '', permissions: [] };
    this.loadData();
  }

  togglePermission(id: string) {
    if (!this.newItem.permissions) this.newItem.permissions = [];
    const idx = this.newItem.permissions.indexOf(id);
    if (idx > -1) {
      this.newItem.permissions.splice(idx, 1);
    } else {
      this.newItem.permissions.push(id);
    }
  }

  hasPermission(id: string): boolean {
    return this.newItem.permissions?.includes(id) || false;
  }

  editItem(user: User) {
    this.newItem = { ...user, password: '', permissions: user.permissions || [] };
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  deleteItem(id: number) {
    Swal.fire({ title: 'Revoke access for this user?',
      text: 'This user will no longer be able to login.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
    }).then(async result => {
      if (result.isConfirmed) {
        await this.userService.delete(id);
        this.loadData();
        Swal.fire('Deleted', '', 'success');
      }
    });
  }
}
