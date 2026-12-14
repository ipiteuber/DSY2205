import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { TemaCard } from '../../components/tema-card/tema-card';
import { Tema } from '../../models/tema.model';
import { AuthService } from '../../services/auth.service';
import { ForoService } from '../../services/foro.service';
import { mensajeError } from '../../services/mensaje-error';
import { UsuarioService } from '../../services/usuario.service';

type Orden = 'recientes' | 'visitas' | 'comentarios';

// Lista los temas de una categoria
@Component({
  selector: 'app-categoria',
  imports: [RouterLink, TemaCard],
  templateUrl: './categoria.html',
  styleUrl: './categoria.css',
})
export class CategoriaPage implements OnInit {
  private readonly foro = inject(ForoService);
  private readonly usuarios = inject(UsuarioService);
  protected readonly auth = inject(AuthService);

  // Viene del parametro :id de la ruta
  readonly id = input.required<string>();
  protected readonly orden = signal<Orden>('recientes');
  protected readonly cargado = signal(false);
  protected readonly error = signal<string | null>(null);

  readonly categoria = computed(() => this.foro.categoria(Number(this.id())));
  readonly temas = computed<Tema[]>(() => {
    const lista = this.foro.temasPorCategoria(Number(this.id()), this.auth.puedeModerar());
    switch (this.orden()) {
      case 'visitas':
        return [...lista].sort((a, b) => b.visitas - a.visitas);
      case 'comentarios':
        return [...lista].sort((a, b) => this.foro.contarComentarios(b.idTema) - this.foro.contarComentarios(a.idTema));
      default:
        return lista;
    }
  });

  ngOnInit(): void {
    forkJoin([this.foro.cargar(), this.usuarios.cargarUsuarios()]).subscribe({
      next: () => this.cargado.set(true),
      error: (error) => this.error.set(mensajeError(error)),
    });
  }

  cambiarOrden(valor: string): void {
    this.orden.set(valor as Orden);
  }
}
