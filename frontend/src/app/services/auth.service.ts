import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { Router } from '@angular/router';

export interface User {
  id: string;
  _id?: string;
  name: string;
  email: string;
  credits: number;
  role: string;
  phone: string;
  city: string;
  state: string;
  pincode: string;
  address: string;
  bio: string;
  avatar: string;
  totalTrades: number;
  rating: number;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  token: string;
  user: User;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private apiUrl = 'http://localhost:5000/api/auth';
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  constructor(private http: HttpClient, private router: Router) {
    this.loadUser();
  }

  private loadUser(): void {
    const token = sessionStorage.getItem('Orizon_token');
    const storedUser = sessionStorage.getItem('Orizon_user');
    if (token && storedUser) {
      try {
        this.currentUserSubject.next(this.normalizeUser(JSON.parse(storedUser)));
      } catch {
        this.logout();
      }
    }
  }

  register(data: { name: string; email: string; password: string; phone?: string; city?: string }): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/register`, data).pipe(
      tap(res => {
        if (res.success) {
          const user = this.normalizeUser(res.user);
          sessionStorage.setItem('Orizon_token', res.token);
          sessionStorage.setItem('Orizon_user', JSON.stringify(user));
          this.currentUserSubject.next(user);
        }
      })
    );
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, { email, password }).pipe(
      tap(res => {
        if (res.success) {
          const user = this.normalizeUser(res.user);
          sessionStorage.setItem('Orizon_token', res.token);
          sessionStorage.setItem('Orizon_user', JSON.stringify(user));
          this.currentUserSubject.next(user);
        }
      })
    );
  }

  getProfile(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/me`, { headers: this.getHeaders() });
  }

  getStats(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/stats`, { headers: this.getHeaders() });
  }

  updateProfile(data: any): Observable<any> {
    return this.http.put<any>(`${this.apiUrl}/profile`, data, { headers: this.getHeaders() }).pipe(
      tap(res => {
        if (res.success) {
          const user = this.normalizeUser(res.user);
          sessionStorage.setItem('Orizon_user', JSON.stringify(user));
          this.currentUserSubject.next(user);
        }
      })
    );
  }

  logout(): void {
    sessionStorage.removeItem('Orizon_token');
    sessionStorage.removeItem('Orizon_user');
    this.currentUserSubject.next(null);
    this.router.navigate(['/']);
  }

  getToken(): string | null {
    return sessionStorage.getItem('Orizon_token');
  }

  isLoggedIn(): boolean {
    return !!this.getToken();
  }

  isAdmin(): boolean {
    const user = this.currentUserSubject.value;
    return user?.role === 'admin';
  }

  get currentUser(): User | null {
    return this.currentUserSubject.value;
  }

  refreshUser(): void {
    this.getProfile().subscribe({
      next: (res) => {
        if (res.success) {
          const user = this.normalizeUser(res.user);
          sessionStorage.setItem('Orizon_user', JSON.stringify(user));
          this.currentUserSubject.next(user);
        }
      }
    });
  }

  private normalizeUser(user: Partial<User> & { _id?: string }): User {
    const normalizedId = user.id || user._id || '';
    return {
      id: normalizedId,
      _id: user._id || normalizedId,
      name: user.name || '',
      email: user.email || '',
      credits: user.credits ?? 0,
      role: user.role || 'user',
      phone: user.phone || '',
      city: user.city || '',
      state: user.state || '',
      pincode: user.pincode || '',
      address: user.address || '',
      bio: user.bio || '',
      avatar: user.avatar || '',
      totalTrades: user.totalTrades ?? 0,
      rating: user.rating ?? 0
    };
  }

  private getHeaders(): HttpHeaders {
    const token = this.getToken();
    return new HttpHeaders({
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`
    });
  }
}
