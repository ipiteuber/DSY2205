import { NombreRol, RolApi } from './rol.model';

// Usuario registrado en el foro (la contrasena nunca llega al frontend)
export interface Usuario {
  idUsuario: number;
  nombreUsuario: string;
  email: string;
  nombreCompleto: string;
  idRol: number;
  rol: NombreRol;
  activo: boolean;
  fechaRegistro: Date;
}

// Usuario tal como lo devuelve ms-usuarios
export interface UsuarioApi {
  id: number;
  nombreUsuario: string;
  email: string;
  nombreCompleto: string;
  rol: RolApi;
  activo: boolean;
  fechaRegistro: string;
}

// Cuerpo del POST y PUT de /api/usuarios. En el PUT la password puede ir vacia.
export interface UsuarioRequest {
  nombreUsuario: string;
  email: string;
  password: string | null;
  nombreCompleto: string;
  idRol: number;
  activo: boolean;
}
