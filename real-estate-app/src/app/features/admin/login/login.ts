import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../../core/services/auth';
import { SeoService } from '../../../core/services/seo.service';

@Component({
  selector: 'app-login',
  imports: [RouterLink, FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class Login implements OnInit {
  private authService = inject(AuthService);
  private seoService = inject(SeoService);

  email = signal('');
  password = signal('');
  errorMessage = signal('');
  isLoading = signal(false);

  ngOnInit(): void {
    this.seoService.setNoIndex('Iniciar Sesión | Capital Real');
  }

  async onLogin() {
    if (!this.email() || !this.password()) {
      this.errorMessage.set('Por favor completa todos los campos.');
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    try {
      await this.authService.login(this.email(), this.password());
    } catch (err: any) {
      this.errorMessage.set(err);
    } finally {
      this.isLoading.set(false);
    }
  }
}
