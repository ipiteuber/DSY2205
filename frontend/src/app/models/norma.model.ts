// Norma de convivencia que se usa al banear contenido
export interface Norma {
  idNorma: number;
  titulo: string;
  descripcion: string;
}

// Norma tal como la devuelve ms-moderacion
export interface NormaApi {
  id: number;
  titulo: string;
  descripcion: string;
}
