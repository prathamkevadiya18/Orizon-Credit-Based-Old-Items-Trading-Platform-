import { Routes } from '@angular/router';
import { authGuard, adminGuard, guestGuard, nonAdminGuard } from './guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./components/home/home.component').then(m => m.HomeComponent)
  },
  {
    path: 'about',
    loadComponent: () => import('./components/about/about.component').then(m => m.AboutComponent)
  },
  {
    path: 'contact',
    loadComponent: () => import('./components/contact/contact.component').then(m => m.ContactComponent)
  },
  {
    path: 'login',
    loadComponent: () => import('./components/login/login.component').then(m => m.LoginComponent),
    canActivate: [guestGuard]
  },
  {
    path: 'register',
    loadComponent: () => import('./components/register/register.component').then(m => m.RegisterComponent),
    canActivate: [guestGuard]
  },
  {
    path: 'products',
    loadComponent: () => import('./components/products/products.component').then(m => m.ProductsComponent)
  },
  {
    path: 'product/:id',
    loadComponent: () => import('./components/product-detail/product-detail.component').then(m => m.ProductDetailComponent)
  },
  {
    path: 'sell',
    loadComponent: () => import('./components/sell-product/sell-product.component').then(m => m.SellProductComponent),
    canActivate: [nonAdminGuard]
  },
  {
    path: 'edit-product',
    loadComponent: () => import('./components/edit-product/edit-product.component').then(m => m.EditProductComponent),
    canActivate: [nonAdminGuard]
  },
  {
    path: 'profile',
    loadComponent: () => import('./components/profile/profile.component').then(m => m.ProfileComponent),
    canActivate: [authGuard]
  },
  {
    path: 'my-trades',
    loadComponent: () => import('./components/my-trades/my-trades.component').then(m => m.MyTradesComponent),
    canActivate: [authGuard]
  },
  {
    path: 'admin',
    loadComponent: () => import('./components/admin/layout/admin-layout.component').then(m => m.AdminLayoutComponent),
    canActivate: [adminGuard],
    children: [
      {
        path: '',
        loadComponent: () => import('./components/admin/dashboard/admin-dashboard.component').then(m => m.AdminDashboardComponent)
      },
      {
        path: 'users',
        loadComponent: () => import('./components/admin/users/admin-users.component').then(m => m.AdminUsersComponent)
      },
      {
        path: 'products',
        loadComponent: () => import('./components/admin/products/admin-products.component').then(m => m.AdminProductsComponent)
      },
      {
        path: 'trades',
        loadComponent: () => import('./components/admin/trades/admin-trades.component').then(m => m.AdminTradesComponent)
      },
      {
        path: 'contacts',
        loadComponent: () => import('./components/admin/contacts/admin-contacts.component').then(m => m.AdminContactsComponent)
      }
    ]
  },
  {
    path: '**',
    redirectTo: ''
  }
];
