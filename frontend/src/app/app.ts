import { Component, OnInit, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { Footer } from './components/footer/footer';
import { Navbar } from './components/navbar/navbar';
import { AuthService } from './services/auth.service';

// Componente raiz: Navbar, contenido de la ruta y footer
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Navbar, Footer],
  template: `
    <div class="d-flex flex-column min-vh-100">
      <app-navbar />
      <main class="flex-grow-1">
        <router-outlet />
      </main>
      <app-footer />
    </div>
  `,
})
export class App implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  ngOnInit(): void {
    const habiaSesion = this.auth.estaLogueado();
    this.auth.refrescarSesion().subscribe({
      // Si la cuenta fue desactivada o eliminada se vuelve al login
      next: (usuario) => {
        if (habiaSesion && !usuario) void this.router.navigate(['/login']);
      },
      // Si el backend no responde se mantiene la sesion guardada
      error: () => undefined,
    });
  }
}
