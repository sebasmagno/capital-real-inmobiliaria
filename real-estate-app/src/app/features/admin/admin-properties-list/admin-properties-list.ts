import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { PropertyService, Property } from '../../../core/services/property';
import { ToastService } from '../../../core/services/toast.service';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth';

@Component({
  selector: 'app-admin-properties-list',
  imports: [CommonModule, RouterLink],
  templateUrl: './admin-properties-list.html',
  styleUrl: './admin-properties-list.css'
})
export class AdminPropertiesList implements OnInit {
  private propertyService = inject(PropertyService);
  private toastService = inject(ToastService);
  public authService = inject(AuthService);
  
  properties = signal<Property[]>([]);
  isLoading = signal(true);
  currentPage = signal(1);
  readonly pageSize = 10;
  totalProperties = signal(0);
  totalPages = signal(1);
  pageNumbers = computed(() => Array.from({ length: this.totalPages() }, (_, i) => i + 1));
  apiUrl = environment.apiUrl;

  ngOnInit() {
    this.loadProperties();
  }

  loadProperties(page: number = this.currentPage()) {
    this.isLoading.set(true);
    this.currentPage.set(page);
    this.propertyService.getProperties({ page, limit: this.pageSize }).subscribe({
      next: (res) => {
        if (res.success) {
          this.properties.set(res.data);
          if (res.pagination) {
            this.totalProperties.set(res.pagination.total);
            this.totalPages.set(res.pagination.totalPages);
          } else {
            this.totalProperties.set(res.data.length);
            this.totalPages.set(1);
          }
        }
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error cargando propiedades', err);
        this.isLoading.set(false);
      }
    });
  }

  goToPage(page: number) {
    if (page < 1 || page > this.totalPages() || page === this.currentPage()) return;
    this.loadProperties(page);
  }

  deleteProperty(id: string) {
    if (confirm('¿Estás seguro de que deseas eliminar esta propiedad? Esta acción no se puede deshacer.')) {
      this.propertyService.deleteProperty(id).subscribe({
        next: (res) => {
          if (res.success) {
            this.toastService.success('Propiedad eliminada correctamente');
            const nextPage = this.properties().length === 1 && this.currentPage() > 1
              ? this.currentPage() - 1
              : this.currentPage();
            this.loadProperties(nextPage);
          }
        },
        error: (err) => {
          this.toastService.error('Hubo un error al eliminar la propiedad');
        }
      });
    }
  }
}
