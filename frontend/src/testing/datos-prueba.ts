import { CategoriaApi } from '../app/models/categoria.model';
import { ComentarioApi } from '../app/models/comentario.model';
import { ModeracionApi } from '../app/models/moderacion.model';
import { NormaApi } from '../app/models/norma.model';
import { RolApi } from '../app/models/rol.model';
import { TemaApi } from '../app/models/tema.model';
import { Usuario, UsuarioApi } from '../app/models/usuario.model';
import { environment } from '../environments/environment';

// Respuestas de ejemplo de los microservicios para usar en las pruebas unitarias
export const URL_USUARIOS = environment.apiUsuarios;
export const URL_FORO = environment.apiForo;
export const URL_MODERACION = environment.apiModeracion;

export const ROLES_API: RolApi[] = [
  { id: 1, nombre: 'ADMIN', descripcion: 'Administra el foro' },
  { id: 2, nombre: 'MODERADOR', descripcion: 'Banea contenido' },
  { id: 3, nombre: 'USUARIO', descripcion: 'Publica y comenta' },
];

export const USUARIOS_API: UsuarioApi[] = [
  { id: 1, nombreUsuario: 'admin', email: 'admin@foroduoc.cl', nombreCompleto: 'Administrador del Foro', rol: ROLES_API[0], activo: true, fechaRegistro: '2026-03-01T10:00:00' },
  { id: 2, nombreUsuario: 'mod_camila', email: 'camila.rojas@foroduoc.cl', nombreCompleto: 'Camila Rojas', rol: ROLES_API[1], activo: true, fechaRegistro: '2026-03-02T10:00:00' },
  { id: 3, nombreUsuario: 'juanito_dev', email: 'juan.perez@foroduoc.cl', nombreCompleto: 'Juan Pérez', rol: ROLES_API[2], activo: true, fechaRegistro: '2026-03-03T10:00:00' },
  { id: 4, nombreUsuario: 'vale_gamer', email: 'valentina.soto@foroduoc.cl', nombreCompleto: 'Valentina Soto', rol: ROLES_API[2], activo: false, fechaRegistro: '2026-03-04T10:00:00' },
];

export const CATEGORIAS_API: CategoriaApi[] = [
  { id: 1, nombre: 'Tecnología', descripcion: 'Programación y hardware' },
  { id: 2, nombre: 'Videojuegos', descripcion: 'Juegos de PC y consolas' },
  { id: 9, nombre: 'Nueva', descripcion: 'Categoría sin imagen propia' },
];

export const TEMAS_API: TemaApi[] = [
  { id: 1, titulo: '¿Qué lenguaje aprender primero?', contenido: 'Estoy entre Python y Java para partir.', categoria: CATEGORIAS_API[0], idUsuario: 3, fechaCreacion: '2026-11-01T10:00:00', estado: 'ACTIVO', visitas: 12 },
  { id: 2, titulo: 'Mejores juegos indie', contenido: 'Recomienden juegos indie que valgan la pena.', categoria: CATEGORIAS_API[1], idUsuario: 2, fechaCreacion: '2026-11-05T10:00:00', estado: 'ACTIVO', visitas: 30 },
];

export const TEMAS_BANEADOS_API: TemaApi[] = [
  { id: 3, titulo: 'Vendo cuentas baratas', contenido: 'Contenido de spam para probar la moderación.', categoria: CATEGORIAS_API[1], idUsuario: 4, fechaCreacion: '2026-11-03T10:00:00', estado: 'BANEADO', visitas: 2 },
];

export const COMENTARIOS_API: ComentarioApi[] = [
  { id: 1, idTema: 1, idUsuario: 2, contenido: 'Python es más amigable para empezar.', fecha: '2026-11-02T10:00:00', estado: 'ACTIVO' },
  { id: 2, idTema: 1, idUsuario: 3, contenido: 'Gracias por el consejo.', fecha: '2026-11-02T12:00:00', estado: 'ACTIVO' },
  { id: 3, idTema: 2, idUsuario: 4, contenido: 'Comentario ofensivo de prueba.', fecha: '2026-11-06T10:00:00', estado: 'BANEADO' },
];

export const NORMAS_API: NormaApi[] = [
  { id: 1, titulo: 'Respeto', descripcion: 'No se permiten insultos.' },
  { id: 2, titulo: 'Sin spam', descripcion: 'No se permite publicidad.' },
];

export const MODERACIONES_API: ModeracionApi[] = [
  { id: 1, tipoContenido: 'TEMA', idContenido: 3, idModerador: 2, accion: 'BANEAR', norma: NORMAS_API[1], motivo: 'Publicidad de cuentas', fecha: '2026-11-04T10:00:00' },
  { id: 2, tipoContenido: 'COMENTARIO', idContenido: 3, idModerador: 1, accion: 'BANEAR', norma: NORMAS_API[0], motivo: 'Lenguaje ofensivo', fecha: '2026-11-07T10:00:00' },
  { id: 3, tipoContenido: 'COMENTARIO', idContenido: 99, idModerador: 1, accion: 'RESTAURAR', norma: null, motivo: 'Revisado', fecha: '2026-11-08T10:00:00' },
];

// Usuario ya convertido al modelo del frontend, para dejar una sesion iniciada
export function usuarioSesion(idUsuario: number): Usuario {
  const api = USUARIOS_API.find((u) => u.id === idUsuario)!;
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

// Deja guardada la sesion en localStorage antes de crear el AuthService
export function iniciarSesionComo(idUsuario: number | null): void {
  if (idUsuario === null) {
    localStorage.removeItem('foroduoc.sesion');
  } else {
    localStorage.setItem('foroduoc.sesion', JSON.stringify(usuarioSesion(idUsuario)));
  }
}
