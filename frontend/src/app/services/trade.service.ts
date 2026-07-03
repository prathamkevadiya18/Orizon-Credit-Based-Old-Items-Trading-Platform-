import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class TradeService {
  private apiUrl = 'http://localhost:5000/api/trades';

  constructor(private http: HttpClient) { }

  initiateTrade(productId: string, message: string = ''): Observable<any> {
    return this.http.post<any>(this.apiUrl, { productId, message }, { headers: this.getHeaders() });
  }

  getMyTrades(type: string = 'all'): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/my?type=${type}`, { headers: this.getHeaders() });
  }

  getTradeStatusForProduct(productId: string): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/status/${productId}`, { headers: this.getHeaders() });
  }

  acceptTrade(tradeId: string): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${tradeId}/accept`, {}, { headers: this.getHeaders() });
  }

  rejectTrade(tradeId: string): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${tradeId}/reject`, {}, { headers: this.getHeaders() });
  }

  cancelTrade(tradeId: string): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${tradeId}/cancel`, {}, { headers: this.getHeaders() });
  }

  private getHeaders(): HttpHeaders {
    const token = sessionStorage.getItem('Orizon_token');
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    });
  }
}
