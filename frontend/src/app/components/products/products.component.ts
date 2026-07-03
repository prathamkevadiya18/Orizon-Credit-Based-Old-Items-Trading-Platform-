import { Component, OnDestroy, OnInit, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ProductService, Product } from '../../services/product.service';

@Component({
  selector: 'app-products',
  imports: [FormsModule],
  templateUrl: './products.component.html',
  styleUrl: './products.component.css'
})
export class ProductsComponent implements OnInit {
  products: Product[] = [];
  loaded = false;
  topMessage = '';
  currentPage = 1;
  totalPages = 1;
  totalProducts = 0;

  searchQuery = '';
  selectedCategory = 'All';
  selectedCondition = '';
  sortBy = '-createdAt';

  categories = ['All', 'Electronics', 'Furniture', 'Clothing', 'Books', 'Vehicles', 'Sports', 'Home & Garden', 'Toys', 'Music', 'Other'];
  conditions = ['', 'Like New', 'Good', 'Fair', 'Used'];
  private filterTimer: ReturnType<typeof setTimeout> | null = null;
  private requestId = 0;
  private messageTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private productService: ProductService,
    private route: ActivatedRoute,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit() {
    const state = history.state;

    if (state?.successMessage) {
      this.topMessage = state.successMessage;
      this.queueClearMessage(2500);
    }

    this.route.queryParams.subscribe(params => {
      if (params['category']) {
        this.selectedCategory = params['category'];
      }
      if (params['search']) {
        this.searchQuery = params['search'];
      }
      this.loadProducts();
    });
  }

  ngOnDestroy() {
    if (this.filterTimer) {
      clearTimeout(this.filterTimer);
    }
    if (this.messageTimer) {
      clearTimeout(this.messageTimer);
    }
  }

  loadProducts() {
    const activeRequestId = ++this.requestId;
    const filters: any = {
      page: this.currentPage,
      limit: 9,
      sort: this.sortBy
    };

    if (this.selectedCategory !== 'All') filters.category = this.selectedCategory;
    if (this.selectedCondition) filters.condition = this.selectedCondition;
    if (this.searchQuery.trim()) filters.search = this.searchQuery.trim();

    const cached = this.productService.getCachedProducts(filters);
    if (cached) {
      this.products = cached.products;
      this.loaded = true;
      if (cached.pagination) {
        this.totalPages = cached.pagination.pages;
        this.totalProducts = cached.pagination.total;
      }
      this.cdr.detectChanges(); // INSTANTLY UPDATE VIEW FROM CACHE
    } else {
      this.products = [];
      this.loaded = false;
      this.cdr.detectChanges(); // SHOW LOADING STATE INSTANTLY
    }

    this.productService.getProducts(filters).subscribe({
      next: (res) => {
        if (activeRequestId !== this.requestId) return;
        this.products = res.products;
        this.loaded = true;
        if (res.pagination) {
          this.totalPages = res.pagination.pages;
          this.totalProducts = res.pagination.total;
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        if (activeRequestId !== this.requestId) return;
        this.products = [];
        this.loaded = true;
        this.totalPages = 1;
        this.totalProducts = 0;
        this.cdr.detectChanges();
      }
    });
  }

  private queueClearMessage(delay: number) {
    if (this.messageTimer) {
      clearTimeout(this.messageTimer);
    }
    this.messageTimer = setTimeout(() => {
      this.topMessage = '';
    }, delay);
  }

  private queueReload(delay = 120) {
    if (this.filterTimer) {
      clearTimeout(this.filterTimer);
    }
    this.filterTimer = setTimeout(() => {
      this.currentPage = 1;
      this.loadProducts();
    }, delay);
  }

  onSearchInput() {
    this.queueReload(220);
  }

  onSearch() {
    this.currentPage = 1;
    this.loadProducts();
  }

  onFilterChange() {
    this.queueReload(100);
  }

  goToPage(page: number) {
    if (page >= 1 && page <= this.totalPages) {
      this.currentPage = page;
      this.loadProducts();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  getImageUrl(product: Product): string {
    if (product.images && product.images.length > 0) {
      const img = product.images[0];
      if (img.startsWith('data:')) return img;
      return 'http://localhost:5000' + img;
    }
    return '';
  }

  getPages(): number[] {
    const pages = [];
    for (let i = 1; i <= this.totalPages; i++) {
      pages.push(i);
    }
    return pages;
  }

  navigateToProduct(product: Product) {
    this.router.navigate(['/product', product._id], { state: { productId: product._id, product } });
  }

  prefetchProduct(id: string) {
    this.productService.prefetchProduct(id);
  }
}
