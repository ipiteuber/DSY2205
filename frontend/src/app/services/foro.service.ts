import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, forkJoin, map, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { ESTILOS_CATEGORIA, ESTILO_POR_DEFECTO } from '../data/categorias.data';
import { Categoria, CategoriaApi } from '../models/categoria.model';
import { Comentario, ComentarioApi } from '../models/comentario.model';
import { EstadoContenido, Tema, TemaApi, TemaDetalleApi } from '../models/tema.model';

export interface DatosTema {
  titulo: string;
  contenido: string;
  idCategoria: number;
}

export function aCategoria(api: CategoriaApi): Categoria {
  const estilo = ESTILOS_CATEGORIA[api.id] ?? ESTILO_POR_DEFECTO;
  return { idCategoria: api.id, nombre: api.nombre, descripcion: api.descripcion, ...estilo };
}

export function aTema(api: TemaApi): Tema {
  return {
    idTema: api.id,
    titulo: api.titulo,
    contenido: api.contenido,
    idCategoria: api.categoria.id,
    idUsuario: api.idUsuario,
    fechaCreacion: new Date(api.fechaCreacion),
    estado: api.estado,
    visitas: api.visitas,
  };
}

export function aComentario(api: ComentarioApi): Comentario {
  return {
    idComentario: api.id,
    idTema: api.idTema,
    idUsuario: api.idUsuario,
    contenido: api.contenido,
    fecha: new Date(api.fecha),
    estado: api.estado,
  };
}

