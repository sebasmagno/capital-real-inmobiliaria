import { Component, inject, signal, computed, OnInit, OnDestroy, effect } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute, Router } from '@angular/router';
import { PropertyService, Property } from '../../../core/services/property';
import { SeoService } from '../../../core/services/seo.service';
import { buildPropertySlug } from '../../../core/utils/property-slug';
import { getSeoLandingBySlug, SEO_LANDINGS, SeoLandingConfig } from '../../../core/config/seo-landings';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { SkeletonProperty } from '../../../shared/components/skeleton-property/skeleton-property';
import { PropertyMap } from '../../../shared/components/property-map/property-map';

@Component({
  selector: 'app-properties',
  imports: [CommonModule, FormsModule, RouterLink, SkeletonProperty, PropertyMap],
  templateUrl: './properties.html',
  styleUrl: './properties.css'
})
export class Properties implements OnInit, OnDestroy {
  private propertyService = inject(PropertyService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private seoService = inject(SeoService);

  // SEO Landing Page config (si se entra por /apartamentos-en-venta-en-pereira, etc.)
  activeLanding = signal<SeoLandingConfig | null>(null);
  seoLandings = SEO_LANDINGS;

  // Filter & View state
  locationFilter = signal('');
  typeFilter = signal('Todos');
  statusFilter = signal('Todos');
  priceFilter = signal('Sin Límite');
  bedroomsFilter = signal('Todos');
  garagesFilter = signal('Todos');
  stratumFilter = signal('Todos');
  viewMode = signal<'grid' | 'split' | 'map'>('grid');
  isMobileFilterOpen = signal(false);

  activeFiltersCount = computed(() => {
    let count = 0;
    if (this.locationFilter().trim()) count++;
    if (this.typeFilter() !== 'Todos') count++;
    if (this.statusFilter() !== 'Todos') count++;
    if (this.priceFilter() !== 'Sin Límite') count++;
    if (this.bedroomsFilter() !== 'Todos') count++;
    if (this.garagesFilter() !== 'Todos') count++;
    if (this.stratumFilter() !== 'Todos') count++;
    return count;
  });

  propertyTypes = [
    { id: 'Todos', label: 'Todos', path: 'M12 2L2 19H22L12 2ZM12 6L19.53 17H4.47L12 6Z' },
    { id: 'Casa', label: 'Casa', path: 'M12 3L4 9V21H20V9L12 3ZM12 7.7L17 11.5V19H7V11.5L12 7.7Z' },
    { id: 'Apartamento', label: 'Apartamento', path: 'M10 20V14H14V20H19V12H22L12 3L2 12H5V20H10Z' },
    { id: 'Apartaestudio', label: 'Apartaestudio', path: 'M3 13V3H21V13M3 17V21H21V17M11 7H13M11 9H13M11 11H13' },
    { id: 'Local', label: 'Local', path: 'M12 2L2 7V12H22V7L12 2ZM4 14V20H10V14H4ZM14 14V20H20V14H14Z' },
    { id: 'Consultorio', label: 'Consultorio', path: 'M19 3H5C3.9 3 3 3.9 3 5V19C3 20.1 3.9 21 5 21H19C20.1 21 21 20.1 21 19V5C21 3.9 20.1 3 19 3ZM18 13H13V18H11V13H6V11H11V6H13V11H18V13Z' },
    { id: 'Lote Rural', label: 'Lote Rural', path: 'M23 12L12 1L1 12H23ZM12 21.27L13 20H11L12 21.27Z' },
    { id: 'Finca', label: 'Finca', path: 'M12 3L4 9V21H9V14H15V21H20V9L12 3Z' },
    { id: 'Oficina', label: 'Oficina', path: 'M20 6H4V4H20V6ZM20 8H4V20H20V8ZM14 12H10V10H14V12Z' }
  ];
  
  private locationSubject = new Subject<string>();

  // Data & Pagination state
  properties = signal<Property[]>([]);
  isLoading = signal(false);
  currentPage = signal(1);
  readonly pageSize = 12;
  totalProperties = signal(0);
  totalPages = signal(1);
  pageNumbers = computed(() => {
    const total = this.totalPages();
    return Array.from({ length: total }, (_, i) => i + 1);
  });
  apiUrl = environment.apiUrl;

  getPropertySlug(property: Property): string {
    return buildPropertySlug(property);
  }

  navigateToProperty(property: Property | string) {
    const slug = typeof property === 'string' ? property : buildPropertySlug(property);
    this.router.navigate(['/propiedades', slug]);
  }

  constructor() {
    const landingSlug = this.route.snapshot.data?.['seoLandingSlug'] as string | undefined;
    const landing = getSeoLandingBySlug(landingSlug);
    if (landing) {
      this.activeLanding.set(landing);
      this.locationFilter.set(landing.filters.location ?? '');
      this.statusFilter.set(landing.filters.status ?? 'Todos');
      this.typeFilter.set(landing.filters.type ?? 'Todos');
    }

    this.route.queryParams.pipe(takeUntilDestroyed()).subscribe(params => {
      this.currentPage.set(1);
      const currentLanding = this.activeLanding();
      this.locationFilter.set(params['location'] ?? currentLanding?.filters.location ?? '');
      this.statusFilter.set(params['status'] ?? currentLanding?.filters.status ?? 'Todos');
      this.typeFilter.set(params['type'] ?? currentLanding?.filters.type ?? 'Todos');
    });

    // Debounce location search
    this.locationSubject.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      takeUntilDestroyed()
    ).subscribe(value => {
      this.currentPage.set(1);
      this.locationFilter.set(value);
    });

    effect(() => {
      // Re-fetch when filters or currentPage change
      this.fetchProperties({
        location: this.locationFilter(),
        type: this.typeFilter(),
        status: this.statusFilter(),
        maxPrice: this.priceFilter(),
        minBedrooms: this.bedroomsFilter(),
        minGarages: this.garagesFilter(),
        stratum: this.stratumFilter(),
        page: this.currentPage(),
        limit: this.pageSize
      });
    });
  }

