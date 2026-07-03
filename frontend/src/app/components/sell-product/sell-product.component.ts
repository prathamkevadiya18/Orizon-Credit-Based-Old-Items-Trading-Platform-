import { Component, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { Product, ProductService } from '../../services/product.service';

@Component({
  selector: 'app-sell-product',
  imports: [FormsModule],
  templateUrl: './sell-product.component.html',
  styleUrl: './sell-product.component.css'
})
export class SellProductComponent {
  title = '';
  description = '';
  category = '';
  condition = '';
  creditPrice: number = 0;
  location = '';
  imagePreviews: string[] = [];
  loading = false;
  error = '';
  success = '';
  isSubmitted = false;
  private optimisticProductId: string | null = null;

  categories = ['Electronics', 'Furniture', 'Clothing', 'Books', 'Vehicles', 'Sports', 'Home & Garden', 'Toys', 'Music', 'Other'];
  conditions = ['Like New', 'Good', 'Fair', 'Used'];

  constructor(
    private productService: ProductService,
    private router: Router,
    private cdr: ChangeDetectorRef,
    private auth: AuthService
  ) { }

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

    const productData = {
      title: this.title,
      description: this.description,
      category: this.category,
      condition: this.condition,
      creditPrice: this.creditPrice,
      location: this.location,
      images: this.imagePreviews
    };

    const optimisticProduct = this.buildOptimisticProduct(productData);
    this.optimisticProductId = optimisticProduct._id;
    this.productService.addOptimisticMyProduct(optimisticProduct);

    
    this.isSubmitted = true;
    this.success = 'Product listed successfully!';
    window.scrollTo({ top: 0, behavior: 'smooth' });

    this.productService.createProduct(productData).subscribe({
      next: (res) => {
        this.loading = false;
        if (res.success || res.product) {
          const message = res.message || 'Product listed successfully!';
          this.success = message;
          if (res.product && this.optimisticProductId) {
            this.productService.replaceMyProduct(this.optimisticProductId, res.product);
            this.optimisticProductId = null;
          }
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          this.rollbackOptimisticListing();
          this.error = res.message || 'Something went wrong.';
        }
      },
      error: (err) => {
        this.loading = false;
        this.rollbackOptimisticListing();
        this.error = err.error?.message || err.error?.errors?.[0]?.msg || 'Failed to list product. Please try again.';
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }

  goToMyListings() {
    this.router.navigate(['/profile']);
  }

  resetForm() {
    this.title = '';
    this.description = '';
    this.category = '';
    this.condition = '';
    this.creditPrice = 0;
    this.location = '';
    this.imagePreviews = [];
    this.loading = false;
    this.isSubmitted = false;
    this.success = '';
    this.error = '';
    this.optimisticProductId = null;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private rollbackOptimisticListing() {
    if (this.optimisticProductId) {
      this.productService.removeMyProduct(this.optimisticProductId);
      this.optimisticProductId = null;
    }

    // this.loading = false;
    this.isSubmitted = false;
    this.success = '';
  }

  private buildOptimisticProduct(productData: {
    title: string;
    description: string;
    category: string;
    condition: string;
    creditPrice: number;
    location: string;
    images: string[];
  }): Product {
    const user = this.auth.currentUser;
    const now = new Date().toISOString();

    return {
      _id: `temp-${Date.now()}`,
      title: productData.title,
      description: productData.description,
      category: productData.category,
      condition: productData.condition,
      creditPrice: productData.creditPrice,
      images: [...productData.images],
      seller: user ? {
        _id: user.id || user._id,
        name: user.name,
        city: user.city,
        totalTrades: user.totalTrades,
        rating: user.rating,
        avatar: user.avatar
      } : null,
      location: productData.location || user?.city || '',
      status: 'available',
      views: 0,
      isFeatured: false,
      createdAt: now,
      updatedAt: now
    };
  }
}