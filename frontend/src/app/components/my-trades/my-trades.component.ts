import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TradeService } from '../../services/trade.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-my-trades',
  imports: [RouterLink],
  templateUrl: './my-trades.component.html',
  styleUrl: './my-trades.component.css'
})
export class MyTradesComponent implements OnInit, OnDestroy {
  trades: any[] = [];
  loading = true;
  activeTab = 'all';
  message = '';
  messageType = '';
  private pollingInterval: any = null;
  private isModifyingTrade = false;
  expandedTrades = new Set<string>();

  constructor(
    private tradeService: TradeService,
    private route: ActivatedRoute,
    public auth: AuthService
  ) {}

  ngOnInit() {
    this.auth.refreshUser();
    const requestedType = this.route.snapshot.queryParamMap.get('type');
    if (requestedType === 'buying' || requestedType === 'selling' || requestedType === 'all') {
      this.activeTab = requestedType;
    }
    this.loadTrades();
    this.pollingInterval = setInterval(() => {
      this.loadTrades();
    }, 30000);
  }

  ngOnDestroy() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
    }
  }

  loadTrades() {
    this.loading = true;
    this.tradeService.getMyTrades(this.activeTab).subscribe({
      next: (res) => {
        if (this.isModifyingTrade) return;
        this.trades = res.trades || [];
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      }
    });
  }

  switchTab(tab: string) {
    this.activeTab = tab;
    this.loadTrades();
  }

  acceptTrade(tradeId: string) {
    this.isModifyingTrade = true;
    const trade = this.trades.find(t => t._id === tradeId);
    if (trade) trade.status = 'completed';

    this.tradeService.acceptTrade(tradeId).subscribe({
      next: (res) => {
        this.message = res.message;
        this.messageType = 'success';
        const currentTrade = this.trades.find(t => t._id === tradeId);
        if (currentTrade) currentTrade.status = 'completed';
        
        // Mark other pending trades for this product as rejected
        this.trades.forEach(t => {
          if (t._id !== tradeId && t.product?._id === (currentTrade?.product?._id || trade?.product?._id) && t.status === 'pending') {
            t.status = 'rejected';
          }
        });
        
        this.auth.refreshUser();
        this.isModifyingTrade = false;
        this.loadTrades();
      },
      error: (err) => {
        const currentTrade = this.trades.find(t => t._id === tradeId);
        if (currentTrade) currentTrade.status = 'pending';
        this.message = err.error?.message || 'Failed to accept trade.';
        this.messageType = 'danger';
        this.isModifyingTrade = false;
      }
    });
  }

  rejectTrade(tradeId: string) {
    this.isModifyingTrade = true;
    const trade = this.trades.find(t => t._id === tradeId);
    if (trade) trade.status = 'rejected';
    this.message = 'Rejecting trade...';
    this.messageType = 'success';

    this.tradeService.rejectTrade(tradeId).subscribe({
      next: (res) => {
        this.message = res.message;
        this.messageType = 'success';
        const currentTrade = this.trades.find(t => t._id === tradeId);
        if (currentTrade) currentTrade.status = 'rejected';
        this.isModifyingTrade = false;
        this.loadTrades();
      },
      error: (err) => {
        const currentTrade = this.trades.find(t => t._id === tradeId);
        if (currentTrade) currentTrade.status = 'pending';
        this.message = err.error?.message || 'Failed to reject trade.';
        this.messageType = 'danger';
        this.isModifyingTrade = false;
      }
    });
  }

  cancelTrade(tradeId: string) {
    this.isModifyingTrade = true;
    const trade = this.trades.find(t => t._id === tradeId);
    if (trade) trade.status = 'cancelled';
    this.message = 'Cancelling trade...';
    this.messageType = 'success';

    this.tradeService.cancelTrade(tradeId).subscribe({
      next: (res) => {
        this.message = res.message || 'Trade request cancelled.';
        this.messageType = 'success';
        const currentTrade = this.trades.find(t => t._id === tradeId);
        if (currentTrade) currentTrade.status = 'cancelled';
        this.isModifyingTrade = false;
        this.loadTrades();
      },
      error: (err) => {
        const currentTrade = this.trades.find(t => t._id === tradeId);
        if (currentTrade) currentTrade.status = 'pending';
        this.message = err.error?.message || 'Failed to cancel trade.';
        this.messageType = 'danger';
        this.isModifyingTrade = false;
      }
    });
  }

  isBuyer(trade: any): boolean {
    const userId = this.auth.currentUser?.id;
    const buyerId = trade.buyer?._id || trade.buyer?.id;
    return buyerId === userId;
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'pending': return 'badge-warning';
      case 'completed': return 'badge-success';
      case 'rejected':
      case 'cancelled': return 'badge-danger';
      default: return 'badge-info';
    }
  }

  getImageUrl(trade: any): string {
    if (trade.product?.images && trade.product.images.length > 0) {
      const img = trade.product.images[0];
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
