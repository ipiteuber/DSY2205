import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { TemaCard } from '../../components/tema-card/tema-card';
import { AuthService } from '../../services/auth.service';
import { ForoService } from '../../services/foro.service';
import { mensajeError } from '../../services/mensaje-error';
import { UsuarioService } from '../../services/usuario.service';

// Pagina principal con las categorias y los temas recientes y populares
@Component({
  selector: 'app-inicio',
  imports: [RouterLink, FormsModule, TemaCard],
  templateUrl: './inicio.html',
  styleUrl: './inicio.css',
})
export class Inicio implements OnInit {
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly foro = inject(ForoService);
  private readonly usuarios = inject(UsuarioService);

  protected readonly textoBusqueda = signal('');
  protected readonly error = signal<string | null>(null);

  readonly recientes = computed(() => this.foro.temasRecientes(6));
  readonly populares = computed(() => this.foro.temasPopulares(5));
  readonly estadisticas = computed(() => [
    { valor: this.foro.temasActivos().length, etiqueta: 'Temas' },
    { valor: this.foro.comentariosActivos().length, etiqueta: 'Comentarios' },
    { valor: this.usuarios.totalActivos(), etiqueta: 'Usuarios' },
  ]);

  ngOnInit(): void {
    forkJoin([this.foro.cargar(), this.usuarios.cargarUsuarios()]).subscribe({
      error: (error) => this.error.set(mensajeError(error)),
    });
  }

  contarTemas(idCategoria: number): number {
    return this.foro.contarTemasCategoria(idCategoria);
  }

  nombreCategoria(idCategoria: number): string {
    return this.foro.categoria(idCategoria)?.nombre ?? '';
  }

  buscar(): void {
    const q = this.textoBusqueda().trim();
    void this.router.navigate(['/buscar'], { queryParams: q ? { q } : {} });
  }
}
