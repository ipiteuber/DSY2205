package com.duoc.foro.mapper;

import com.duoc.foro.dto.CategoriaDTO;
import com.duoc.foro.dto.ComentarioDTO;
import com.duoc.foro.dto.ComentarioRequest;
import com.duoc.foro.dto.TemaDTO;
import com.duoc.foro.dto.TemaRequest;
import com.duoc.foro.model.Categoria;
import com.duoc.foro.model.Comentario;
import com.duoc.foro.model.EstadoContenido;
import com.duoc.foro.model.Tema;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class MapperTest {

    private final CategoriaMapper categoriaMapper = new CategoriaMapper();
    private final TemaMapper temaMapper = new TemaMapper(categoriaMapper);
    private final ComentarioMapper comentarioMapper = new ComentarioMapper();

    private Categoria categoria() {
        return Categoria.builder().id(1L).nombre("Tecnología").descripcion("Gadgets").build();
    }

    @Test
    void categoriaIdaYVuelta() {
        CategoriaDTO dto = categoriaMapper.aDto(categoria());
        assertEquals(1L, dto.getId());
        assertEquals("Tecnología", dto.getNombre());

        Categoria entidad = categoriaMapper.aEntidad(dto);
        assertNull(entidad.getId());
        assertEquals("Gadgets", entidad.getDescripcion());
    }

    @Test
    void categoriaActualizaNombreYDescripcion() {
        Categoria existente = categoria();
        categoriaMapper.actualizar(existente, CategoriaDTO.builder().nombre("Juegos").descripcion("Consolas").build());
        assertEquals("Juegos", existente.getNombre());
        assertEquals("Consolas", existente.getDescripcion());
    }

    @Test
    void temaAEntidadNoCopiaEstadoNiVisitas() {
        Tema tema = temaMapper.aEntidad(new TemaRequest("Titulo largo", "Contenido", 1L, 7L), categoria());
        assertEquals("Titulo largo", tema.getTitulo());
        assertEquals(7L, tema.getIdUsuario());
        assertNull(tema.getEstado());
        assertNull(tema.getVisitas());
    }

    @Test
    void temaADtoIncluyeCategoria() {
        LocalDateTime fecha = LocalDateTime.of(2026, 1, 2, 3, 4);
        Tema tema = Tema.builder().id(5L).titulo("T").contenido("C").categoria(categoria()).idUsuario(2L)
                .fechaCreacion(fecha).estado(EstadoContenido.BANEADO).visitas(9).build();
        TemaDTO dto = temaMapper.aDto(tema);
        assertEquals(5L, dto.getId());
        assertEquals("Tecnología", dto.getCategoria().getNombre());
        assertEquals(EstadoContenido.BANEADO, dto.getEstado());
        assertEquals(9, dto.getVisitas());
        assertEquals(fecha, dto.getFechaCreacion());
    }

    @Test
    void temaActualizaSoloCamposEditables() {
        Tema tema = Tema.builder().titulo("viejo").contenido("viejo").idUsuario(2L).build();
        Categoria nueva = Categoria.builder().id(2L).nombre("Otra").build();
        temaMapper.actualizar(tema, new TemaRequest("Nuevo titulo", "Nuevo", 2L, 99L), nueva);
        assertEquals("Nuevo titulo", tema.getTitulo());
        assertEquals(nueva, tema.getCategoria());
        assertEquals(2L, tema.getIdUsuario());
    }

    @Test
    void comentarioIdaYVuelta() {
        Tema tema = Tema.builder().id(5L).build();
        Comentario comentario = comentarioMapper.aEntidad(new ComentarioRequest("Hola", 3L), tema);
        assertEquals(3L, comentario.getIdUsuario());
        assertEquals(tema, comentario.getTema());

        comentario.setId(8L);
        comentario.setEstado(EstadoContenido.ACTIVO);
        ComentarioDTO dto = comentarioMapper.aDto(comentario);
        assertEquals(8L, dto.getId());
        assertEquals(5L, dto.getIdTema());
        assertEquals("Hola", dto.getContenido());
    }
}
