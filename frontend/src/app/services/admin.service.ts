import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, of, shareReplay, tap } from 'rxjs';

const CACHE_KEYS = {
  dashboard: 'Orizon_admin_dashboard',
  users: 'Orizon_admin_users',
  products: 'Orizon_admin_products',
  trades: 'Orizon_admin_trades',
  contacts: 'Orizon_admin_contacts',
};

@Injectable({
  providedIn: 'root'
})
export class AdminService {
  private apiUrl = 'http://localhost:5000/api/admin';
  private dashboardCache: any = null;
  private usersCache: any = null;
  private tradesCache: any = null;
  private contactsCache: any = null;
  private productsCache: any = null;

  constructor(private http: HttpClient) {
    this.loadFromStorage();
  }

  // ✅ Load all caches from sessionStorage on init (instant load on F5)
  private loadFromStorage(): void {
    try {
      const d = sessionStorage.getItem(CACHE_KEYS.dashboard);
      if (d) this.dashboardCache = JSON.parse(d);
      const u = sessionStorage.getItem(CACHE_KEYS.users);
      if (u) this.usersCache = JSON.parse(u);
      const p = sessionStorage.getItem(CACHE_KEYS.products);
      if (p) this.productsCache = JSON.parse(p);
      const t = sessionStorage.getItem(CACHE_KEYS.trades);
      if (t) this.tradesCache = JSON.parse(t);
      const c = sessionStorage.getItem(CACHE_KEYS.contacts);
      if (c) this.contactsCache = JSON.parse(c);
    } catch { }
  }

  // ✅ Invalidate all caches (e.g. after any admin action)
  invalidateAll(): void {
    this.dashboardCache = null;
    this.usersCache = null;
    this.productsCache = null;
    this.tradesCache = null;
    this.contactsCache = null;
    Object.values(CACHE_KEYS).forEach(k => sessionStorage.removeItem(k));
  }

  getDashboard(forceRefresh = false): Observable<any> {
    if (!forceRefresh && this.dashboardCache) {
      return of(this.dashboardCache);
    }
    return this.http.get<any>(`${this.apiUrl}/dashboard`, { headers: this.getHeaders() }).pipe(
      tap(res => {
        this.dashboardCache = res;
        sessionStorage.setItem(CACHE_KEYS.dashboard, JSON.stringify(res));
      }),
      shareReplay(1)
    );
  }

  getUsers(params: any = {}, forceRefresh = false): Observable<any> {
    if (!forceRefresh && !params.search && this.usersCache) {
      return of(this.usersCache);
    }
    let httpParams = new HttpParams();
    Object.keys(params).forEach(key => {
      if (params[key]) httpParams = httpParams.set(key, params[key]);
    });
    return this.http.get<any>(`${this.apiUrl}/users`, { headers: this.getHeaders(), params: httpParams }).pipe(
      tap(res => {
        if (!params.search) {
          this.usersCache = res;
          sessionStorage.setItem(CACHE_KEYS.users, JSON.stringify(res));
        }
      }),
      shareReplay(1)
    );
  }

  toggleUser(userId: string): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/users/${userId}/toggle`, {}, { headers: this.getHeaders() }).pipe(
      tap(() => { this.usersCache = null; this.dashboardCache = null; sessionStorage.removeItem(CACHE_KEYS.users); sessionStorage.removeItem(CACHE_KEYS.dashboard); })
    );
  }

  updateUserCredits(userId: string, credits: number): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/users/${userId}/credits`, { credits }, { headers: this.getHeaders() }).pipe(
      tap(() => { this.usersCache = null; sessionStorage.removeItem(CACHE_KEYS.users); })
    );
  }

  getProducts(params: any = {}, forceRefresh = false): Observable<any> {
    if (!forceRefresh && !params.search && !params.status && this.productsCache) {
      return of(this.productsCache);
    }
    let httpParams = new HttpParams();
    Object.keys(params).forEach(key => {
      if (params[key]) httpParams = httpParams.set(key, params[key]);
    });
    return this.http.get<any>(`${this.apiUrl}/products`, { headers: this.getHeaders(), params: httpParams }).pipe(
      tap(res => {
        if (!params.search && !params.status) {
          this.productsCache = res;
          sessionStorage.setItem(CACHE_KEYS.products, JSON.stringify(res));
        }
      }),
      shareReplay(1)
    );
  }

  toggleFeature(productId: string): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/products/${productId}/feature`, {}, { headers: this.getHeaders() }).pipe(
      tap(() => { this.productsCache = null; this.dashboardCache = null; sessionStorage.removeItem(CACHE_KEYS.products); sessionStorage.removeItem(CACHE_KEYS.dashboard); })
    );
  }

  removeProduct(productId: string): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/products/${productId}`, { headers: this.getHeaders() }).pipe(
      tap(() => { this.productsCache = null; this.dashboardCache = null; sessionStorage.removeItem(CACHE_KEYS.products); sessionStorage.removeItem(CACHE_KEYS.dashboard); })
    );
  }

  getTrades(params: any = {}, forceRefresh = false): Observable<any> {
    if (!forceRefresh && !params.status && this.tradesCache) {
      return of(this.tradesCache);
    }
    let httpParams = new HttpParams();
    Object.keys(params).forEach(key => {
      if (params[key]) httpParams = httpParams.set(key, params[key]);
    });
    return this.http.get<any>(`${this.apiUrl}/trades`, { headers: this.getHeaders(), params: httpParams }).pipe(
      tap(res => {
        if (!params.status) {
          this.tradesCache = res;
          sessionStorage.setItem(CACHE_KEYS.trades, JSON.stringify(res));
        }
      }),
      shareReplay(1)
    );
  }

  getContacts(forceRefresh = false): Observable<any> {
    if (!forceRefresh && this.contactsCache) {
      return of(this.contactsCache);
    }
    return this.http.get<any>(`${this.apiUrl}/contacts`, { headers: this.getHeaders() }).pipe(
      tap(res => {
        this.contactsCache = res;
        sessionStorage.setItem(CACHE_KEYS.contacts, JSON.stringify(res));
      }),
      shareReplay(1)
    );
  }

  markContactRead(contactId: string): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/contacts/${contactId}/read`, {}, { headers: this.getHeaders() }).pipe(
      tap(() => { this.contactsCache = null; sessionStorage.removeItem(CACHE_KEYS.contacts); })
    );
  }

  private getHeaders(): HttpHeaders {
    const token = sessionStorage.getItem('Orizon_token');
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    });
  }
}
