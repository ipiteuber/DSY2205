import { CategoriaApi } from './categoria.model';
import { ComentarioApi } from './comentario.model';

// Tema publicado dentro de una categoria
export type EstadoContenido = 'ACTIVO' | 'BANEADO';

export interface Tema {
  idTema: number;
  titulo: string;
  contenido: string;
  idCategoria: number;
  idUsuario: number;
  fechaCreacion: Date;
  estado: EstadoContenido;
  visitas: number;
}

// Tema tal como lo devuelve ms-foro
export interface TemaApi {
  id: number;
  titulo: string;
  contenido: string;
  categoria: CategoriaApi;
  idUsuario: number;
  fechaCreacion: string;
  estado: EstadoContenido;
  visitas: number;
}

// Respuesta de GET /api/temas/{id}: El tema y sus comentarios activos
export interface TemaDetalleApi {
  tema: TemaApi;
  totalComentarios: number;
  comentarios: ComentarioApi[];
}
