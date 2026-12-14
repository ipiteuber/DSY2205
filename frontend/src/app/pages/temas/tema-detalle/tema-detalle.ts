import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ErrorCampo } from '../../../components/error-campo/error-campo';
import { ModalModeracion } from '../../../components/modal-moderacion/modal-moderacion';
import { RolBadge } from '../../../components/rol-badge/rol-badge';
import { Comentario } from '../../../models/comentario.model';
import { AccionModeracion, TipoContenido } from '../../../models/moderacion.model';
import { AuthService } from '../../../services/auth.service';
import { ForoService } from '../../../services/foro.service';
import { mensajeError } from '../../../services/mensaje-error';
import { UsuarioService } from '../../../services/usuario.service';
import { noSoloEspaciosValidator } from '../../../validators/texto.validators';

interface AccionPendiente {
  tipo: TipoContenido;
  idContenido: number;
  accion: AccionModeracion;
  descripcion: string;
}

// Detalle de un tema con sus comentarios, cada vez que se abre ms-foro suma una visita
@Component({
  selector: 'app-tema-detalle',
  imports: [RouterLink, DatePipe, ReactiveFormsModule, ErrorCampo, ModalModeracion, RolBadge],
  templateUrl: './tema-detalle.html',
  styleUrl: './tema-detalle.css',
})
export class TemaDetalle {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly foro = inject(ForoService);
  private readonly usuarios = inject(UsuarioService);
  protected readonly auth = inject(AuthService);

  readonly id = input.required<string>();

  protected readonly mensaje = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly cargado = signal(false);
  protected readonly pendiente = signal<AccionPendiente | null>(null);

  readonly tema = computed(() => this.foro.tema(Number(this.id())));
  readonly categoria = computed(() => {
    const tema = this.tema();
    return tema ? this.foro.categoria(tema.idCategoria) : undefined;
  });
  // Un usuario normal no puede ver un tema baneado
  readonly visible = computed(() => {
    const tema = this.tema();
    return !!tema && (tema.estado === 'ACTIVO' || this.auth.puedeModerar());
  });
  readonly esAutor = computed(() => this.tema()?.idUsuario === this.auth.usuarioActual()?.idUsuario);
  readonly comentarios = computed(() =>
    this.tema() ? this.foro.comentariosDeTema(this.tema()!.idTema, this.auth.puedeModerar()) : [],
  );

  readonly form = this.fb.nonNullable.group({
    contenido: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(500), noSoloEspaciosValidator]],
  });

  constructor() {
    effect(() => {
      const idTema = Number(this.id());
      untracked(() => this.cargar(idTema));
    });
  }

  private cargar(idTema: number): void {
    forkJoin([this.foro.cargar(), this.usuarios.cargarUsuarios()]).subscribe({
      next: () => {
        this.cargado.set(true);
        // ms-foro responde 403 si el tema esta baneado, por eso solo se cuenta la visita de los activos
        if (this.tema()?.estado === 'ACTIVO') {
          this.foro.registrarVisita(idTema).subscribe({ error: () => undefined });
        }
      },
      error: (error) => {
        this.cargado.set(true);
        this.error.set(mensajeError(error));
      },
    });
  }

  autor(idUsuario: number): string {
    return this.usuarios.nombreVisible(idUsuario);
  }

  rolAutor(idUsuario: number) {
    return this.usuarios.buscarPorId(idUsuario)?.rol ?? null;
  }

  esMio(comentario: Comentario): boolean {
    return comentario.idUsuario === this.auth.usuarioActual()?.idUsuario;
  }

  comentar(): void {
    const tema = this.tema();
    const usuario = this.auth.usuarioActual();
    if (!tema || !usuario || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.foro.agregarComentario(tema.idTema, usuario.idUsuario, this.form.getRawValue().contenido).subscribe({
      next: () => {
        this.form.reset();
        this.avisar('Comentario publicado correctamente.');
      },
      error: (error) => this.error.set(mensajeError(error)),
    });
  }

  eliminarComentario(comentario: Comentario): void {
    if (confirm('¿Seguro que quieres eliminar tu comentario?')) {
      this.foro.eliminarComentario(comentario.idComentario).subscribe({
        next: () => this.avisar('Comentario eliminado.'),
        error: (error) => this.error.set(mensajeError(error)),
      });
    }
  }

  eliminarTema(): void {
    const tema = this.tema();
    if (!tema) return;
    if (confirm(`¿Seguro que quieres eliminar el tema "${tema.titulo}"? También se borrarán sus comentarios.`)) {
      this.foro.eliminarTema(tema.idTema).subscribe({
        next: () => this.router.navigate(['/mis-temas'], { queryParams: { eliminado: 1 } }),
        error: (error) => this.error.set(mensajeError(error)),
      });
    }
  }

  abrirModeracion(tipo: TipoContenido, idContenido: number, accion: AccionModeracion, descripcion: string): void {
    this.pendiente.set({ tipo, idContenido, accion, descripcion });
  }

  cerrarModeracion(resultado: string | null): void {
    this.pendiente.set(null);
    if (resultado) this.avisar(resultado);
  }

  private avisar(texto: string): void {
    this.error.set(null);
    this.mensaje.set(texto);
  }
}
