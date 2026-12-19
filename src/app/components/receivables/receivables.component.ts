import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TitleService } from '../../shared/services/title.service';
import { ReceivablesService, SaleInstallment, SaleReceivable } from '../../services/Sale/receivables.service';

@Component({
  selector: 'app-receivables',
  standalone: true,
  imports: [CommonModule, FormsModule, CurrencyPipe, DatePipe],
  templateUrl: './receivables.component.html',
  styleUrl: './receivables.component.css'
})
export default class ReceivablesComponent implements OnInit {
  receivables: SaleReceivable[] = [];
  paymentAmounts: Record<number, number> = {};
  paymentMethods: Record<number, string> = {};
  loading = true;
  savingInstallmentId: number | null = null;
  errorMessage = '';
  successMessage = '';

  constructor(
    private readonly receivablesService: ReceivablesService,
    private readonly titleService: TitleService
  ) {}

  ngOnInit(): void {
    this.titleService.setTitle('Cartera pendiente');
    this.loadReceivables();
  }

  loadReceivables(): void {
    this.loading = true;
    this.errorMessage = '';
    this.receivablesService.getOpenReceivables().subscribe({
      next: receivables => {
        this.receivables = receivables;
        this.paymentAmounts = {};
        this.paymentMethods = {};
        for (const receivable of receivables) {
          for (const installment of receivable.installments) {
            if (installment.balance > 0) {
              this.paymentAmounts[installment.id] = installment.balance;
              this.paymentMethods[installment.id] = 'Efectivo';
            }
          }
        }
        this.loading = false;
      },
      error: error => {
        this.errorMessage = error.error?.message ?? 'No fue posible cargar la cartera pendiente.';
        this.loading = false;
      }
    });
  }

  recordPayment(installment: SaleInstallment): void {
    const amount = this.paymentAmounts[installment.id];
    if (!Number.isFinite(amount) || amount <= 0 || amount > installment.balance) {
      this.errorMessage = 'El pago debe ser mayor que cero y no superar el saldo de la cuota.';
      return;
    }

    this.savingInstallmentId = installment.id;
    this.errorMessage = '';
    this.successMessage = '';
    this.receivablesService.recordPayment(
      installment.id,
      amount,
      this.paymentMethods[installment.id]
    ).subscribe({
      next: response => {
        this.successMessage = response.message;
        this.savingInstallmentId = null;
        this.loadReceivables();
      },
      error: error => {
        this.errorMessage = error.error?.message ?? 'No fue posible registrar el pago.';
        this.savingInstallmentId = null;
      }
    });
  }

  trackByReceivable(_index: number, receivable: SaleReceivable): number {
    return receivable.saleId;
  }

  trackByInstallment(_index: number, installment: SaleInstallment): number {
    return installment.id;
  }
}
