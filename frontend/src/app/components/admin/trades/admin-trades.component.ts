import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../../../services/admin.service';

@Component({
  selector: 'app-admin-trades',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './admin-trades.component.html',
  styleUrl: './admin-trades.component.css'
})
export class AdminTradesComponent implements OnInit {
  trades: any[] = [];
  loading = false;
  statusFilter = '';
  errorMessage = '';

  constructor(
    private adminService: AdminService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.loadTrades();
  }

  loadTrades() {
    this.errorMessage = '';
    const params: any = {};
    if (this.statusFilter) params.status = this.statusFilter;

    // 1. Instant cache load
    this.adminService.getTrades(params, false).subscribe({
      next: (res) => {
        if (res && res.trades) {
          this.trades = res.trades || [];
          this.cdr.detectChanges();
        }
      }
    });

    // 2. Background fresh fetch
    this.adminService.getTrades(params, true).subscribe({
      next: (res) => {
        this.trades = res.trades || [];
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.trades = [];
        this.errorMessage = err.error?.message || 'Failed to load trades. Make sure you are logged in as admin.';
        this.cdr.detectChanges();
      }
    });
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'pending': return 'badge-pending';
      case 'completed': return 'badge-completed';
      case 'rejected': return 'badge-rejected';
      case 'cancelled': return 'badge-cancelled';
      default: return 'badge-pending';
    }
  }

  formatDate(date: string | any): string {
    if (!date) return 'N/A';
    // Handle Firestore Timestamp objects
    if (date && typeof date === 'object' && date._seconds) {
      return new Date(date._seconds * 1000).toLocaleDateString();
    }
    if (date && typeof date === 'object' && date.seconds) {
      return new Date(date.seconds * 1000).toLocaleDateString();
    }
    const d = new Date(date);
    if (isNaN(d.getTime())) return 'N/A';
    return d.toLocaleDateString();
  }
}
