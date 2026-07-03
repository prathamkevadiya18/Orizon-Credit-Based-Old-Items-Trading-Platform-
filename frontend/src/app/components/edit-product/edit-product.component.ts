import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ProductService, Product } from '../../services/product.service';

@Component({
  selector: 'app-edit-product',
  imports: [FormsModule],
  templateUrl: './edit-product.component.html',
  styleUrl: './edit-product.component.css'
})
export class EditProductComponent implements OnInit {
  productId = '';
  title = '';
  description = '';
  category = '';
  condition = '';
  creditPrice: number = 0;
  location = '';
  imagePreviews: string[] = [];
  loading = false;
  pageLoading = true;
  error = '';
  success = '';
  isSubmitted = false;

  categories = ['Electronics', 'Furniture', 'Clothing', 'Books', 'Vehicles', 'Sports', 'Home & Garden', 'Toys', 'Music', 'Other'];
  conditions = ['Like New', 'Good', 'Fair', 'Used'];

  constructor(private productService: ProductService, private router: Router, private cdr: ChangeDetectorRef) { }

  ngOnInit() {
    const state = history.state;
    const id = state?.productId;
    if (!id) {
      this.router.navigate(['/profile']);
      return;
    }
    this.productId = id;

    // Use product data from state if available (instant load)
    if (state?.product) {
      this.fillForm(state.product);
      this.pageLoading = false;
    } else {
      // Fallback: try cache first, then API
      const cached = this.productService.getCachedProduct(id);
      if (cached) {
        this.fillForm(cached);
        this.pageLoading = false;
      } else {
        this.loadProduct(id);
      }
    }
  }

  private fillForm(p: Product) {
    this.title = p.title;
    this.description = p.description;
    this.category = p.category;
    this.condition = p.condition;
    this.creditPrice = p.creditPrice;
    this.location = p.location || '';
    this.imagePreviews = p.images ? [...p.images] : [];
  }

  loadProduct(id: string) {
    this.productService.getProduct(id).subscribe({
      next: (res) => {
        if (!res?.product) {
          this.router.navigate(['/profile']);
          return;
        }
        this.fillForm(res.product);
        this.pageLoading = false;
      },
      error: () => {
        this.router.navigate(['/profile']);
      }
    });
  }

  async onFileSelect(event: any) {
    const files: File[] = Array.from(event.target.files);
    const remaining = 4 - this.imagePreviews.length;
    if (remaining <= 0) return;

    for (const file of files.slice(0, remaining)) {
      const base64 = await this.compressImage(file);
      this.imagePreviews = [...this.imagePreviews, base64];
      this.cdr.detectChanges();
    }
  }

  private compressImage(file: File): Promise<string> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxSize = 800;
          let width = img.width;
          let height = img.height;
          if (width > maxSize || height > maxSize) {
            if (width > height) {
              height = Math.round((height * maxSize) / width);
              width = maxSize;
            } else {
              width = Math.round((width * maxSize) / height);
              height = maxSize;
            }
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d')!;
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.7));
        };
        img.src = e.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  removeImage(index: number) {
    this.imagePreviews.splice(index, 1);
  }

  goBack() {
    // ✅ forceRefresh state pass karo so profile reloads fresh data
    this.router.navigate(['/profile'], { state: { activeTab: 'dashboard', forceRefresh: true } });
  }

  goToMyListings() {
    // ✅ forceRefresh state pass karo so profile reloads fresh data
    this.router.navigate(['/profile'], { state: { activeTab: 'dashboard', forceRefresh: true } });
  }

  onSubmit() {
    this.error = '';
    this.success = '';

    if (!this.title || !this.description || !this.category || !this.condition || !this.creditPrice) {
      this.error = 'Please fill in all required fields.';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (this.title.length < 3) {
      this.error = 'Title must be at least 3 characters long.';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (this.description.length < 10) {
      this.error = 'Description must be at least 10 characters long.';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (this.creditPrice < 1) {
      this.error = 'Credit price must be at least 1.';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // ✅ FIX: loading show karo, success sirf API ke baad dikhaao
    this.loading = true;
    this.cdr.detectChanges(); // Show spinner immediately

    const productData = {
      title: this.title,
      description: this.description,
      category: this.category,
      condition: this.condition,
      creditPrice: this.creditPrice,
      location: this.location,
      images: this.imagePreviews
    };

    this.productService.updateProduct(this.productId, productData).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success || res.product) {
          this.isSubmitted = true;
          this.success = 'Product updated successfully!';
          sessionStorage.removeItem('Orizon_my_products_cache');
          sessionStorage.removeItem('featuredProducts');
          window.scrollTo({ top: 0, behavior: 'smooth' });
          this.cdr.detectChanges(); // ✅ Force DOM update after success
        } else {
          this.isSubmitted = false;
          this.error = res.message || 'Something went wrong.';
          this.cdr.detectChanges();
        }
      },
      error: (err) => {
        this.loading = false;
        this.isSubmitted = false;
        this.error = err.error?.message || 'Failed to update product. Please try again.';
        window.scrollTo({ top: 0, behavior: 'smooth' });
        this.cdr.detectChanges(); // ✅ Force DOM update on error
      }
    });
  }
}
