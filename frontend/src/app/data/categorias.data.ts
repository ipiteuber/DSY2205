// Imagen y color de cada categoria. Son solo para la vista: Los datos de la categoria vienen de ms-foro
export interface EstiloCategoria {
  imagen: string;
  color: string;
}

export const ESTILOS_CATEGORIA: Record<number, EstiloCategoria> = {
  1: { imagen: 'img/categorias/tecnologia.svg', color: '#3B5BDB' },
  2: { imagen: 'img/categorias/videojuegos.svg', color: '#7048E8' },
  3: { imagen: 'img/categorias/musica.svg', color: '#D6336C' },
  4: { imagen: 'img/categorias/cine.svg', color: '#E8590C' },
  5: { imagen: 'img/categorias/deportes.svg', color: '#2B8A3E' },
  6: { imagen: 'img/categorias/cocina.svg', color: '#C2850C' },
};

// Para categorias nuevas creadas desde la API
export const ESTILO_POR_DEFECTO: EstiloCategoria = { imagen: 'logo.svg', color: '#1B2366' };
