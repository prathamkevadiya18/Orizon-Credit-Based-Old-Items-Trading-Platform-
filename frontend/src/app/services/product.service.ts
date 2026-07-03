import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, finalize, of, shareReplay, tap } from 'rxjs';

export interface Product {
  _id: string;
  title: string;
  description: string;
  category: string;
  condition: string;
  creditPrice: number;
  images: string[];
  seller: any;
  buyer?: any;
  location: string;
  status: string;
  views: number;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
  soldAt?: string;
}

export interface ProductResponse {
  success: boolean;
  products: Product[];
  pagination?: {
    current: number;
    pages: number;
    total: number;
  };
}

@Injectable({
  providedIn: 'root'
})
export class ProductService {
  private apiUrl = 'http://localhost:5000/api/products';
  private readonly myProductsStorageKey = 'Orizon_my_products_cache';
  private productsCache = new Map<string, ProductResponse>();
  private inFlightRequests = new Map<string, Observable<ProductResponse>>();
  private productDetailCache = new Map<string, Product>();
  private inFlightProductRequests = new Map<string, Observable<any>>();
  private myProductsCache: Product[] | null = null;
  private myProductsInFlight: Observable<any> | null = null;

  constructor(private http: HttpClient) {
    this.loadMyProductsCache();
    this.loadBrowseCache();
  }

