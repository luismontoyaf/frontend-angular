import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment.development';

export interface InstallmentPayment {
  amount: number;
  paymentMethod: string;
  paidAt: string;
}

export interface SaleInstallment {
  id: number;
  installmentNumber: number;
  dueDate: string;
  amount: number;
  paidAmount: number;
  balance: number;
  status: 'pending' | 'partial' | 'paid';
  payments: InstallmentPayment[];
}

export interface SaleReceivable {
  saleId: number;
  invoiceNumber: string;
  clientName: string;
  clientDocument: string;
  saleDate: string;
  totalAmount: number;
  initialPayment: number;
  initialPaymentMethod: string;
  outstandingBalance: number;
  installments: SaleInstallment[];
}

@Injectable({ providedIn: 'root' })
export class ReceivablesService {
  private readonly apiUrl = `${environment.apiUrl}/sale`;

  constructor(private readonly http: HttpClient) {}

  getOpenReceivables(): Observable<SaleReceivable[]> {
    return this.http.get<SaleReceivable[]>(`${this.apiUrl}/receivables`);
  }

  recordPayment(installmentId: number, amount: number, paymentMethod: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.apiUrl}/installments/${installmentId}/payments`,
      { amount, paymentMethod }
    );
  }
}
