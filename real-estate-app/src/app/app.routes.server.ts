import { RenderMode, ServerRoute, PrerenderFallback } from '@angular/ssr';
import { buildPropertySlug } from './core/utils/property-slug';
import { SEO_LANDINGS } from './core/config/seo-landings';

const seoLandingServerRoutes: ServerRoute[] = SEO_LANDINGS.map(landing => ({
  path: landing.slug,
  renderMode: RenderMode.Prerender
}));

export const serverRoutes: ServerRoute[] = [
  {
    path: '',
    renderMode: RenderMode.Prerender
  },
  {
    path: 'propiedades',
    renderMode: RenderMode.Prerender
  },
  ...seoLandingServerRoutes,
  {
    path: 'agentes',
    renderMode: RenderMode.Prerender
  },
  {
    path: 'contacto',
    renderMode: RenderMode.Prerender
  },
  {
    path: 'propiedades/:id',
    renderMode: RenderMode.Prerender,
    fallback: PrerenderFallback.Client,
    async getPrerenderParams() {
      try {
        const res = await fetch('https://capital-real-inmobiliaria.onrender.com/api/properties');
        const json = (await res.json()) as { success: boolean; data: any[] };
        if (json.success && Array.isArray(json.data)) {
          return json.data.map((p: any) => ({
            id: buildPropertySlug({ id: String(p.id), title: p.title, location: p.location })
          }));
        }
      } catch (e) {
        console.warn('Failed to fetch properties for prerendering:', e);
      }
      return [];
    }
  },
  {
    path: 'admin/**',
    renderMode: RenderMode.Client
  },
  {
    path: 'login',
    renderMode: RenderMode.Client
  },
  {
    path: '**',
    renderMode: RenderMode.Client
  }
];