  private loadBrowseCache(): void {
    const raw = sessionStorage.getItem('Orizon_browse_cache');
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        for (const key of Object.keys(parsed)) {
          this.productsCache.set(key, parsed[key]);
        }
      } catch { }
    }
  }

  private persistBrowseCache(): void {
    const obj: any = {};
    for (const [key, value] of this.productsCache.entries()) {
      obj[key] = value;
    }
    sessionStorage.setItem('Orizon_browse_cache', JSON.stringify(obj));
  }

  getCachedMyProducts(): Product[] | null {
    return this.myProductsCache;
  }

  private loadMyProductsCache(): void {
    const raw = sessionStorage.getItem(this.myProductsStorageKey);
    if (!raw) {
      return;
    }

    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        this.myProductsCache = parsed;
        this.cacheProductDetails(parsed);
      }
    } catch {
      this.myProductsCache = null;
      sessionStorage.removeItem(this.myProductsStorageKey);
    }
  }

  private persistMyProductsCache(products: Product[]): void {
    this.myProductsCache = products;
    sessionStorage.setItem(this.myProductsStorageKey, JSON.stringify(products));
  }

  addOptimisticMyProduct(product: Product): void {
    const currentProducts = this.myProductsCache || [];
    this.persistMyProductsCache([product, ...currentProducts.filter((item) => item._id !== product._id)]);
    this.cacheProductDetails([product]);
  }

  replaceMyProduct(tempId: string, product: Product): void {
    const currentProducts = this.myProductsCache || [];
    const nextProducts = currentProducts.some((item) => item._id === tempId)
      ? currentProducts.map((item) => item._id === tempId ? product : item)
      : [product, ...currentProducts];

    this.persistMyProductsCache(nextProducts);
    this.productDetailCache.delete(tempId);
    this.cacheProductDetails([product]);
  }

  removeMyProduct(productId: string): void {
    const currentProducts = this.myProductsCache || [];
    this.persistMyProductsCache(currentProducts.filter((item) => item._id !== productId));
    this.productDetailCache.delete(productId);
  }

  private clearMyProductsCache(): void {
    this.myProductsCache = null;
    this.myProductsInFlight = null;
    sessionStorage.removeItem(this.myProductsStorageKey);
  }

  private createFilterKey(filters: any = {}): string {
    return JSON.stringify(
      Object.keys(filters)
        .sort()
        .reduce((acc: any, key) => {
          acc[key] = filters[key];
          return acc;
        }, {})
    );
  }

  getCachedProducts(filters: any = {}): ProductResponse | null {
    const key = this.createFilterKey(filters);
    return this.productsCache.get(key) || null;
  }

  private cacheProductDetails(products: Product[]): void {
    products.forEach((product) => {
      if (product && product._id) {
        this.productDetailCache.set(product._id, product);
      }
    });
  }

  getCachedProduct(id: string): Product | null {
    return this.productDetailCache.get(id) || null;
  }

  getProducts(filters: any = {}, forceRefresh = false): Observable<ProductResponse> {
    const key = this.createFilterKey(filters);

    if (!forceRefresh) {
      const pendingRequest = this.inFlightRequests.get(key);
      if (pendingRequest) {
        return pendingRequest;
      }
    }

    let params = new HttpParams();
    Object.keys(filters).forEach(key => {
      if (filters[key]) {
        params = params.set(key, filters[key]);
      }
    });

    const request$ = this.http.get<ProductResponse>(this.apiUrl, { params }).pipe(
      tap((response) => {
        this.productsCache.set(key, response);
        this.persistBrowseCache();
        this.cacheProductDetails(response.products || []);
      }),
      finalize(() => {
        this.inFlightRequests.delete(key);
      }),
      shareReplay(1)
    );

    this.inFlightRequests.set(key, request$);
    return request$;
  }

  prefetchBrowseData(): void {
    this.getProducts({ page: 1, limit: 9, sort: '-createdAt' }).subscribe({
      error: () => { }
    });
  }

  private featuredCache$: Observable<any> | null = null;

  getFeatured(forceRefresh = false): Observable<any> {
    if (!forceRefresh && this.featuredCache$) {
      return this.featuredCache$; // ✅ CACHE ENABLED — API call sirf ek baar
    }
    const request$ = this.http.get<any>(`${this.apiUrl}/featured`).pipe(
      tap((response) => {
        this.cacheProductDetails(response.products || []);
      }),
      shareReplay(1)
    );
    this.featuredCache$ = request$;
    return request$;
  }

  getProduct(id: string, forceRefresh = false): Observable<any> {
    if (!forceRefresh) {
      const pendingRequest = this.inFlightProductRequests.get(id);
      if (pendingRequest) {
        return pendingRequest;
      }
    }

    const request$ = this.http.get<any>(`${this.apiUrl}/${id}`).pipe(
      tap((response) => {
        if (response?.product?._id) {
          this.productDetailCache.set(response.product._id, response.product);
        }
      }),
      finalize(() => {
        this.inFlightProductRequests.delete(id);
      }),
      shareReplay(1)
    );

    this.inFlightProductRequests.set(id, request$);
    return request$;
  }

  prefetchProduct(id: string): void {
    this.getProduct(id).subscribe({
      error: () => { }
    });
  }

  getMyProducts(forceRefresh = false): Observable<any> {
    if (!forceRefresh && this.myProductsInFlight) {
      return this.myProductsInFlight;
    }

    const request$ = this.http.get<any>(`${this.apiUrl}/my`, { headers: this.getHeaders() }).pipe(
      tap((res) => {
        const products = res?.products || [];
        this.persistMyProductsCache(products);
        this.cacheProductDetails(products);
      }),
      finalize(() => {
        this.myProductsInFlight = null;
      }),
      shareReplay(1)
    );

    this.myProductsInFlight = request$;
    return request$;
  }

  createProduct(data: any): Observable<any> {
    return this.http.post<any>(this.apiUrl, data, { headers: this.getHeaders() }).pipe(
      tap(() => {
        this.clearMyProductsCache();
      })
    );
  }

  updateProduct(id: string, data: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/${id}`, data, { headers: this.getHeaders() }).pipe(
      tap(() => {
        this.clearMyProductsCache();
      })
    );
  }

  deleteProduct(id: string): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/${id}`, { headers: this.getHeaders() }).pipe(
      tap(() => {
        this.clearMyProductsCache();
      })
    );
  }

  getCategoryStats(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/categories/stats`);
  }

  private getHeaders(): HttpHeaders {
    const token = sessionStorage.getItem('Orizon_token');
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    });
  }

  private getAuthHeader(): HttpHeaders {
    const token = sessionStorage.getItem('Orizon_token');
    return new HttpHeaders({
      'Authorization': `Bearer ${token}`
    });
  }
}
