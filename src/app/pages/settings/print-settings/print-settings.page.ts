import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { SystemService, PrintSettings, CompanySettings } from '../../../core/services/system.service';
import Swal from 'sweetalert2';
import { addIcons } from 'ionicons';
import { printOutline, documentTextOutline, logoWhatsapp, languageOutline, receiptOutline, saveOutline, arrowBackOutline, checkmarkCircle } from 'ionicons/icons';

@Component({
  selector: 'app-print-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, IonicModule],
  templateUrl: './print-settings.page.html',
  styleUrls: ['./print-settings.page.scss']
})
export class PrintSettingsPage implements OnInit {
  
  settings: PrintSettings = {
    print_receipt: true,
    paper_size: 'A4',
    header_text: '',
    footer_text: '',
    urdu_print: true,
    auto_whatsapp: false
  };

  primary_mode: string = 'PDF';

  company: CompanySettings = {
    name: '',
    address: '',
    phone: '',
    email: ''
  };

  constructor(private systemService: SystemService) {
    addIcons({ printOutline, documentTextOutline, logoWhatsapp, languageOutline, receiptOutline, saveOutline, arrowBackOutline, checkmarkCircle });
  }

  ngOnInit() {
    this.settings = this.systemService.getPrintSettings();
    this.company = this.systemService.getSettings();
    this.updatePrimaryMode();
  }

  updatePrimaryMode() {
    if (this.settings.paper_size === 'A4') this.primary_mode = 'PDF';
    else if (this.settings.paper_size === 'Thermal80') this.primary_mode = 'THERMAL';
    else if (this.settings.auto_whatsapp) this.primary_mode = 'WHATSAPP';
    else if (this.settings.urdu_print) this.primary_mode = 'URDU';
  }

  selectMode(mode: string) {
    this.primary_mode = mode;
    // Reset all to false/defaults, then set the selected one
    this.settings.auto_whatsapp = false;
    this.settings.urdu_print = false;
    
    if (mode === 'PDF') {
      this.settings.paper_size = 'A4';
    } else if (mode === 'THERMAL') {
      this.settings.paper_size = 'Thermal80';
    } else if (mode === 'WHATSAPP') {
      this.settings.auto_whatsapp = true;
    } else if (mode === 'URDU') {
      this.settings.urdu_print = true;
    }
  }

  // Action methods
  testPrint() {
    window.print();
  }

  downloadPDF() {
    const element = document.querySelector('.invoice-preview');
    if (!element) return;
    
    if (!(window as any).html2pdf) {
        Swal.fire('Error', 'PDF Library not loaded yet. Please wait a moment and refresh.', 'error');
        return;
    }

    const opt = {
      margin: 10,
      filename: `Invoice_${new Date().getTime()}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, logging: false, useCORS: true },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    try {
        (window as any).html2pdf().set(opt).from(element).save();
    } catch (err) {
        console.error('PDF Error:', err);
        Swal.fire('Error', 'Failed to generate PDF. Try again.', 'error');
    }
  }

  shareWhatsApp() {
    const companyName = this.company.name || 'IceFlow';
    const message = `*${companyName} Invoice*\n------------------\nCustomer: Cash Customer\nDate: 18-Mar-2026\nInvoice #: 8821\n------------------\nItem: Ice Block 25KG\nQty: 10\nTotal: 2,500\n------------------\n*Grand Total: 2,500*\n\nThank you for your business!`;
    
    const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(message)}`;
    
    // Redirecting instead of window.open to avoid popup blockers
    window.location.href = whatsappUrl;
  }

  setPaperSize(size: string) {
    this.settings.paper_size = size;
  }

  async saveSettings() {
    await this.systemService.updatePrintSettings(this.settings);
    Swal.fire({ icon: 'success',
      title: 'Settings Saved',
      text: 'Print and Export configurations updated successfully!',
      timer: 2000,
      showConfirmButton: false
    });
  }
}
