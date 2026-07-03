import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ProductService, Product } from '../../services/product.service';
import { TradeService } from '../../services/trade.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-product-detail',
  imports: [RouterLink, FormsModule],
  templateUrl: './product-detail.component.html',
  styleUrl: './product-detail.component.css'
})
export class ProductDetailComponent implements OnInit {
  product: Product | null = null;
  loading = true;
  private redirectTimer: any = null;
  tradeMessage = '';
  tradeLoading = false;
  successMsg = '';
  innerSuccessMsg = '';
  errorMsg = '';
  hasExistingTrade = false;
  existingTradeStatus = '';
  selectedImage = 0;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private productService: ProductService,
    private tradeService: TradeService,
    public auth: AuthService
  ) { }

  ngOnInit() {
    this.checkState();
  }

  ngOnDestroy() {
    if (this.redirectTimer) {
      clearTimeout(this.redirectTimer);
    }
  }

  private checkState() {
    const state = history.state;
    // Support both route param and query param for backward compatibility
    const productId = this.route.snapshot.paramMap.get('id') || state?.productId || this.route.snapshot.queryParams['id'];
    const stateProduct = state?.product as Product | undefined;

    if (state?.successMessage) {
      this.successMsg = state.successMessage;
    }

    // Only use stateProduct if seller is populated (has name property)
    const isSellerPopulated = stateProduct?.seller && typeof stateProduct.seller === 'object' && stateProduct.seller.name;
    
    if (stateProduct && stateProduct._id === productId && isSellerPopulated) {
      this.product = stateProduct;
      this.selectedImage = 0;
      this.loading = false;
      this.checkExistingTrade();

      if (productId) {
        this.loadProduct(productId, false);
      }
      return;
    }

    if (productId) {
      this.loadProduct(productId, true);
    } else {
      // Fallback: If no ID in state or URL, redirect back
      this.loading = false;
      this.router.navigate(['/products']);
    }
  }

  loadProduct(id: string, showLoader = true) {
    if (showLoader) {
      this.loading = true;
    }
    this.hasExistingTrade = false;
    this.existingTradeStatus = '';
    this.innerSuccessMsg = '';

    this.productService.getProduct(id).subscribe({
      next: (res) => {
        if (!res?.product) {
          this.loading = false;
          this.router.navigate(['/products']);
          return;
        }

        this.product = res.product;
        this.checkExistingTrade();
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.router.navigate(['/products']);
      }
    });
  }

  getImageUrl(path: string): string {
    if (path.startsWith('data:')) return path;
    return 'http://localhost:5000' + path;
  }

  selectImage(index: number) {
    this.selectedImage = index;
  }

  isProfileComplete(): boolean {
    const user = this.auth.currentUser;
    return !!(user && user.phone && user.city && user.state && user.pincode && user.address);
  }

  goToEditProfile() {
    this.router.navigate(['/profile'], { state: { openEdit: true } });
  }

  initiateTrade() {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }

    // Check if buyer profile is complete
    const user = this.auth.currentUser;
    if (user && (!user.phone || !user.city || !user.state || !user.pincode || !user.address)) {
      this.errorMsg = 'Please complete your profile details (phone, city, state, pincode, address) before buying.';
      setTimeout(() => {
        this.router.navigate(['/profile'], { state: { openEdit: true } });
      }, 1500);
      return;
    }

    if (!this.product) return;

    if (user && user.credits < this.product.creditPrice) {
      this.errorMsg = `You do not have enough credits to buy this item. You have ${user.credits} credits but need ${this.product.creditPrice} credits.`;
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (this.tradeLoading || this.hasExistingTrade) return;

    this.tradeLoading = true;
    this.errorMsg = '';

    // Optimistic UI: show success state instantly, then rollback only if API fails.
    this.hasExistingTrade = true;
    this.existingTradeStatus = 'pending';
    this.innerSuccessMsg = '';
    this.successMsg = 'Trade request sent successfully.';
    window.scrollTo({ top: 0, behavior: 'smooth' });

    this.tradeService.initiateTrade(this.product._id, this.tradeMessage).subscribe({
      next: (res) => {
        this.tradeLoading = false;
        this.innerSuccessMsg = res.message || this.innerSuccessMsg;
        this.tradeMessage = '';
      },
      error: (err) => {
        this.tradeLoading = false;
        this.hasExistingTrade = false;
        this.existingTradeStatus = '';
        this.innerSuccessMsg = '';
        this.successMsg = '';
        this.errorMsg = err.error?.message || 'Failed to send trade request.';
      }
    });
  }

  private checkExistingTrade() {
    if (!this.auth.isLoggedIn() || !this.product || this.isOwnProduct()) {
      return;
    }

    this.tradeService.getTradeStatusForProduct(this.product._id).subscribe({
      next: (res) => {
        if (res?.hasTrade) {
          this.hasExistingTrade = true;
          this.existingTradeStatus = res.status || 'pending';
          this.innerSuccessMsg =
            this.existingTradeStatus === 'completed'
              ? 'You already bought this item. View it in Your Trades.'
              : '';
        }
      },
      error: () => {
        // Keep buy flow available if trade lookup fails.
      }
    });
  }

  isOwnProduct(): boolean {
    const user = this.auth.currentUser;
    if (!user || !this.product) return false;
    const userId = user.id || user._id;
    const sellerId = this.product.seller?._id || this.product.seller;
    return userId === sellerId;
  }

  isBuyer(): boolean {
    const user = this.auth.currentUser;
    if (!user || !this.product || !this.product.buyer) return false;
    const userId = user.id || user._id;
    const buyerId = this.product.buyer?._id || this.product.buyer;
    return userId === buyerId;
  }

  editProduct() {
    if (this.product) {
      this.router.navigate(['/edit-product'], { state: { productId: this.product._id, product: this.product } });
    }
  }

  getTimeAgo(date: string): string {
    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    return new Date(date).toLocaleDateString();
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