  onLocationChange(value: string) {
    this.locationSubject.next(value);
  }

  goToPage(page: number) {
    if (page < 1 || page > this.totalPages() || page === this.currentPage()) return;
    this.currentPage.set(page);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  ngOnInit() {
    const landing = this.activeLanding();
    if (landing) {
      this.seoService.setPageSEO({
        title: landing.title,
        description: landing.description,
        keywords: landing.keywords,
        url: `/${landing.slug}`
      });

      this.seoService.setJsonLd({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        'itemListElement': [
          { '@type': 'ListItem', 'position': 1, 'name': 'Inicio', 'item': 'https://www.capitalrealinmobiliaria.com/' },
          { '@type': 'ListItem', 'position': 2, 'name': 'Propiedades', 'item': 'https://www.capitalrealinmobiliaria.com/propiedades' },
          { '@type': 'ListItem', 'position': 3, 'name': landing.h1, 'item': `https://www.capitalrealinmobiliaria.com/${landing.slug}` }
        ]
      }, 'properties-breadcrumb-jsonld');
      return;
    }

    this.seoService.setPageSEO({
      title: 'Propiedades en Venta y Arriendo en Pereira | Capital Real',
      description: 'Explora nuestro catálogo de casas, apartamentos, apartaestudios, fincas y locales en Pereira y el Eje Cafetero. Filtra por precio, modalidad y sector.',
      keywords: 'propiedades pereira, venta casas pereira, arriendo apartamentos pereira, fincas eje cafetero, inmobiliaria pereira',
      url: '/propiedades'
    });

    this.seoService.setJsonLd({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      'itemListElement': [
        { '@type': 'ListItem', 'position': 1, 'name': 'Inicio', 'item': 'https://www.capitalrealinmobiliaria.com/' },
        { '@type': 'ListItem', 'position': 2, 'name': 'Propiedades', 'item': 'https://www.capitalrealinmobiliaria.com/propiedades' }
      ]
    }, 'properties-breadcrumb-jsonld');
  }

  ngOnDestroy(): void {
    this.seoService.removeJsonLd('properties-itemlist-jsonld');
    this.seoService.removeJsonLd('properties-breadcrumb-jsonld');
  }

  fetchProperties(filters: {
    location: string;
    type: string;
    status: string;
    maxPrice: string;
    minBedrooms: string;
    minGarages: string;
    stratum: string;
    page: number;
    limit: number;
  }) {
    this.isLoading.set(true);
    this.propertyService.getProperties(filters).subscribe({
      next: (res) => {
        if (res.success) {
          this.properties.set(res.data);
          if (res.pagination) {
            this.totalProperties.set(res.pagination.total);
            this.totalPages.set(res.pagination.totalPages);
            if (this.currentPage() > res.pagination.totalPages) {
              this.currentPage.set(1);
            }
          } else {
            this.totalProperties.set(res.data.length);
            this.totalPages.set(1);
          }
          this.updateSEO(filters.location, filters.type, res.data);
        }
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error fetching properties', err);
        this.isLoading.set(false);
      }
    });
  }

  private updateSEO(location: string, type: string, items: Property[] = []) {
    const landing = this.activeLanding();
    let title = landing?.title || 'Propiedades en Venta y Arriendo en Pereira | Capital Real';
    let description = landing?.description || 'Explora nuestro catálogo completo de casas, apartamentos, fincas y locales en Pereira y el Eje Cafetero.';
    let canonicalPath = landing ? `/${landing.slug}` : '/propiedades';
    let keywords = landing?.keywords || `${type !== 'Todos' ? type.toLowerCase() : 'propiedades'}, bienes raices pereira, comprar ${type.toLowerCase()} pereira`;

    if (!landing && (location || type !== 'Todos')) {
      const typeLabel = type !== 'Todos' ? type : 'Propiedades';
      const locLabel = location ? ` en ${location.trim()}` : '';
      title = `${typeLabel}${locLabel} | Capital Real`;
      description = `Encuentra opciones de ${typeLabel.toLowerCase()}${locLabel} en venta y arriendo. Catálogo actualizado de Capital Real Inmobiliaria.`;
    }

    this.seoService.setPageSEO({
      title,
      description,
      keywords,
      url: canonicalPath
    });

    if (items.length > 0) {
      this.seoService.setJsonLd({
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        'name': landing?.h1 || title,
        'numberOfItems': this.totalProperties() || items.length,
        'itemListElement': items.map((p, index) => ({
          '@type': 'ListItem',
          'position': index + 1,
          'url': `https://www.capitalrealinmobiliaria.com/propiedades/${buildPropertySlug(p)}`,
          'name': p.title.trim()
        }))
      }, 'properties-itemlist-jsonld');
    }
  }

  resetFilters() {
    this.currentPage.set(1);
    this.locationFilter.set('');
    this.typeFilter.set('Todos');
    this.statusFilter.set('Todos');
    this.priceFilter.set('Sin Límite');
    this.bedroomsFilter.set('Todos');
    this.garagesFilter.set('Todos');
    this.stratumFilter.set('Todos');
  }
}
