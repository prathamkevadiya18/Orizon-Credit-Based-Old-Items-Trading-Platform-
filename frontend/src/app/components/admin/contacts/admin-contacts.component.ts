import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AdminService } from '../../../services/admin.service';

@Component({
  selector: 'app-admin-contacts',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './admin-contacts.component.html',
  styleUrl: './admin-contacts.component.css'
})
export class AdminContactsComponent implements OnInit {
  contacts: any[] = [];
  loading = false;

  constructor(
    private adminService: AdminService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    this.loadContacts();
  }

  loadContacts() {
    // 1. Instant cache load
    this.adminService.getContacts(false).subscribe({
      next: (res: any) => {
        if (res && (res.contacts || Array.isArray(res))) {
          this.contacts = res.contacts || res;
          this.cdr.detectChanges();
        }
      }
    });

    // 2. Background fresh fetch
    this.adminService.getContacts(true).subscribe({
      next: (res: any) => {
        this.contacts = res.contacts || res;
        this.cdr.detectChanges();
      },
      error: () => {
        this.cdr.detectChanges();
      }
    });
  }

  markRead(id: string) {
    this.adminService.markContactRead(id).subscribe({
      next: () => {
        const c = this.contacts.find(x => x._id === id);
        if (c) c.isRead = true;
        this.cdr.detectChanges();
      }
    });
  }

  formatDate(date: string | any): string {
    if (!date) return 'N/A';
    if (date && typeof date === 'object' && date._seconds) {
      return new Date(date._seconds * 1000).toLocaleString();
    }
    if (date && typeof date === 'object' && date.seconds) {
      return new Date(date.seconds * 1000).toLocaleString();
    }
    const d = new Date(date);
    if (isNaN(d.getTime())) return 'N/A';
    return d.toLocaleString();
  }
}
