import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { ProductService, Product } from '../../services/product.service';
import { TradeService } from '../../services/trade.service';

@Component({
  selector: 'app-profile',
  imports: [RouterLink, FormsModule],
  templateUrl: './profile.component.html',
  styleUrl: './profile.component.css'
})
export class ProfileComponent implements OnInit, OnDestroy {
  name = '';
  phone = '';
  city = '';
  state = '';
  pincode = '';
  address = '';
  myProducts: Product[] = [];
  filteredProducts: Product[] = [];
  myTrades: any[] = [];
  filteredTrades: any[] = [];
  loading = false;
  listingFilter = 'all';
  message = '';
  messageType = '';
  expandedTrades = new Set<string>();
  activeTab = 'dashboard';
  tradeFilter = 'all';
  statsLoading = true;
  dataLoaded = false;
  productsLoaded = false;
  tradesLoaded = false;
  productsSyncing = false;
  private myProductsAttempts = 0;
  private readonly maxMyProductsAttempts = 3;
  private tradePollingInterval: any = null;
  private isModifyingTrade = false;
  profileStats = {
    totalListings: 0,
    activeListings: 0,
    soldListings: 0,
    totalTrades: 0,
    pendingTrades: 0,
    completedTrades: 0
  };

  constructor(
    public auth: AuthService,
    private productService: ProductService,
    private tradeService: TradeService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit() {
    this.activeTab = 'dashboard';
    this.auth.refreshUser();

    // Check for messages or tab state from sessionStorage (most reliable for refresh)
    const storedMsg = sessionStorage.getItem('Orizon_profile_msg');
    const storedTab = sessionStorage.getItem('Orizon_profile_tab');

    if (storedMsg) {
      this.message = storedMsg;
      this.messageType = 'success';
      sessionStorage.removeItem('Orizon_profile_msg');
      // Auto-clear message after 1 second
      setTimeout(() => { if (this.message === storedMsg) this.message = ''; }, 1000);
    }

    if (storedTab) {
      this.activeTab = storedTab;
      sessionStorage.removeItem('Orizon_profile_tab');
    }

    // Check for messages or tab state from navigation (fallback)
    const state = history.state;
    let needsForcedRefresh = false; // ✅ Capture BEFORE replaceState clears it

    // Parse URL query parameter tab selection (pure JS, safe & robust)
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const tabParam = urlParams.get('tab');
      if (tabParam && ['dashboard', 'trades', 'edit'].includes(tabParam)) {
        this.activeTab = tabParam;
      }
    } catch (e) {}

    if (state?.successMessage || state?.activeTab || state?.forceRefresh || state?.openEdit) {
      if (state.successMessage && !this.message) {
        this.message = state.successMessage;
        this.messageType = 'success';
        setTimeout(() => { if (this.message === state.successMessage) this.message = ''; }, 1000);
      }
      if (state.activeTab) {
        this.activeTab = state.activeTab;
      }
      if (state.openEdit) {
        this.activeTab = 'edit';
      }
      // ✅ forceRefresh: cache clear karo aur fresh data load karo
      if (state.forceRefresh) {
        needsForcedRefresh = true; // Save karo pehle!
        sessionStorage.removeItem('Orizon_my_products_cache');
        this.myProductsAttempts = 0;
        this.productsLoaded = false;
        this.dataLoaded = false;
      }
      // CRITICAL: Clear navigation state
      history.replaceState({}, '', '');
    }

    const cachedMyProducts = this.productService.getCachedMyProducts();
    if (!needsForcedRefresh && cachedMyProducts && cachedMyProducts.length > 0) {
      this.myProducts = cachedMyProducts;
      this.filteredProducts = cachedMyProducts;
      this.productsLoaded = true;
      this.dataLoaded = true;
      this.updateStatsFromData();
    }

    // Load cached trades for instant display
    const cachedTrades = sessionStorage.getItem('Orizon_my_trades_cache');
    if (cachedTrades) {
      try {
        this.myTrades = JSON.parse(cachedTrades);
        this.tradesLoaded = true;
        this.applyTradeFilter();
      } catch { }
    }

    const user = this.auth.currentUser;
    if (user) {
      this.name = user.name;
      this.phone = user.phone || '';
      this.city = user.city || '';
      this.state = user.state || '';
      this.pincode = user.pincode || '';
      this.address = user.address || '';
    }
    // ✅ needsForcedRefresh sahi captured tha - ab pass karo
    this.loadMyProducts(needsForcedRefresh);
    this.loadMyTrades();
    this.loadProfileStats();
    this.startTradePolling();
  }

