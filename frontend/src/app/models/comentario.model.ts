import { EstadoContenido } from './tema.model';

// Comentario de un usuario en un tema
export interface Comentario {
  idComentario: number;
  idTema: number;
  idUsuario: number;
  contenido: string;
  fecha: Date;
  estado: EstadoContenido;
}

// Comentario tal como lo devuelve ms-foro
export interface ComentarioApi {
  id: number;
  idTema: number;
  idUsuario: number;
  contenido: string;
  fecha: string;
  estado: EstadoContenido;
}
