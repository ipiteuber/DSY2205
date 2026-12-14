import { HttpTestingController } from '@angular/common/http/testing';
import {
  CATEGORIAS_API,
  COMENTARIOS_API,
  MODERACIONES_API,
  NORMAS_API,
  ROLES_API,
  TEMAS_API,
  TEMAS_BANEADOS_API,
  URL_FORO,
  URL_MODERACION,
  URL_USUARIOS,
  USUARIOS_API,
} from './datos-prueba';

// Responde las peticiones GET que hacen las paginas al cargarse
export function responderForo(http: HttpTestingController): void {
  http.expectOne(`${URL_FORO}/categorias`).flush(CATEGORIAS_API);
  http.expectOne(`${URL_FORO}/temas`).flush(TEMAS_API);
  http.expectOne(`${URL_FORO}/temas/baneados`).flush(TEMAS_BANEADOS_API);
  http.expectOne(`${URL_FORO}/comentarios`).flush(COMENTARIOS_API);
}

export function responderUsuarios(http: HttpTestingController): void {
  http.expectOne(`${URL_USUARIOS}/usuarios`).flush(USUARIOS_API);
}

export function responderRoles(http: HttpTestingController): void {
  http.expectOne(`${URL_USUARIOS}/roles`).flush(ROLES_API);
}

export function responderNormas(http: HttpTestingController): void {
  http.expectOne(`${URL_MODERACION}/normas`).flush(NORMAS_API);
}

export function responderHistorial(http: HttpTestingController): void {
  http.expectOne(`${URL_MODERACION}/moderacion`).flush(MODERACIONES_API);
}

// Simula que el microservicio esta apagado (status 0)
export const SIN_CONEXION = new ProgressEvent('error');
