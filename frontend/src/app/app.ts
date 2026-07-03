import { Component } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { NavbarComponent } from './components/navbar/navbar.component';
import { FooterComponent } from './components/footer/footer.component';
import { ProductService } from './services/product.service';
import { CommonModule } from '@angular/common';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, NavbarComponent, FooterComponent, CommonModule],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  title = 'Orizon';

  constructor(private productService: ProductService, private auth: AuthService, public router: Router) {
    this.productService.prefetchBrowseData();
    if (this.auth.isLoggedIn()) {
      this.auth.refreshUser();
      this.productService.getMyProducts().subscribe({
        error: () => { }
      });
    }
  }

  isAdminRoute(): boolean {
    return this.router.url.startsWith('/admin');
  }
}