  ngOnDestroy() {
    this.stopTradePolling();
  }

  private startTradePolling() {
    this.tradePollingInterval = setInterval(() => {
      this.loadMyTrades();
    }, 30000);
  }

  private stopTradePolling() {
    if (this.tradePollingInterval) {
      clearInterval(this.tradePollingInterval);
      this.tradePollingInterval = null;
    }
  }

  loadProfileStats() {
    this.statsLoading = true;
    this.auth.getStats().subscribe({
      next: (res) => {
        if (res && res.stats) {
          this.profileStats = res.stats;
          this.productsLoaded = true;
          this.dataLoaded = true;
        }
        this.statsLoading = false;
      },
      error: (err) => {
        console.error('Stats load error:', err);
        this.statsLoading = false;
      }
    });
  }

  loadMyProducts(forceRefresh = false) {
    if (!forceRefresh) {
      const cached = sessionStorage.getItem('Orizon_my_products_cache');
      if (cached) {
         try {
           this.myProducts = JSON.parse(cached);
           this.productsLoaded = true;
           this.productsSyncing = false; // Background sync shouldn't show huge spinner if we have cache
           this.applyListingFilter();
           this.updateStatsFromData();
           this.dataLoaded = true;
           this.cdr.detectChanges();
         } catch {}
      } else {
         this.productsSyncing = true;
         this.cdr.detectChanges();
      }
    } else {
       this.productsSyncing = true;
       this.cdr.detectChanges();
    }

    // Always fetch fresh data silently
    this.productService.getMyProducts(true).subscribe({
      next: (res) => {
        this.myProducts = res.products || [];
        this.productsLoaded = true;
        this.productsSyncing = false;
        this.applyListingFilter();
        this.updateStatsFromData();
        this.dataLoaded = true;
        sessionStorage.setItem('Orizon_my_products_cache', JSON.stringify(this.myProducts));
        this.cdr.detectChanges();
      },
      error: () => {
        this.productsLoaded = true;
        this.productsSyncing = false;
        this.dataLoaded = true;
        this.cdr.detectChanges();
      }
    });
  }

  loadMyTrades() {
    // 1. Instant Cache Load
    const cached = sessionStorage.getItem('Orizon_my_trades_cache');
    if (cached) {
      try {
        this.myTrades = JSON.parse(cached);
        this.tradesLoaded = true;
        this.applyTradeFilter();
        this.updateStatsFromData();
        this.dataLoaded = true;
        this.cdr.detectChanges();
      } catch {}
    }

    // 2. Silently fetch from API
    this.tradeService.getMyTrades('all').subscribe({
      next: (res) => {
        if (this.isModifyingTrade) return;
        this.myTrades = res.trades || [];
        this.tradesLoaded = true;
        this.applyTradeFilter();
        this.updateStatsFromData();
        this.dataLoaded = true;
        try {
          sessionStorage.setItem('Orizon_my_trades_cache', JSON.stringify(this.myTrades));
        } catch { }
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Trades load error:', err);
        this.tradesLoaded = true;
        this.dataLoaded = true;
        this.cdr.detectChanges();
      }
    });
  }

  filterTrades(filter: string) {
    this.tradeFilter = filter;
    this.applyTradeFilter();
  }

  switchToTrades() {
    this.activeTab = 'trades';
    this.applyTradeFilter();
    // Always refresh in background
    this.loadMyTrades();
  }

  private applyTradeFilter() {
    const userId = this.auth.currentUser?.id;
    if (this.tradeFilter === 'all') {
      this.filteredTrades = [...this.myTrades];
    } else if (this.tradeFilter === 'buying') {
      this.filteredTrades = this.myTrades.filter(t => {
        const buyerId = t.buyer?._id || t.buyer;
        return buyerId === userId;
      });
    } else {
      this.filteredTrades = this.myTrades.filter(t => {
        const buyerId = t.buyer?._id || t.buyer;
        return buyerId !== userId;
      });
    }
  }