// Servicio del foro: Consume la API de ms-foro y guarda categorias, temas y comentarios en signals
@Injectable({ providedIn: 'root' })
export class ForoService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiForo;

  private readonly _categorias = signal<Categoria[]>([]);
  private readonly _temas = signal<Tema[]>([]);
  private readonly _comentarios = signal<Comentario[]>([]);

  readonly categorias = this._categorias.asReadonly();
  readonly temas = this._temas.asReadonly();
  readonly comentarios = this._comentarios.asReadonly();

  readonly temasActivos = computed(() => this._temas().filter((t) => t.estado === 'ACTIVO'));
  readonly comentariosActivos = computed(() =>
    this._comentarios().filter((c) => c.estado === 'ACTIVO'),
  );

  // Pide en paralelo las categorias, los temas activos, los baneados y todos los comentarios
  cargar(): Observable<void> {
    return forkJoin({
      categorias: this.http.get<CategoriaApi[]>(`${this.api}/categorias`),
      activos: this.http.get<TemaApi[]>(`${this.api}/temas`),
      baneados: this.http.get<TemaApi[]>(`${this.api}/temas/baneados`),
      comentarios: this.http.get<ComentarioApi[]>(`${this.api}/comentarios`),
    }).pipe(
      tap((respuesta) => {
        this._categorias.set(respuesta.categorias.map(aCategoria));
        this._temas.set([...respuesta.activos, ...respuesta.baneados].map(aTema));
        this._comentarios.set(respuesta.comentarios.map(aComentario));
      }),
      map(() => undefined),
    );
  }

  categoria(idCategoria: number): Categoria | undefined {
    return this._categorias().find((c) => c.idCategoria === idCategoria);
  }

  tema(idTema: number): Tema | undefined {
    return this._temas().find((t) => t.idTema === idTema);
  }

  comentario(idComentario: number): Comentario | undefined {
    return this._comentarios().find((c) => c.idComentario === idComentario);
  }

  // Los moderadores ven tambien lo baneado, el resto solo lo activo
  temasVisibles(incluirBaneados: boolean): Tema[] {
    return incluirBaneados ? this._temas() : this.temasActivos();
  }

  temasPorCategoria(idCategoria: number, incluirBaneados: boolean): Tema[] {
    return this.ordenarPorFecha(
      this.temasVisibles(incluirBaneados).filter((t) => t.idCategoria === idCategoria),
    );
  }

  temasDeUsuario(idUsuario: number): Tema[] {
    return this.ordenarPorFecha(this._temas().filter((t) => t.idUsuario === idUsuario));
  }

  temasRecientes(cantidad: number): Tema[] {
    return this.ordenarPorFecha(this.temasActivos()).slice(0, cantidad);
  }

  temasPopulares(cantidad: number): Tema[] {
    return [...this.temasActivos()].sort((a, b) => b.visitas - a.visitas).slice(0, cantidad);
  }

  comentariosDeTema(idTema: number, incluirBaneados: boolean): Comentario[] {
    return this._comentarios()
      .filter((c) => c.idTema === idTema && (incluirBaneados || c.estado === 'ACTIVO'))
      .sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
  }

  contarComentarios(idTema: number): number {
    return this.comentariosActivos().filter((c) => c.idTema === idTema).length;
  }

  contarTemasCategoria(idCategoria: number): number {
    return this.temasActivos().filter((t) => t.idCategoria === idCategoria).length;
  }

  // La busqueda la hace ms-foro en el titulo y el contenido de los temas activos
  buscarTemas(texto: string): Observable<Tema[]> {
    const params = new HttpParams().set('texto', texto.trim());
    return this.http
      .get<TemaApi[]>(`${this.api}/temas/buscar`, { params })
      .pipe(map((lista) => this.ordenarPorFecha(lista.map(aTema))));
  }

  // GET /temas/{id} suma la visita en la base y devuelve el tema con el contador nuevo
  registrarVisita(idTema: number): Observable<Tema> {
    return this.http.get<TemaDetalleApi>(`${this.api}/temas/${idTema}`).pipe(
      map((detalle) => aTema(detalle.tema)),
      tap((tema) => this.reemplazarTema(tema)),
    );
  }

  crearTema(datos: DatosTema, idUsuario: number): Observable<Tema> {
    return this.http.post<TemaApi>(`${this.api}/temas`, this.cuerpoTema(datos, idUsuario)).pipe(
      map(aTema),
      tap((nuevo) => this._temas.update((lista) => [...lista, nuevo])),
    );
  }

  // ms-foro valida que idUsuario sea el autor del tema
  actualizarTema(idTema: number, datos: DatosTema, idUsuario: number): Observable<Tema> {
    return this.http.put<TemaApi>(`${this.api}/temas/${idTema}`, this.cuerpoTema(datos, idUsuario)).pipe(
      map(aTema),
      tap((tema) => this.reemplazarTema(tema)),
    );
  }

  // Igual que el ON DELETE CASCADE de la base, se quitan tambien sus comentarios
  eliminarTema(idTema: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/temas/${idTema}`).pipe(
      tap(() => {
        this._temas.update((lista) => lista.filter((t) => t.idTema !== idTema));
        this._comentarios.update((lista) => lista.filter((c) => c.idTema !== idTema));
      }),
    );
  }

  agregarComentario(idTema: number, idUsuario: number, contenido: string): Observable<Comentario> {
    return this.http
      .post<ComentarioApi>(`${this.api}/temas/${idTema}/comentarios`, { contenido: contenido.trim(), idUsuario })
      .pipe(
        map(aComentario),
        tap((nuevo) => this._comentarios.update((lista) => [...lista, nuevo])),
      );
  }

  eliminarComentario(idComentario: number): Observable<void> {
    return this.http.delete<void>(`${this.api}/comentarios/${idComentario}`).pipe(
      tap(() => this._comentarios.update((lista) => lista.filter((c) => c.idComentario !== idComentario))),
    );
  }

  // ms-moderacion ya cambio el estado en la base, aca solo se actualiza la lista local
  cambiarEstadoTema(idTema: number, estado: EstadoContenido): void {
    this._temas.update((lista) => lista.map((t) => (t.idTema === idTema ? { ...t, estado } : t)));
  }

  cambiarEstadoComentario(idComentario: number, estado: EstadoContenido): void {
    this._comentarios.update((lista) =>
      lista.map((c) => (c.idComentario === idComentario ? { ...c, estado } : c)),
    );
  }

  private cuerpoTema(datos: DatosTema, idUsuario: number) {
    return {
      titulo: datos.titulo.trim(),
      contenido: datos.contenido.trim(),
      idCategoria: datos.idCategoria,
      idUsuario,
    };
  }

  private reemplazarTema(tema: Tema): void {
    this._temas.update((lista) => lista.map((t) => (t.idTema === tema.idTema ? tema : t)));
  }

  private ordenarPorFecha(temas: Tema[]): Tema[] {
    return [...temas].sort((a, b) => b.fechaCreacion.getTime() - a.fechaCreacion.getTime());
  }
}
