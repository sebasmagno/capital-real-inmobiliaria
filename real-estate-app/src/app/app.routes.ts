import { Routes } from '@angular/router';
import { Home } from './features/public/home/home';
import { authGuard } from './core/guards/auth.guard';
import { SEO_LANDINGS } from './core/config/seo-landings';

const seoLandingRoutes: Routes = SEO_LANDINGS.map(landing => ({
  path: landing.slug,
  loadComponent: () => import('./features/public/properties/properties').then(m => m.Properties),
  data: { seoLandingSlug: landing.slug }
}));

export const routes: Routes = [
  { path: '', component: Home, pathMatch: 'full' },
  {
    path: 'propiedades',
    loadComponent: () => import('./features/public/properties/properties').then(m => m.Properties)
  },
  {
    path: 'propiedades/:id',
    loadComponent: () => import('./features/public/property-detail/property-detail').then(m => m.PropertyDetail)
  },
  ...seoLandingRoutes,
  {
    path: 'agentes',
    loadComponent: () => import('./features/public/agents/agents').then(m => m.Agents)
  },
  {
    path: 'contacto',
    loadComponent: () => import('./features/public/contact/contact').then(m => m.Contact)
  },
  
  // Admin Routes (Lazy loaded para no penalizar el bundle inicial ni Core Web Vitals de visitantes)
  {
    path: 'login',
    loadComponent: () => import('./features/admin/login/login').then(m => m.Login)
  },
  { 
    path: 'admin', 
    loadComponent: () => import('./features/admin/layout/layout').then(m => m.Layout),
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        loadComponent: () => import('./features/admin/dashboard/dashboard').then(m => m.Dashboard)
      },
      {
        path: 'leads',
        loadComponent: () => import('./features/admin/admin-leads/admin-leads').then(m => m.AdminLeads)
      },
      {
        path: 'properties',
        loadComponent: () => import('./features/admin/admin-properties-list/admin-properties-list').then(m => m.AdminPropertiesList)
      },
      {
        path: 'properties/new',
        loadComponent: () => import('./features/admin/admin-property-form/admin-property-form').then(m => m.AdminPropertyForm)
      },
      {
        path: 'properties/edit/:id',
        loadComponent: () => import('./features/admin/admin-property-form/admin-property-form').then(m => m.AdminPropertyForm)
      },
      {
        path: 'agents',
        loadComponent: () => import('./features/admin/admin-agents-list/admin-agents-list').then(m => m.AdminAgentsList)
      },
      {
        path: 'agents/new',
        loadComponent: () => import('./features/admin/admin-agent-form/admin-agent-form').then(m => m.AdminAgentForm)
      },
      {
        path: 'agents/edit/:id',
        loadComponent: () => import('./features/admin/admin-agent-form/admin-agent-form').then(m => m.AdminAgentForm)
      },
      {
        path: 'settings',
        loadComponent: () => import('./features/admin/admin-settings/admin-settings').then(m => m.AdminSettings)
      }
    ]
  },
  
  { path: '**', redirectTo: '' }
];