  filterListings(filter: string) {
    this.listingFilter = filter;
    this.applyListingFilter();
  }

  private applyListingFilter() {
    if (this.listingFilter === 'all') {
      this.filteredProducts = this.myProducts;
    } else {
      this.filteredProducts = this.myProducts.filter(p => p.status === this.listingFilter);
    }
  }

  acceptTrade(tradeId: string) {
    this.isModifyingTrade = true;
    const trade = this.myTrades.find(t => t._id === tradeId);
    if (trade) trade.status = 'completed';
    this.applyTradeFilter();

    this.tradeService.acceptTrade(tradeId).subscribe({
      next: (res) => {
        this.message = res.message;
        this.messageType = 'success';

        const currentTrade = this.myTrades.find(t => t._id === tradeId);
        if (currentTrade) currentTrade.status = 'completed';

        // Mark all other pending trades for this product as rejected locally
        this.myTrades.forEach(t => {
          if (t._id !== tradeId && t.product?._id === (currentTrade?.product?._id || trade?.product?._id) && t.status === 'pending') {
            t.status = 'rejected';
          }
        });

        // Also mark the product itself as sold
        const product = this.myProducts.find(p => p._id === (currentTrade?.product?._id || trade?.product?._id));
        if (product) {
          product.status = 'sold';
          this.applyListingFilter();
          try {
            sessionStorage.setItem('Orizon_my_products_cache', JSON.stringify(this.myProducts));
          } catch { }
        }

        this.applyTradeFilter();
        this.updateStatsFromData();
        try {
          sessionStorage.setItem('Orizon_my_trades_cache', JSON.stringify(this.myTrades));
        } catch { }

        this.auth.refreshUser();
        this.isModifyingTrade = false;
        // Fetch fresh trades after a successful modification
        this.loadMyTrades();
      },
      error: (err) => {
        const currentTrade = this.myTrades.find(t => t._id === tradeId);
        if (currentTrade) currentTrade.status = 'pending';
        this.applyTradeFilter();
        this.message = err.error?.message || 'Failed to accept trade.';
        this.messageType = 'danger';
        this.isModifyingTrade = false;
      }
    });
  }

  rejectTrade(tradeId: string) {
    this.isModifyingTrade = true;
    const trade = this.myTrades.find(t => t._id === tradeId);
    if (trade) trade.status = 'rejected';
    this.applyTradeFilter();
    this.message = 'Rejecting trade...';
    this.messageType = 'success';

    this.tradeService.rejectTrade(tradeId).subscribe({
      next: (res) => {
        this.message = res.message;
        this.messageType = 'success';
        const currentTrade = this.myTrades.find(t => t._id === tradeId);
        if (currentTrade) currentTrade.status = 'rejected';
        this.applyTradeFilter();
        this.updateStatsFromData();
        try {
          sessionStorage.setItem('Orizon_my_trades_cache', JSON.stringify(this.myTrades));
        } catch { }
        this.isModifyingTrade = false;
        this.loadMyTrades();
      },
      error: (err) => {
        const currentTrade = this.myTrades.find(t => t._id === tradeId);
        if (currentTrade) currentTrade.status = 'pending';
        this.applyTradeFilter();
        this.message = err.error?.message || 'Failed to reject trade.';
        this.messageType = 'danger';
        this.isModifyingTrade = false;
      }
    });
  }

  cancelTrade(tradeId: string) {
    this.isModifyingTrade = true;
    const trade = this.myTrades.find(t => t._id === tradeId);
    if (trade) trade.status = 'cancelled';
    this.applyTradeFilter();
    this.message = 'Cancelling trade...';
    this.messageType = 'success';

    this.tradeService.cancelTrade(tradeId).subscribe({
      next: (res) => {
        this.message = res.message || 'Trade request cancelled.';
        this.messageType = 'success';
        const currentTrade = this.myTrades.find(t => t._id === tradeId);
        if (currentTrade) currentTrade.status = 'cancelled';
        this.applyTradeFilter();
        this.updateStatsFromData();
        try {
          sessionStorage.setItem('Orizon_my_trades_cache', JSON.stringify(this.myTrades));
        } catch { }
        this.isModifyingTrade = false;
        this.loadMyTrades();
      },
      error: (err) => {
        const currentTrade = this.myTrades.find(t => t._id === tradeId);
        if (currentTrade) currentTrade.status = 'pending';
        this.applyTradeFilter();
        this.message = err.error?.message || 'Failed to cancel trade.';
        this.messageType = 'danger';
        this.isModifyingTrade = false;
      }
    });
  }

