import { Component, OnInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronDownOutline, closeCircleOutline } from 'ionicons/icons';
import { MasterSettingsService, Employee } from '../../../core/services/master-settings.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-employees',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './employees.page.html',
})
export class EmployeesPage implements OnInit {
  employees: Employee[] = [];
  roles: string[] = [];
  showRoleInput = false;
  newRoleName = '';
  isDropdownOpen = false;
  
  newItem: Employee = { 
    name: '', 
    role: '', 
    salary: undefined as any, 
    phone: '', 
    join_date: new Date().toISOString().split('T')[0] 
  };

  constructor(private mss: MasterSettingsService) {
    addIcons({ chevronDownOutline, closeCircleOutline });
  }

  ngOnInit() {
    this.loadData();
  }

  loadData() {
    this.employees = this.mss.getEmployees();
    this.roles = this.mss.getRoles();
  }

  async saveItem() {
    if (!this.newItem.name) {
      Swal.fire('Error', 'Employee Name is required', 'error');
      return;
    }
    await this.mss.saveEmployee(this.newItem);
    Swal.fire('Success', 'Employee saved successfully', 'success');
    this.newItem = { 
      name: '', 
      role: '', 
      salary: undefined as any, 
      phone: '', 
      join_date: new Date().toISOString().split('T')[0] 
    };
    this.loadData();
  }

  editItem(emp: Employee) {
    this.newItem = { ...emp };
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async deleteItem(id: number) {
    Swal.fire({ title: 'Remove this employee?',
      icon: 'warning',
      showCancelButton: true,
    }).then(async result => {
      if (result.isConfirmed) {
        await this.mss.deleteEmployee(id);
        this.loadData();
        Swal.fire('Deleted', '', 'success');
      }
    });
  }

  addNewRole() {
    if (this.newRoleName && !this.roles.includes(this.newRoleName)) {
      this.mss.saveRole(this.newRoleName);
      this.loadData();
      this.newItem.role = this.newRoleName;
      this.newRoleName = '';
      this.showRoleInput = false;
    }
  }

  toggleDropdown() {
    this.isDropdownOpen = !this.isDropdownOpen;
  }

  selectRole(role: string) {
    this.newItem.role = role;
    this.isDropdownOpen = false;
  }

  async deleteRole(roleName: string, event: Event) {
    event.stopPropagation();
    const result = await Swal.fire({ 
      title: 'Delete Role?',
      text: `Are you sure you want to delete '${roleName}'?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete it',
      confirmButtonColor: '#e74c3c'
    });

    if (result.isConfirmed) {
      this.mss.deleteRole(roleName);
      this.loadData();
      if (this.newItem.role === roleName) {
        this.newItem.role = '';
      }
      Swal.fire({ toast: true, position: 'bottom', showConfirmButton: false, timer: 1500, icon: 'success', title: 'Role deleted' });
    }
  }

  @HostListener('document:click', ['$event'])
  onClickOutside(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.custom-role-dropdown')) {
      this.isDropdownOpen = false;
    }
  }

  toggleRoleInput() {
    this.showRoleInput = !this.showRoleInput;
  }
}
