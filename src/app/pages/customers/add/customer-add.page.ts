import { Component, OnInit, HostListener, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { 
  IonContent, 
  IonHeader, 
  IonToolbar, 
  IonTitle, 
  IonIcon, 
  IonButton,
  IonButtons,
  IonBackButton,
  IonList,
  IonItem,
  IonLabel,
  IonInput,
  IonSelect,
  IonSelectOption,
  IonNote,
  IonSpinner
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import { 
  saveOutline,
  chevronDownOutline,
  closeCircleOutline 
} from 'ionicons/icons';
import { CustomerService } from '../../../core/services/customer.service';
import { ZoneService } from '../../../core/services/zone.service';
import { Zone } from '../../../core/models/zone.model';
import { Customer } from '../../../core/models/customer.model';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-customer-add',
  standalone: true,
  imports: [
    CommonModule, 
    ReactiveFormsModule, 
    RouterModule, 
    IonContent, 
    IonHeader, 
    IonToolbar, 
    IonTitle, 
    IonIcon, 
    IonButton,
    IonButtons,
    IonBackButton,
    IonList,
    IonItem,
    IonLabel,
    IonInput,
    IonSelect,
    IonSelectOption,
    IonNote,
    IonSpinner
  ],
  templateUrl: './customer-add.page.html',
  styleUrls: ['./customer-add.page.scss']
})
export class CustomerAddPage implements OnInit, AfterViewInit {
  customerForm: FormGroup;
  isEdit = false;
  customerId?: number;
  zones: Zone[] = [];
  isLoading = false;
  isDropdownOpen = false;
  selectedIndex = -1;

  @ViewChild('customerNameInput') customerNameInput!: ElementRef;

  constructor(
    private fb: FormBuilder,
    private customerService: CustomerService,
    private zoneService: ZoneService,
    private route: ActivatedRoute,
    private router: Router
  ) {
    addIcons({ 
      saveOutline,
      chevronDownOutline,
      closeCircleOutline 
    });
    this.customerForm = this.fb.group({
      id: [null],
      customer_name: ['', Validators.required],
      owner_name: [''],
      phone: ['', Validators.required],
      zone: [''],
      area: [''],
      opening_balance: [undefined as any],
      login_phone: [''], // Conceptual map for username
      login_pass: ['']
    });
  }

  ngOnInit() {
    this.loadZones();

    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.isEdit = true;
        this.customerId = +id;
        this.loadCustomer(this.customerId);
      }
    });
  }

  ngAfterViewInit() {
    this.focusFirst();
  }

  focusFirst() {
    setTimeout(() => {
      this.customerNameInput?.nativeElement.focus();
    }, 600);
  }

  loadZones() {
    this.zones = this.zoneService.getAll();
  }

  loadCustomer(id: number) {
    const customer = this.customerService.getById(id);
    if (customer) {
      this.customerForm.patchValue({
        id: customer.id,
        customer_name: customer.name,
        owner_name: customer.owner_name,
        phone: customer.phone,
        zone: customer.zone,
        area: customer.area,
        opening_balance: customer.opening_balance,
        login_phone: customer.username,
        login_pass: '' // Leave password empty on edit
      });

      if (this.isEdit) {
        this.customerForm.get('opening_balance')?.disable(); // Balance readonly on edit
      }
    }
  }

  async addNewZone() {
    const { value: zoneName } = await Swal.fire({ title: 'Add New Zone',
      input: 'text',
      inputLabel: 'Enter Zone Name',
      showCancelButton: true
    });

    if (zoneName) {
      this.zoneService.save(zoneName);
      this.loadZones();
      this.customerForm.patchValue({ zone: zoneName });

      const Toast = Swal.mixin({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 3000,
        timerProgressBar: true
      });
      Toast.fire({
        icon: 'success',
        title: 'Zone added successfully'
      });
    }
  }

  toggleDropdown() {
    this.isDropdownOpen = !this.isDropdownOpen;
  }

  selectZone(zoneName: string) {
    this.customerForm.patchValue({ zone: zoneName });
    this.isDropdownOpen = false;
    this.selectedIndex = -1;
  }

  handleDropdownKeydown(event: KeyboardEvent, areaInput: any) {
    if (!this.isDropdownOpen) {
      if (event.key === 'Enter') {
        event.preventDefault();
        this.toggleDropdown();
        this.selectedIndex = 0;
      }
      return;
    }

    // If open
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.selectedIndex = Math.min(this.zones.length - 1, this.selectedIndex + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.selectedIndex = Math.max(0, this.selectedIndex - 1);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (this.selectedIndex >= 0 && this.selectedIndex < this.zones.length) {
        this.selectZone(this.zones[this.selectedIndex].zone_name);
        // After selecting, wait a bit then move focus to areaInput
        setTimeout(() => areaInput.focus(), 100);
      } else {
        this.isDropdownOpen = false;
        areaInput.focus();
      }
    } else if (event.key === 'Escape') {
      this.isDropdownOpen = false;
    }
  }

  async deleteZone(zone: Zone, event: Event) {
    event.stopPropagation();
    if (!zone.id) return;

    const result = await Swal.fire({ 
      title: 'Delete Zone?',
      text: `Are you sure you want to delete '${zone.zone_name}'?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Yes, delete it',
      confirmButtonColor: '#e74c3c'
    });

    if (result.isConfirmed) {
      this.zoneService.delete(zone.id);
      this.loadZones();
      if (this.customerForm.get('zone')?.value === zone.zone_name) {
        this.customerForm.patchValue({ zone: '' });
      }
      Swal.fire({ toast: true, position: 'bottom', showConfirmButton: false, timer: 1500, icon: 'success', title: 'Zone deleted' });
    }
  }

  @HostListener('document:click', ['$event'])
  onClickOutside(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (!target.closest('.custom-zone-dropdown')) {
      this.isDropdownOpen = false;
    }
  }

  async onSubmit() {
    if (this.customerForm.invalid) {
      this.customerForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    const formData = this.customerForm.getRawValue();

    const customer: Customer = {
      id: formData.id,
      name: formData.customer_name,
      owner_name: formData.owner_name,
      phone: formData.phone,
      zone: formData.zone,
      area: formData.area,
      balance: formData.opening_balance, // mapped from opening balance on creation
      opening_balance: formData.opening_balance,
      username: formData.login_phone,
      password: formData.login_pass
    };

    try {
      const result = await this.customerService.save(customer);
      this.isLoading = false;
      
      if (result.success) {
        Swal.fire({
          title: 'Success!',
          text: 'Customer saved successfully!',
          icon: 'success',
          timer: 1500,
          showConfirmButton: false
        }).then(() => {
          if (this.isEdit) {
            this.router.navigate(['/customers/list']);
          } else {
            this.resetForm();
          }
        });
      } else {
        Swal.fire('Error!', result.error || 'Failed to save customer', 'error');
      }
    } catch (err) {
      this.isLoading = false;
      Swal.fire('Error!', 'A network error occurred while saving.', 'error');
    }
  }

  resetForm() {
    this.customerForm.reset({
      id: null,
      customer_name: '',
      owner_name: '',
      phone: '',
      zone: '',
      area: '',
      opening_balance: undefined,
      login_phone: '',
      login_pass: ''
    });
    this.isLoading = false;
    setTimeout(() => {
      this.customerNameInput?.nativeElement.focus();
    }, 100);
  }
}