  getTradeImageUrl(trade: any): string {
    if (trade.product?.images && trade.product.images.length > 0) {
      const img = trade.product.images[0];
      if (img.startsWith('data:')) return img;
      return 'http://localhost:5000' + img;
    }
    return '';
  }

  getTradeStatusClass(status: string): string {
    switch (status) {
      case 'pending': return 'badge-warning';
      case 'completed': return 'badge-success';
      case 'rejected':
      case 'cancelled': return 'badge-danger';
      default: return 'badge-info';
    }
  }

  private updateStatsFromData() {
    // Only use local data if stats API hasn't loaded yet
    if (this.statsLoading) {
      this.profileStats.totalListings = this.myProducts.length;
      this.profileStats.activeListings = this.myProducts.filter(p => p.status === 'available').length;
      this.profileStats.soldListings = this.myProducts.filter(p => p.status === 'sold').length;
      this.profileStats.totalTrades = this.myTrades.length;
      this.profileStats.pendingTrades = this.myTrades.filter(t => t.status === 'pending').length;
      this.profileStats.completedTrades = this.myTrades.filter(t => t.status === 'completed').length;
    }
  }

  get activeListing() {
    return this.profileStats.activeListings;
  }

  get soldItems() {
    return this.profileStats.soldListings;
  }

  get pendingTrades() {
    return this.profileStats.pendingTrades;
  }

  get completedTrades() {
    return this.profileStats.completedTrades;
  }

  updateProfile() {
    this.loading = true;
    this.message = '';
    this.cdr.detectChanges(); // Show loading state immediately
    this.auth.updateProfile({
      name: this.name,
      phone: this.phone,
      city: this.city,
      state: this.state,
      pincode: this.pincode,
      address: this.address
    }).subscribe({
      next: (res) => {
        this.loading = false;
        this.message = res.message || 'Profile updated successfully!';
        this.messageType = 'success';
        this.cdr.detectChanges(); // ✅ Force DOM update
        // Auto-clear message
        setTimeout(() => { this.message = ''; this.cdr.detectChanges(); }, 3000);
      },
      error: (err) => {
        this.loading = false;
        this.message = err.error?.message || 'Failed to update profile.';
        this.messageType = 'danger';
        this.cdr.detectChanges(); // ✅ Force DOM update on error
      }
    });
  }

  deleteProduct(productId: string) {
    const previousProducts = [...this.myProducts];
    this.myProducts = this.myProducts.filter(p => p._id !== productId);
    this.applyListingFilter();
    this.updateStatsFromData();

    this.productService.deleteProduct(productId).subscribe({
      next: () => {
        this.message = 'Product deleted.';
        this.messageType = 'success';
      },
      error: () => {
        this.myProducts = previousProducts;
        this.applyListingFilter();
        this.updateStatsFromData();
        this.message = 'Failed to delete product.';
        this.messageType = 'danger';
      }
    });
  }

  openListing(product: Product) {
    this.router.navigate(['/product', product._id], { state: { productId: product._id, product } });
  }

  editProduct(productId: string) {
    const product = this.myProducts.find(p => p._id === productId);
    this.router.navigate(['/edit-product'], { state: { productId, product } });
  }

  logout() {
    this.auth.logout();
    this.router.navigate(['/login']);
  }

  getImageUrl(product: Product): string {
    if (product.images && product.images.length > 0) {
      const img = product.images[0];
      if (img.startsWith('data:')) return img;
      return 'http://localhost:5000' + img;
    }
    return '';
  }

  toggleContact(tradeId: string) {
    if (this.expandedTrades.has(tradeId)) {
      this.expandedTrades.delete(tradeId);
    } else {
      this.expandedTrades.add(tradeId);
    }
  }

  isContactExpanded(tradeId: string): boolean {
    return this.expandedTrades.has(tradeId);
  }
}
