package com.duoc.foro.service;

import com.duoc.foro.client.UsuarioClient;
import com.duoc.foro.dto.TemaDTO;
import com.duoc.foro.dto.TemaDetalle;
import com.duoc.foro.dto.TemaRequest;
import com.duoc.foro.dto.UsuarioRemoto;
import com.duoc.foro.exception.AccesoDenegadoException;
import com.duoc.foro.exception.RecursoNoEncontradoException;
import com.duoc.foro.exception.ReglaNegocioException;
import com.duoc.foro.mapper.CategoriaMapper;
import com.duoc.foro.mapper.ComentarioMapper;
import com.duoc.foro.mapper.TemaMapper;
import com.duoc.foro.model.Categoria;
import com.duoc.foro.model.Comentario;
import com.duoc.foro.model.EstadoContenido;
import com.duoc.foro.model.Tema;
import com.duoc.foro.repository.CategoriaRepository;
import com.duoc.foro.repository.ComentarioRepository;
import com.duoc.foro.repository.TemaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TemaServiceImplTest {

    @Mock
    private TemaRepository temaRepository;
    @Mock
    private ComentarioRepository comentarioRepository;
    @Mock
    private CategoriaRepository categoriaRepository;
    @Mock
    private UsuarioClient usuarioClient;

    private TemaServiceImpl servicio;

    @BeforeEach
    void preparar() {
        servicio = new TemaServiceImpl(temaRepository, comentarioRepository, categoriaRepository,
                new TemaMapper(new CategoriaMapper()), new ComentarioMapper(), usuarioClient);
    }

    private Categoria categoria() {
        return Categoria.builder().id(1L).nombre("Tecnología").build();
    }

    private Tema tema(Long id, Long idUsuario, EstadoContenido estado) {
        return Tema.builder().id(id).titulo("Titulo").contenido("c").categoria(categoria())
                .idUsuario(idUsuario).estado(estado).visitas(0).build();
    }

    @Test
    void listaActivosYBaneados() {
        when(temaRepository.findByEstadoOrderByFechaCreacionDesc(EstadoContenido.ACTIVO))
                .thenReturn(List.of(tema(1L, 3L, EstadoContenido.ACTIVO)));
        when(temaRepository.findByEstadoOrderByFechaCreacionDesc(EstadoContenido.BANEADO))
                .thenReturn(List.of());
        assertEquals(1, servicio.listarActivos().size());
        assertEquals(0, servicio.listarBaneados().size());
    }

    @Test
    void verDetalleSumaVisitaYTraeComentarios() {
        Tema tema = tema(1L, 3L, EstadoContenido.ACTIVO);
        Comentario comentario = Comentario.builder().id(1L).tema(tema).idUsuario(4L).contenido("hola")
                .estado(EstadoContenido.ACTIVO).build();
        when(temaRepository.findById(1L)).thenReturn(Optional.of(tema));
        when(comentarioRepository.findByTema_IdAndEstadoOrderByFechaAsc(1L, EstadoContenido.ACTIVO))
                .thenReturn(List.of(comentario));
        TemaDetalle detalle = servicio.verDetalle(1L);
        assertEquals(1, detalle.tema().getVisitas());
        assertEquals(1, detalle.totalComentarios());
    }

    @Test
    void verDetalleDeTemaBaneadoEstaProhibido() {
        when(temaRepository.findById(1L)).thenReturn(Optional.of(tema(1L, 3L, EstadoContenido.BANEADO)));
        assertThrows(AccesoDenegadoException.class, () -> servicio.verDetalle(1L));
    }

    @Test
    void verDetalleInexistenteFalla() {
        when(temaRepository.findById(1L)).thenReturn(Optional.empty());
        assertThrows(RecursoNoEncontradoException.class, () -> servicio.verDetalle(1L));
    }

    @Test
    void buscaPorCategoriaExistente() {
        when(categoriaRepository.findById(1L)).thenReturn(Optional.of(categoria()));
        when(temaRepository.findByCategoria_IdAndEstadoOrderByFechaCreacionDesc(1L, EstadoContenido.ACTIVO))
                .thenReturn(List.of(tema(1L, 3L, EstadoContenido.ACTIVO)));
        assertEquals(1, servicio.buscarPorCategoria(1L).size());
    }

    @Test
    void buscaPorCategoriaInexistenteFalla() {
        when(categoriaRepository.findById(1L)).thenReturn(Optional.empty());
        assertThrows(RecursoNoEncontradoException.class, () -> servicio.buscarPorCategoria(1L));
    }

    @Test
    void buscaPorTextoUsuarioYPopulares() {
        Tema activo = tema(1L, 3L, EstadoContenido.ACTIVO);
        when(temaRepository.buscarPorTexto("java", EstadoContenido.ACTIVO)).thenReturn(List.of(activo));
        when(temaRepository.findByIdUsuarioOrderByFechaCreacionDesc(3L)).thenReturn(List.of(activo));
        when(temaRepository.findTop5ByEstadoOrderByVisitasDesc(EstadoContenido.ACTIVO)).thenReturn(List.of(activo));
        assertEquals(1, servicio.buscarPorTexto("java").size());
        assertEquals(1, servicio.buscarPorUsuario(3L).size());
        assertEquals(1, servicio.populares().size());
    }

    @Test
    void publicaValidandoAlUsuario() {
        when(usuarioClient.validarUsuarioActivo(3L)).thenReturn(new UsuarioRemoto(3L, "u", true));
        when(categoriaRepository.findById(1L)).thenReturn(Optional.of(categoria()));
        when(temaRepository.save(any(Tema.class))).thenAnswer(inv -> {
            Tema t = inv.getArgument(0);
            t.setId(7L);
            return t;
        });
        TemaDTO dto = servicio.publicar(new TemaRequest("Titulo nuevo", "contenido", 1L, 3L));
        assertEquals(7L, dto.getId());
    }

    @Test
    void noPublicaConUsuarioInvalido() {
        when(usuarioClient.validarUsuarioActivo(3L)).thenThrow(new ReglaNegocioException("no existe"));
        assertThrows(ReglaNegocioException.class,
                () -> servicio.publicar(new TemaRequest("Titulo nuevo", "contenido", 1L, 3L)));
        verify(temaRepository, never()).save(any());
    }

    @Test
    void noPublicaConCategoriaInexistente() {
        when(categoriaRepository.findById(1L)).thenReturn(Optional.empty());
        assertThrows(RecursoNoEncontradoException.class,
                () -> servicio.publicar(new TemaRequest("Titulo nuevo", "contenido", 1L, 3L)));
    }

    @Test
    void actualizaElAutor() {
        Tema existente = tema(1L, 3L, EstadoContenido.ACTIVO);
        when(temaRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(categoriaRepository.findById(1L)).thenReturn(Optional.of(categoria()));
        when(temaRepository.save(existente)).thenReturn(existente);
        TemaDTO dto = servicio.actualizar(1L, new TemaRequest("Otro titulo", "otro", 1L, 3L));
        assertEquals("Otro titulo", dto.getTitulo());
    }

    @Test
    void noActualizaOtroUsuario() {
        when(temaRepository.findById(1L)).thenReturn(Optional.of(tema(1L, 3L, EstadoContenido.ACTIVO)));
        assertThrows(AccesoDenegadoException.class,
                () -> servicio.actualizar(1L, new TemaRequest("Otro titulo", "otro", 1L, 4L)));
    }

    @Test
    void eliminaTemaYSusComentarios() {
        Tema existente = tema(1L, 3L, EstadoContenido.ACTIVO);
        when(temaRepository.findById(1L)).thenReturn(Optional.of(existente));
        servicio.eliminar(1L);
        verify(comentarioRepository).deleteByTema_Id(1L);
        verify(temaRepository).delete(existente);
    }

    @Test
    void eliminarInexistenteFalla() {
        when(temaRepository.findById(1L)).thenReturn(Optional.empty());
        assertThrows(RecursoNoEncontradoException.class, () -> servicio.eliminar(1L));
        verify(comentarioRepository, never()).deleteByTema_Id(any());
    }

    @Test
    void cambiaElEstado() {
        Tema existente = tema(1L, 3L, EstadoContenido.ACTIVO);
        when(temaRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(temaRepository.save(existente)).thenReturn(existente);
        assertEquals(EstadoContenido.BANEADO, servicio.cambiarEstado(1L, EstadoContenido.BANEADO).getEstado());
    }
}
