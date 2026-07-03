import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminService } from '../../../services/admin.service';

@Component({
  selector: 'app-admin-products',
  imports: [FormsModule],
  templateUrl: './admin-products.component.html',
  styleUrl: './admin-products.component.css'
})
export class AdminProductsComponent implements OnInit {
  products: any[] = [];
  loading = false;
  searchQuery = '';
  statusFilter = '';
  message = '';
  errorMessage = '';

  constructor(
    private adminService: AdminService,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit() {
    this.loadProducts();
  }

  loadProducts() {
    this.errorMessage = '';
    const params: any = {};
    if (this.searchQuery) params.search = this.searchQuery;
    if (this.statusFilter) params.status = this.statusFilter;

    // 1. Instant cache load
    this.adminService.getProducts(params, false).subscribe({
      next: (res) => {
        if (res && res.products) {
          this.products = res.products || [];
          this.cdr.detectChanges();
        }
      }
    });

    // 2. Background fresh fetch
    this.adminService.getProducts(params, true).subscribe({
      next: (res) => {
        console.log('Products loaded:', res);
        this.products = res.products || [];
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading products:', err);
        this.errorMessage = err.error?.message || 'Failed to load products. Make sure you are logged in as admin.';
        this.cdr.detectChanges();
      }
    });
  }

  toggleFeature(productId: string) {
    this.adminService.toggleFeature(productId).subscribe({
      next: (res) => {
        this.message = res.message;
        const product = this.products.find(p => p._id === productId);
        if (product) product.isFeatured = !product.isFeatured;
        setTimeout(() => this.message = '', 3000);
      },
      error: (err) => {
        this.errorMessage = err.error?.message || 'Failed to update product.';
      }
    });
  }

  removeProduct(productId: string) {
    if (confirm('Are you sure you want to remove this product?')) {
      this.adminService.removeProduct(productId).subscribe({
        next: (res) => {
          this.message = res.message;
          this.products = this.products.filter(p => p._id !== productId);
          setTimeout(() => this.message = '', 3000);
        },
        error: (err) => {
          this.errorMessage = err.error?.message || 'Failed to remove product.';
        }
      });
    }
  }

  onSearch() {
    this.loadProducts();
  }

  getImageUrl(product: any): string {
    if (product.images && product.images.length > 0) {
      const img = product.images[0];
      if (img.startsWith('data:')) return img;
      return 'http://localhost:5000' + img;
    }
    return '';
  }
}
