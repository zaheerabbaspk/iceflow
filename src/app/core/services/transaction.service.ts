import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Sale, Purchase } from '../models/transaction.model';

@Injectable({ providedIn: 'root' })
export class TransactionService {
  constructor() { }

  saveSales(sale: Sale): Observable<any> {
    return new Observable();
  }

  savePurchase(purchase: Purchase): Observable<any> {
    return new Observable();
  }

  getRecentTransactions(type: 'sales' | 'purchase'): Observable<{ status: string; data: any[] }> {
    return new Observable();
  }
}
