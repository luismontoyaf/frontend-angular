import { Component, Inject, Input, OnInit } from '@angular/core';
import { MessageService } from '../../services/message-service.service';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { InvoiceService } from '../../../services/Invoice/invoice.service';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-success-sale-modal',
  imports: [CommonModule],
  templateUrl: './success-sale-modal.component.html',
  styleUrl: './success-sale-modal.component.css'
})
export class SuccessSaleModalComponent implements OnInit {
  
  @Input() userEmail: string = ''; // Email del usuario
  clientName: any;
  clientEmail: any;
  clientPhone: any;
  clientTypeDocument: any;
  clientDocument: any;
  idClient: any;
  PaymentMethod: any;
  items: any;
  user: any;
  metodoSeleccionado: any;
  products: any;
  quantities: any;
  numeroFactura: any;
  discountPercentage: number = 0;
  isInstallmentSale = false;
  initialPayment = 0;
  installmentCount = 0;

  constructor(private messageService: MessageService, 
    private router: Router, 
    private dialogRef: MatDialogRef<SuccessSaleModalComponent>,
    private invoiceService: InvoiceService,
    @Inject(MAT_DIALOG_DATA) public data: any) {
      this.userEmail = data.userEmail;
      this.idClient = data.idClient;
      this.PaymentMethod = data.PaymentMethod;
      this.items = data.items;
      this.numeroFactura = data.numeroFactura;
      this.discountPercentage = data.discountPercentage;
      this.isInstallmentSale = data.isInstallmentSale ?? false;
      this.initialPayment = data.initialPayment ?? 0;
      this.installmentCount = data.installmentCount ?? 0;
    }
  messageModal: string = '';
  proccessKey: string = '';

  ngOnInit() {
    this.messageService.message$.subscribe((message) => {
      this.messageModal = message;
    });

    this.messageService.proccess$.subscribe((key) => {
      this.proccessKey = key;
    });
  }

  downloadPDF() {
    const formattedDate = new Date().toLocaleString('sv-SE').replace(' ', '_').replace(/:/g, '-');
    
    this.invoiceService.generateInvoice({
      idClient: this.idClient,
      PaymentMethod: this.PaymentMethod,
      numInvoice: this.numeroFactura,
      items: this.items,
      sendEmail: false,
      discountPercentage: this.discountPercentage,
      isInstallmentSale: this.isInstallmentSale,
      initialPayment: this.initialPayment,
      installmentCount: this.installmentCount
      }).subscribe((blob: Blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `FacturaVenta_${formattedDate}.pdf`;
        a.click();
      });
  }

  closeModal() {
    const tenant = sessionStorage.getItem('tenantId');

    this.dialogRef.close();

    this.router.navigateByUrl('/', { skipLocationChange: true }).then(() => {
      this.router.navigate([`/${tenant}/dashboard/sale`]);
    });
  }
}
