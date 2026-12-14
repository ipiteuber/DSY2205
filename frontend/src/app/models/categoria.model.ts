// Categoria del foro, la imagen y el color son solo para la vista
export interface Categoria {
  idCategoria: number;
  nombre: string;
  descripcion: string;
  imagen: string;
  color: string;
}

// Categoria tal como la devuelve ms-foro
export interface CategoriaApi {
  id: number;
  nombre: string;
  descripcion: string;
}
