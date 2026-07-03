import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ProductService, Product } from '../../services/product.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-home',
  imports: [RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css'
})
export class HomeComponent implements OnInit {
  featuredProducts: Product[] = [];
  loading = true;
  categories = [
    { name: 'Electronics', icon: '💻', count: 0 },
    { name: 'Furniture', icon: '🪑', count: 0 },
    { name: 'Clothing', icon: '👕', count: 0 },
    { name: 'Books', icon: '📚', count: 0 },
    { name: 'Vehicles', icon: '🚗', count: 0 },
    { name: 'Sports', icon: '⚽', count: 0 },
    { name: 'Home & Garden', icon: '🏡', count: 0 },
    { name: 'Music', icon: '🎵', count: 0 }
  ];

  constructor(
    private productService: ProductService,
    public auth: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    // Pehle sessionStorage se instant load karo
    const cached = sessionStorage.getItem('featuredProducts');
    if (cached) {
      try {
        this.featuredProducts = JSON.parse(cached);
        this.loading = false;
        this.cdr.detectChanges(); // ✅ INSTANTLY PAINT CACHED DATA TO DOM
      } catch (e) {}
    }
    this.loadFeatured();
  }

  loadFeatured() {
    this.productService.getFeatured().subscribe({
      next: (res) => {
        this.featuredProducts = res.products || [];
        sessionStorage.setItem('featuredProducts', JSON.stringify(this.featuredProducts));
        this.loading = false;
        this.cdr.detectChanges(); // ✅ FORCE RE-RENDER AFTER API RESPONSE
      },
      error: () => {
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  getImageUrl(product: Product): string {
    if (product.images && product.images.length > 0) {
      const img = product.images[0];
      if (img.startsWith('data:')) return img;
      return 'http://localhost:5000' + img;
    }
    return '';
  }

  navigateToProduct(product: Product) {
    this.router.navigate(['/product', product._id], { state: { productId: product._id, product } });
  }
}
