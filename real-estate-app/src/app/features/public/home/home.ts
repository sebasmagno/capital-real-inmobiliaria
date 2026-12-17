import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { PropertyService, Property } from '../../../core/services/property';
import { ConfigService } from '../../../core/services/config';
import { SeoService } from '../../../core/services/seo.service';
import { buildPropertySlug } from '../../../core/utils/property-slug';
import { SEO_LANDINGS } from '../../../core/config/seo-landings';
import { SkeletonProperty } from '../../../shared/components/skeleton-property/skeleton-property';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-home',
  imports: [CommonModule, RouterLink, FormsModule, SkeletonProperty],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home implements OnInit, OnDestroy {
  private router = inject(Router);
  private propertyService = inject(PropertyService);
  private configService = inject(ConfigService);
  private seoService = inject(SeoService);
  
  searchQuery = signal('');
  featuredProperties = signal<Property[]>([]);
  totalProperties = signal(0);
  hasFeaturedProperties = signal(false);
  isLoading = signal(true);
  apiUrl = environment.apiUrl;

  quickCategories = [
    { label: 'Todas', type: null },
    { label: 'Apartamentos', type: 'Apartamento' },
    { label: 'Casas', type: 'Casa' },
    { label: 'Apartaestudios', type: 'Apartaestudio' },
    { label: 'Locales', type: 'Local' },
    { label: 'Consultorios', type: 'Consultorio' },
    { label: 'Lotes Rurales', type: 'Lote Rural' },
    { label: 'Fincas', type: 'Finca' }
  ];

  seoLandings = SEO_LANDINGS;

  ngOnInit() {
    this.updateSEO();
    this.loadHomeProperties();
  }

  ngOnDestroy(): void {
    this.seoService.removeJsonLd('realestate-agent-jsonld');
  }

  getPropertySlug(property: Property): string {
    return buildPropertySlug(property);
  }

  private loadHomeProperties() {
    this.isLoading.set(true);

    forkJoin({
      featured: this.propertyService.getFeaturedProperties(6).pipe(
        catchError(() => of({ success: false, data: [] as Property[] }))
      ),
      latest: this.propertyService.getProperties({ page: 1, limit: 6 }).pipe(
        catchError(() => of({ success: false, data: [] as Property[], pagination: undefined }))
      )
    }).subscribe(({ featured, latest }) => {
      const featuredList = featured.success ? featured.data.filter(p => p.featured) : [];
      const latestList = latest.success ? latest.data : [];

      this.hasFeaturedProperties.set(featuredList.length > 0);

      // Si no hay propiedades destacadas (o son menos de 6), completamos automáticamente
      // con las más recientes del catálogo para que el inicio nunca quede vacío ni incompleto.
      const combined: Property[] = [...featuredList];
      for (const prop of latestList) {
        if (combined.length >= 6) break;
        if (!combined.some(existing => existing.id === prop.id)) {
          combined.push(prop);
        }
      }

      this.featuredProperties.set(combined.slice(0, 6));
      this.totalProperties.set(latest.pagination?.total ?? combined.length);
      this.isLoading.set(false);
    });
  }

  private updateSEO() {
    const settings = this.configService.settings();
    const companyName = settings.companyName || 'CAPITAL REAL INMOBILIARIA';

    this.seoService.setPageSEO({
      title: `Inmobiliaria en Pereira | Casas y Apartamentos | Capital Real`,
      description: `Compra, venta y arriendo de casas, apartamentos, fincas y locales en Pereira y el Eje Cafetero. Asesoría experta con Capital Real Inmobiliaria.`,
      keywords: `inmobiliaria pereira, casas en venta pereira, apartamentos en venta pereira, arriendos pereira, bienes raices eje cafetero, capital real inmobiliaria`,
      url: '/',
      image: 'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80'
    });

    // Inyectar Schema.org RealEstateAgent estructurado
    this.seoService.setJsonLd({
      '@context': 'https://schema.org',
      '@type': 'RealEstateAgent',
      '@id': 'https://www.capitalrealinmobiliaria.com/#organization',
      'name': companyName,
      'alternateName': 'Capital Real',
      'url': 'https://www.capitalrealinmobiliaria.com',
      'logo': 'https://www.capitalrealinmobiliaria.com/favicon-192x192.png',
      'image': 'https://www.capitalrealinmobiliaria.com/logo-capital-real.png',
      'sameAs': [
        'https://www.instagram.com/capitalrealinmobiliaria/',
        'https://www.facebook.com/profile.php?id=61585776250712'
      ],
      'description': 'Portal inmobiliario líder en la gestión de propiedades exclusivas en Pereira y el Eje Cafetero.',
      'address': {
        '@type': 'PostalAddress',
        'streetAddress': settings.address || 'Calle 19 8-34 Edificio Corporación Financiera Piso 14 Oficina 16',
        'addressLocality': 'Pereira',
        'addressRegion': 'Risaralda',
        'postalCode': '660001',
        'addressCountry': 'CO'
      },
      'geo': {
        '@type': 'GeoCoordinates',
        'latitude': 4.8133,
        'longitude': -75.6961
      },
      'telephone': settings.phone || '+57 333 2212144',
      'email': settings.contactEmail || 'capitalrealinmobiliaria@gmail.com',
      'priceRange': '$$',
      'areaServed': [
        { '@type': 'City', 'name': 'Pereira' },
        { '@type': 'City', 'name': 'Dosquebradas' },
        { '@type': 'AdministrativeArea', 'name': 'Risaralda' },
        { '@type': 'AdministrativeArea', 'name': 'Eje Cafetero' }
      ]
    }, 'realestate-agent-jsonld');
  }

  onSearch() {
    this.router.navigate(['/propiedades'], { 
      queryParams: { location: this.searchQuery() } 
    });
  }
}

