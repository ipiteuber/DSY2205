import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, switchMap, tap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { NombreRol } from '../models/rol.model';
import { Usuario } from '../models/usuario.model';
import { UsuarioService } from './usuario.service';

interface LoginResponse {
  idUsuario: number;
  nombreUsuario: string;
  nombreCompleto: string;
  rol: NombreRol;
  mensaje: string;
}

const CLAVE_SESION = 'foroduoc.sesion';

// Servicio de autenticacion: Hace el login contra ms-usuarios y guarda el usuario logueado en un signal
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly usuarioService = inject(UsuarioService);
  private readonly urlLogin = `${environment.apiUsuarios}/auth/login`;

  private readonly _usuario = signal<Usuario | null>(this.leerSesionGuardada());
  // Codigos de recuperacion generados por correo (simulado)
  private readonly codigosRecuperacion = new Map<string, string>();

  readonly usuarioActual = this._usuario.asReadonly();
  readonly estaLogueado = computed(() => this._usuario() !== null);
  readonly rolActual = computed<NombreRol | null>(() => this._usuario()?.rol ?? null);
  readonly esAdmin = computed(() => this.rolActual() === 'ADMIN');
  readonly puedeModerar = computed(() => this.rolActual() === 'ADMIN' || this.rolActual() === 'MODERADOR');

  // Primero valida las credenciales y despues trae los datos completos del usuario
  login(credencial: string, password: string): Observable<Usuario> {
    return this.http.post<LoginResponse>(this.urlLogin, { usuario: credencial.trim(), password }).pipe(
      switchMap((respuesta) => this.usuarioService.obtener(respuesta.idUsuario)),
      tap((usuario) => this.guardarSesion(usuario)),
    );
  }

  logout(): void {
    this.guardarSesion(null);
  }

  // Al abrir la app se consulta de nuevo el usuario por si lo desactivaron o eliminaron
  refrescarSesion(): Observable<Usuario | null> {
    const actual = this._usuario();
    if (!actual) return of(null);
    return this.usuarioService.obtener(actual.idUsuario).pipe(
      map((usuario) => (usuario.activo ? usuario : null)),
      catchError((error: HttpErrorResponse) => (error.status === 404 ? of(null) : throwError(() => error))),
      tap((usuario) => this.guardarSesion(usuario)),
    );
  }

  // Se llama cuando el usuario edita su perfil para que el navbar muestre los datos nuevos
  actualizarSesion(usuario: Usuario): void {
    if (usuario.idUsuario === this._usuario()?.idUsuario) {
      this.guardarSesion(usuario);
    }
  }

  tieneRol(roles: NombreRol[]): boolean {
    const rol = this.rolActual();
    return rol !== null && roles.includes(rol);
  }

  verificarPassword(password: string): Observable<boolean> {
    const usuario = this._usuario();
    return usuario ? this.credencialesValidas(usuario.nombreUsuario, password) : of(false);
  }

  // Genera un codigo de 6 digitos que en la vida real llegaria por correo
  solicitarCodigo(email: string): Observable<string> {
    return this.usuarioService.cargarUsuarios().pipe(
      map(() => {
        const usuario = this.usuarioService.buscarPorEmail(email);
        if (!usuario) {
          throw new Error('Error: No existe una cuenta asociada a ese correo.');
        }
        if (!usuario.activo) {
          throw new Error('Cuenta desactivada: Contacta al administrador del foro.');
        }
        const aleatorio = crypto.getRandomValues(new Uint32Array(1))[0];
        const codigo = String(100000 + (aleatorio % 900000));
        this.codigosRecuperacion.set(usuario.email, codigo);
        return codigo;
      }),
    );
  }

  restablecerPassword(email: string, codigo: string, nuevaPassword: string): Observable<void> {
    const usuario = this.usuarioService.buscarPorEmail(email);
    if (!usuario || this.codigosRecuperacion.get(usuario.email) !== codigo.trim()) {
      return throwError(() => new Error('Error: El código ingresado no es válido.'));
    }
    // Si el login funciona con la nueva contrasena significa que es la misma de antes
    return this.credencialesValidas(usuario.nombreUsuario, nuevaPassword).pipe(
      switchMap((esLaMisma) =>
        esLaMisma
          ? throwError(() => new Error('Error: La nueva contraseña debe ser distinta a la anterior.'))
          : this.usuarioService.actualizar(usuario, { password: nuevaPassword }),
      ),
      tap(() => this.codigosRecuperacion.delete(usuario.email)),
      map(() => undefined),
    );
  }

  private credencialesValidas(nombreUsuario: string, password: string): Observable<boolean> {
    return this.http.post<LoginResponse>(this.urlLogin, { usuario: nombreUsuario, password }).pipe(
      map(() => true),
      catchError((error: HttpErrorResponse) => (error.status === 401 ? of(false) : throwError(() => error))),
    );
  }

  private leerSesionGuardada(): Usuario | null {
    try {
      const valor = localStorage.getItem(CLAVE_SESION);
      if (!valor) return null;
      const usuario = JSON.parse(valor) as Usuario;
      return { ...usuario, fechaRegistro: new Date(usuario.fechaRegistro) };
    } catch {
      return null;
    }
  }

  private guardarSesion(usuario: Usuario | null): void {
    this._usuario.set(usuario);
    try {
      if (usuario) {
        localStorage.setItem(CLAVE_SESION, JSON.stringify(usuario));
      } else {
        localStorage.removeItem(CLAVE_SESION);
      }
    } catch {
      // Si el navegador bloquea el storage la sesion solo dura hasta recargar
    }
  }
}
