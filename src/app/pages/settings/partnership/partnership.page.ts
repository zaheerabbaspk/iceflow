import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonContent, IonIcon, IonModal } from '@ionic/angular/standalone';
import { MasterSettingsService, Partnership } from '../../../core/services/master-settings.service';
import { AuthService } from '../../../core/services/auth.service';
import Swal from 'sweetalert2';
import { addIcons } from 'ionicons';
import { 
  createOutline, 
  trash, 
  arrowBackOutline, 
  informationCircleOutline 
} from 'ionicons/icons';

@Component({
  selector: 'app-partnership',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonContent, IonIcon, IonModal],
  templateUrl: './partnership.page.html',
})
export class PartnershipPage implements OnInit {
  partnerships: Partnership[] = [];
  newItem: Partnership = { partner_name: '', share_percentage: undefined as any };
  ownerName: string = 'Owner';
  isEditModalOpen: boolean = false;
  editingItem: any = null;

  constructor(
    private mss: MasterSettingsService,
    private auth: AuthService
  ) {
    addIcons({ createOutline, trash, arrowBackOutline, informationCircleOutline });
  }

  ngOnInit() {
    this.loadData();
    const user = this.auth.getCurrentUser();
    if (user) {
      this.ownerName = user.full_name || user.username || 'Owner';
    }
  }

  loadData() {
    this.partnerships = this.mss.getPartnerships();
  }

  get ownerShare(): number {
    const partnerTotal = this.partnerships.reduce((sum, p) => sum + (p.share_percentage || 0), 0);
    return Math.max(0, 100 - partnerTotal);
  }

  async saveItem() {
    if (!this.newItem.partner_name || !this.newItem.share_percentage) {
      Swal.fire({ title: 'Error',
        text: 'Please fill all required fields',
        icon: 'error', });
      return;
    }
    await this.mss.savePartnership(this.newItem);
    Swal.fire({ title: 'Success',
      text: 'Partnership saved',
      icon: 'success', });
    this.newItem = { partner_name: '', share_percentage: undefined as any };
    this.loadData();
  }

  async deleteItem(id: number) {
    Swal.fire({ title: 'Delete this partnership?',
      icon: 'warning',
      showCancelButton: true, }).then(async result => {
      if (result.isConfirmed) {
        await this.mss.deletePartnership(id);
        this.loadData();
        Swal.fire({ title: 'Deleted',
          text: '',
          icon: 'success', });
      }
    });
  }

  editItem(item: any) {
    this.editingItem = { ...item };
    this.isEditModalOpen = true;
  }

  closeEditModal() {
    this.isEditModalOpen = false;
    this.editingItem = null;
  }

  async saveEdit() {
    if (!this.editingItem) return;

    if (this.editingItem.isOwner) {
      // Update Owner Profile Name
      const success = await this.auth.updateUserProfile(this.editingItem.partner_name);
      if (success) {
        this.ownerName = this.editingItem.partner_name;
        Swal.fire('Success', 'Owner name updated', 'success');
        this.closeEditModal();
      } else {
        Swal.fire('Error', 'Failed to update owner name', 'error');
      }
    } else {
      // Update Partner
      if (!this.editingItem.partner_name || !this.editingItem.share_percentage) {
        Swal.fire('Error', 'Please fill all fields', 'error');
        return;
      }
      await this.mss.savePartnership(this.editingItem);
      Swal.fire('Success', 'Partner details updated', 'success');
      this.closeEditModal();
      this.loadData();
    }
  }
}
