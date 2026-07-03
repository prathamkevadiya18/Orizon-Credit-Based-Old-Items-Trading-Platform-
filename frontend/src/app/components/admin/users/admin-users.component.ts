import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../../../services/admin.service';

@Component({
  selector: 'app-admin-users',
  imports: [FormsModule],
  templateUrl: './admin-users.component.html',
  styleUrl: './admin-users.component.css'
})
export class AdminUsersComponent implements OnInit {
  users: any[] = [];
  loading = false;
  searchQuery = '';
  message = '';
  errorMessage = '';

  constructor(
    private adminService: AdminService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.loadUsers();
  }

  loadUsers() {
    this.errorMessage = '';
    const params: any = {};
    if (this.searchQuery) params.search = this.searchQuery;

    // 1. Instant cache load
    this.adminService.getUsers(params, false).subscribe({
      next: (res) => {
        if (res && res.users) {
          this.users = res.users || [];
          this.cdr.detectChanges();
        }
      }
    });

    // 2. Background fresh fetch
    this.adminService.getUsers(params, true).subscribe({
      next: (res) => {
        console.log('Users loaded:', res);
        this.users = res.users || [];
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading users:', err);
        this.errorMessage = err.error?.message || 'Failed to load users. Make sure you are logged in as admin.';
        this.cdr.detectChanges();
      }
    });
  }

  toggleUser(userId: string) {
    this.adminService.toggleUser(userId).subscribe({
      next: (res) => {
        this.message = res.message;
        const user = this.users.find(u => u._id === userId);
        if (user) user.isActive = res.user.isActive;
        setTimeout(() => this.message = '', 3000);
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Failed to update user.';
      }
    });
  }

  updateCredits(userId: string, credits: number) {
    this.adminService.updateUserCredits(userId, credits).subscribe({
      next: (res) => {
        this.message = res.message;
        const user = this.users.find(u => u._id === userId);
        if (user) user.credits = res.user.credits;
        setTimeout(() => this.message = '', 3000);
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Failed to update credits.';
      }
    });
  }

  onSearch() {
    this.loadUsers();
  }
}
