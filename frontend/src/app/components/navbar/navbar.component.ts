import { Component } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { AsyncPipe } from '@angular/common';
import { ProductService } from '../../services/product.service';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, AsyncPipe],
  templateUrl: './navbar.component.html',
  styleUrl: './navbar.component.css'
})
export class NavbarComponent {
  mobileOpen = false;
  private profileNavInProgress = false;

  constructor(public auth: AuthService, private router: Router, private productService: ProductService) {}

  ngOnInit() {
    this.auth.currentUser$.subscribe(user => {
      if (user) {
        this.productService.getMyProducts().subscribe({
          error: () => {}
        });
      }
    });
  }

  toggleMobile() {
    this.mobileOpen = !this.mobileOpen;
  }

  closeMobile() {
    this.mobileOpen = false;
  }

  goToProfile() {
    this.closeMobile();
    this.router.navigate(['/profile']);
  }

  logout() {
    this.auth.logout();
    this.closeMobile();
  }
}
