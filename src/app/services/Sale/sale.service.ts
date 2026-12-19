import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from '../../../environments/environment.development';
import { Observable } from 'rxjs';

export interface InstallmentFeature {
  enabled: boolean;
}

export interface SaleRequest {
  idClient: number | string;
  ClientDocument: string;
  PaymentMethod: string;
  items: Array<{
    Id: number;
    ProductName: string;
    Quantity: number;
    UnitPrice: number;
  }>;
  sendEmail: boolean;
  discountPercentage: number;
  isInstallmentSale: boolean;
  initialPayment: number;
  installmentCount: number;
}

export interface SaleResponse {
  message: string;
  invoiceNumber: string;
}

@Injectable({
  providedIn: 'root'
})
export class SaleService {

  private apiUrl = environment.apiUrl;
  
    constructor(private http: HttpClient) { }
  
    saveSale(data: SaleRequest): Observable<SaleResponse> {
      return this.http.post<SaleResponse>(`${this.apiUrl}/sale/saveSale`, data);
    }

    getInstallmentsEnabled(): Observable<InstallmentFeature> {
      return this.http.get<InstallmentFeature>(`${this.apiUrl}/sale/installments-enabled`);
    }
}
