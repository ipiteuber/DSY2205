import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, map, switchMap, tap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { NombreRol, Rol, RolApi } from '../models/rol.model';
import { Usuario, UsuarioApi, UsuarioRequest } from '../models/usuario.model';

export interface DatosRegistro {
  nombreCompleto: string;
  nombreUsuario: string;
  email: string;
  password: string;
}

export type CambiosUsuario = Partial<Pick<UsuarioRequest, 'nombreCompleto' | 'email' | 'password' | 'idRol' | 'activo'>>;

export function aUsuario(api: UsuarioApi): Usuario {
  return {
    idUsuario: api.id,
    nombreUsuario: api.nombreUsuario,
    email: api.email,
    nombreCompleto: api.nombreCompleto,
    idRol: api.rol.id,
    rol: api.rol.nombre,
    activo: api.activo,
    fechaRegistro: new Date(api.fechaRegistro),
  };
}

export function aRol(api: RolApi): Rol {
  return { idRol: api.id, nombre: api.nombre, descripcion: api.descripcion };
}

// Servicio de usuarios: Consume la API de ms-usuarios y deja las listas en signals para la vista
@Injectable({ providedIn: 'root' })
export class UsuarioService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUsuarios}/usuarios`;

  private readonly _usuarios = signal<Usuario[]>([]);
  private readonly _roles = signal<Rol[]>([]);

  readonly usuarios = this._usuarios.asReadonly();
  readonly roles = this._roles.asReadonly();
  readonly totalActivos = computed(() => this._usuarios().filter((u) => u.activo).length);

  cargarUsuarios(): Observable<Usuario[]> {
    return this.http.get<UsuarioApi[]>(this.url).pipe(
      map((lista) => lista.map(aUsuario)),
      tap((lista) => this._usuarios.set(lista)),
    );
  }

  cargarRoles(): Observable<Rol[]> {
    return this.http.get<RolApi[]>(`${environment.apiUsuarios}/roles`).pipe(
      map((lista) => lista.map(aRol)),
      tap((lista) => this._roles.set(lista)),
    );
  }

  obtener(idUsuario: number): Observable<Usuario> {
    return this.http.get<UsuarioApi>(`${this.url}/${idUsuario}`).pipe(
      map(aUsuario),
      tap((usuario) => this.reemplazar(usuario)),
    );
  }

  // Los usuarios que se registran siempre quedan con el rol USUARIO
  registrar(datos: DatosRegistro): Observable<Usuario> {
    return this.cargarRoles().pipe(
      switchMap((roles) => {
        const rolUsuario = roles.find((r) => r.nombre === 'USUARIO');
        if (!rolUsuario) {
          return throwError(() => new Error('Error: No existe el rol USUARIO en el sistema.'));
        }
        const cuerpo: UsuarioRequest = {
          nombreUsuario: datos.nombreUsuario.trim(),
          email: datos.email.trim().toLowerCase(),
          password: datos.password,
          nombreCompleto: datos.nombreCompleto.trim(),
          idRol: rolUsuario.idRol,
          activo: true,
        };
        return this.http.post<UsuarioApi>(this.url, cuerpo);
      }),
      map(aUsuario),
      tap((nuevo) => this._usuarios.update((lista) => [...lista, nuevo])),
    );
  }

  // El PUT del backend pide el usuario completo, por eso se parte de los datos actuales
  actualizar(usuario: Usuario, cambios: CambiosUsuario): Observable<Usuario> {
    const cuerpo: UsuarioRequest = {
      nombreUsuario: usuario.nombreUsuario,
      email: usuario.email,
      password: null,
      nombreCompleto: usuario.nombreCompleto,
      idRol: usuario.idRol,
      activo: usuario.activo,
      ...cambios,
    };
    cuerpo.email = cuerpo.email.trim().toLowerCase();
    cuerpo.nombreCompleto = cuerpo.nombreCompleto.trim();
    return this.http.put<UsuarioApi>(`${this.url}/${usuario.idUsuario}`, cuerpo).pipe(
      map(aUsuario),
      tap((actualizado) => this.reemplazar(actualizado)),
    );
  }

  eliminar(idUsuario: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idUsuario}`).pipe(
      tap(() => this._usuarios.update((lista) => lista.filter((u) => u.idUsuario !== idUsuario))),
    );
  }

  buscarPorId(idUsuario: number): Usuario | undefined {
    return this._usuarios().find((u) => u.idUsuario === idUsuario);
  }

  buscarPorEmail(email: string): Usuario | undefined {
    const texto = email.trim().toLowerCase();
    return this._usuarios().find((u) => u.email.toLowerCase() === texto);
  }

  existeNombreUsuario(nombreUsuario: string, excluirId?: number): boolean {
    const texto = nombreUsuario.trim().toLowerCase();
    return this._usuarios().some(
      (u) => u.nombreUsuario.toLowerCase() === texto && u.idUsuario !== excluirId,
    );
  }

  existeEmail(email: string, excluirId?: number): boolean {
    const texto = email.trim().toLowerCase();
    return this._usuarios().some((u) => u.email.toLowerCase() === texto && u.idUsuario !== excluirId);
  }

  nombreRol(idRol: number): NombreRol {
    return this._roles().find((r) => r.idRol === idRol)?.nombre ?? 'USUARIO';
  }

  nombreVisible(idUsuario: number): string {
    return this.buscarPorId(idUsuario)?.nombreUsuario ?? 'Usuario eliminado';
  }

  private reemplazar(usuario: Usuario): void {
    this._usuarios.update((lista) =>
      lista.some((u) => u.idUsuario === usuario.idUsuario)
        ? lista.map((u) => (u.idUsuario === usuario.idUsuario ? usuario : u))
        : [...lista, usuario],
    );
  }
}
