import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, tap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { Moderacion, ModeracionApi, TipoContenido } from '../models/moderacion.model';
import { Norma, NormaApi } from '../models/norma.model';
import { AuthService } from './auth.service';
import { ForoService } from './foro.service';

export function aNorma(api: NormaApi): Norma {
  return { idNorma: api.id, titulo: api.titulo, descripcion: api.descripcion };
}

export function aModeracion(api: ModeracionApi): Moderacion {
  return {
    idModeracion: api.id,
    tipoContenido: api.tipoContenido,
    idContenido: api.idContenido,
    idModerador: api.idModerador,
    accion: api.accion,
    idNorma: api.norma?.id ?? null,
    motivo: api.motivo,
    fecha: new Date(api.fecha),
  };
}

// Servicio de moderacion: Consume ms-moderacion para las normas, el historial y los baneos
@Injectable({ providedIn: 'root' })
export class ModeracionService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly foro = inject(ForoService);
  private readonly api = environment.apiModeracion;

  private readonly _normas = signal<Norma[]>([]);
  private readonly _moderaciones = signal<Moderacion[]>([]);

  readonly normas = this._normas.asReadonly();
  readonly historial = computed(() =>
    [...this._moderaciones()].sort((a, b) => b.fecha.getTime() - a.fecha.getTime()),
  );

  cargarNormas(): Observable<Norma[]> {
    return this.http.get<NormaApi[]>(`${this.api}/normas`).pipe(
      map((lista) => lista.map(aNorma)),
      tap((lista) => this._normas.set(lista)),
    );
  }

  cargarHistorial(): Observable<Moderacion[]> {
    return this.http.get<ModeracionApi[]>(`${this.api}/moderacion`).pipe(
      map((lista) => lista.map(aModeracion)),
      tap((lista) => this._moderaciones.set(lista)),
    );
  }

  norma(idNorma: number | null): Norma | undefined {
    return this._normas().find((n) => n.idNorma === idNorma);
  }

  // ms-moderacion revisa el rol del usuario en ms-usuarios y cambia el estado en ms-foro
  banear(tipo: TipoContenido, idContenido: number, idNorma: number, motivo: string): Observable<string> {
    return this.moderar(tipo, idContenido, 'banear', idNorma, motivo).pipe(
      map(() => (tipo === 'TEMA' ? 'Tema baneado correctamente.' : 'Comentario baneado correctamente.')),
    );
  }

  // Solo el administrador puede restaurar, el backend responde 403 si lo intenta otro rol
  restaurar(tipo: TipoContenido, idContenido: number, motivo: string): Observable<string> {
    return this.moderar(tipo, idContenido, 'restaurar', null, motivo).pipe(
      map(() => (tipo === 'TEMA' ? 'Tema restaurado correctamente.' : 'Comentario restaurado correctamente.')),
    );
  }

  private moderar(
    tipo: TipoContenido,
    idContenido: number,
    accion: 'banear' | 'restaurar',
    idNorma: number | null,
    motivo: string,
  ): Observable<Moderacion> {
    const idModerador = this.auth.usuarioActual()?.idUsuario;
    if (!idModerador) {
      return throwError(() => new Error('Error: Debes iniciar sesión para moderar contenido.'));
    }
    const recurso = tipo === 'TEMA' ? 'temas' : 'comentarios';
    return this.http
      .post<ModeracionApi>(`${this.api}/moderacion/${recurso}/${idContenido}/${accion}`, {
        idModerador,
        idNorma,
        motivo: motivo.trim(),
      })
      .pipe(
        map(aModeracion),
        tap((registro) => {
          this._moderaciones.update((lista) => [...lista, registro]);
          const estado = accion === 'banear' ? 'BANEADO' : 'ACTIVO';
          if (tipo === 'TEMA') {
            this.foro.cambiarEstadoTema(idContenido, estado);
          } else {
            this.foro.cambiarEstadoComentario(idContenido, estado);
          }
        }),
      );
  }
}
