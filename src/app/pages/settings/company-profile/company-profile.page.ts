import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { 
  business, 
  add, 
  imageOutline, 
  arrowBack, 
  save, 
  list, 
  checkmarkCircle,
  createOutline, 
  trashOutline,
  closeCircle 
} from 'ionicons/icons';
import { SystemService, CompanySettings } from '../../../core/services/system.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-company-profile',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './company-profile.page.html',
})
export class CompanyProfilePage implements OnInit {
  
  profiles: CompanySettings[] = [];
  
  currentProfile: CompanySettings = {
    name: '',
    owner_name: '',
    phone: '',
    email: '',
    address: '',
    ntn: '',
    website: '',
    footer_note: '',
    currency: 'Rs.',
    status: 'ACTIVE'
  };

  constructor(private systemService: SystemService) {
    addIcons({ 
      business, 
      add, 
      imageOutline, 
      arrowBack, 
      save, 
      list, 
      trashOutline,
      closeCircle,
      checkmarkCircle 
    });
  }

  ngOnInit() {
    this.loadData();
  }

  loadData() {
    this.profiles = this.systemService.getAllSettings();
    if (this.profiles.length > 0 && !this.currentProfile.id) {
       // Auto select first on initial load
       this.currentProfile = { ...this.profiles[0] };
    }
  }

  addNew() {
    this.currentProfile = {
      name: '',
      owner_name: '',
      phone: '',
      email: '',
      address: '',
      ntn: '',
      website: '',
      footer_note: '',
      currency: 'Rs.',
      status: 'ACTIVE'
    };
  }

  editProfile(p: CompanySettings) {
    this.currentProfile = { ...p };
  }

  async saveSettings() {
    if (!this.currentProfile.name) {
      Swal.fire('Error', 'Business Name is required', 'error');
      return;
    }
    await this.systemService.saveSetting(this.currentProfile);
    Swal.fire({ toast: true,
      position: 'top-end',
      icon: 'success',
      title: 'Profile saved successfully!',
      showConfirmButton: false,
      timer: 1500
    });
    this.loadData();
  }

  async onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        this.currentProfile.logo = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
  }

  async deleteProfile(id: number) {
    Swal.fire({ title: 'Delete this profile?',
      icon: 'warning',
      showCancelButton: true
    }).then(async res => {
      if (res.isConfirmed) {
        await this.systemService.deleteSetting(id);
        if (this.currentProfile.id === id) {
          this.addNew();
        }
        this.loadData();
        Swal.fire('Deleted', 'Profile removed', 'success');
      }
    });
  }

  async toggleStatus(p: CompanySettings) {
    if (!p.id) return;
    if (p.status?.toUpperCase() === 'ACTIVE') {
      // If already active, maybe toggle to inactive? 
      // But the user said "oper wala active ho tu nechy wala deactive ho jahy"
      // implying we just want to set ONE to active.
      // So if I click a deactive one, it becomes active and the previous active becomes deactive.
      // If I click an already active one, nothing happens or it becomes inactive.
      // Let's just make it "Set as Active" button.
      return; 
    }
    
    await this.systemService.setActiveProfile(p.id);
    this.loadData();
    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title: `${p.name} is now the ACTIVE profile`,
      showConfirmButton: false,
      timer: 2000
    });
  }
}
