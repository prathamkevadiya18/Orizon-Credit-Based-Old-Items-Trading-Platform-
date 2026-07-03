import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminService } from '../../../services/admin.service';

@Component({
  selector: 'app-admin-dashboard',
  imports: [RouterLink],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.css'
})
export class AdminDashboardComponent implements OnInit {
  stats: any = null;
  recentUsers: any[] = [];
  recentTrades: any[] = [];
  categoryStats: any[] = [];
  loading = false;
  errorMessage = '';

  constructor(
    private adminService: AdminService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.loadDashboard();
  }

  loadDashboard() {
    // 1. Instant Cache fetch
    this.adminService.getDashboard(false).subscribe({
      next: (res) => {
        if (res && res.stats) {
          this.stats = res.stats;
          this.recentUsers = res.recentUsers || [];
          this.recentTrades = res.recentTrades || [];
          this.categoryStats = res.categoryStats || [];
          this.cdr.detectChanges();
        }
      }
    });

    // 2. Background fresh fetch
    this.adminService.getDashboard(true).subscribe({
      next: (res) => {
        this.stats = res.stats || {};
        this.recentUsers = res.recentUsers || [];
        this.recentTrades = res.recentTrades || [];
        this.categoryStats = res.categoryStats || [];
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Failed to load dashboard. Make sure you are logged in as admin.';
        this.cdr.detectChanges();
      }
    });
  }
}
