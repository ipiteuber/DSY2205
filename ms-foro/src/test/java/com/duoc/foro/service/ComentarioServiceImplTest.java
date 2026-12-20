package com.duoc.foro.service;

import com.duoc.foro.client.UsuarioClient;
import com.duoc.foro.dto.ComentarioDTO;
import com.duoc.foro.dto.ComentarioRequest;
import com.duoc.foro.dto.UsuarioRemoto;
import com.duoc.foro.exception.AccesoDenegadoException;
import com.duoc.foro.exception.RecursoNoEncontradoException;
import com.duoc.foro.exception.ReglaNegocioException;
import com.duoc.foro.exception.ServicioNoDisponibleException;
import com.duoc.foro.mapper.ComentarioMapper;
import com.duoc.foro.model.Comentario;
import com.duoc.foro.model.EstadoContenido;
import com.duoc.foro.model.Tema;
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
class ComentarioServiceImplTest {

    @Mock
    private ComentarioRepository comentarioRepository;
    @Mock
    private TemaRepository temaRepository;
    @Mock
    private UsuarioClient usuarioClient;

    private ComentarioServiceImpl servicio;

    @BeforeEach
    void preparar() {
        servicio = new ComentarioServiceImpl(comentarioRepository, temaRepository, new ComentarioMapper(), usuarioClient);
    }

    private Tema tema(EstadoContenido estado) {
        return Tema.builder().id(1L).estado(estado).build();
    }

    private Comentario comentario(Long id, Long idUsuario) {
        return Comentario.builder().id(id).tema(tema(EstadoContenido.ACTIVO)).idUsuario(idUsuario)
                .contenido("texto").estado(EstadoContenido.ACTIVO).build();
    }

    @Test
    void listaTodosLosComentarios() {
        when(comentarioRepository.findAll()).thenReturn(List.of(comentario(1L, 3L), comentario(2L, 4L)));
        assertEquals(2, servicio.listar().size());
    }

    @Test
    void listaSoloBaneados() {
        when(comentarioRepository.findByEstadoOrderByFechaDesc(EstadoContenido.BANEADO))
                .thenReturn(List.of(comentario(1L, 3L)));
        assertEquals(1, servicio.listarBaneados().size());
    }

    @Test
    void buscaPorId() {
        when(comentarioRepository.findById(1L)).thenReturn(Optional.of(comentario(1L, 3L)));
        assertEquals(3L, servicio.buscarPorId(1L).getIdUsuario());
    }

    @Test
    void buscarPorIdInexistenteFalla() {
        when(comentarioRepository.findById(1L)).thenReturn(Optional.empty());
        assertThrows(RecursoNoEncontradoException.class, () -> servicio.buscarPorId(1L));
    }

    @Test
    void listaPorTemaExistente() {
        when(temaRepository.findById(1L)).thenReturn(Optional.of(tema(EstadoContenido.ACTIVO)));
        when(comentarioRepository.findByTema_IdAndEstadoOrderByFechaAsc(1L, EstadoContenido.ACTIVO))
                .thenReturn(List.of(comentario(1L, 3L)));
        assertEquals(1, servicio.listarPorTema(1L).size());
    }

    @Test
    void listaPorTemaInexistenteFalla() {
        when(temaRepository.findById(1L)).thenReturn(Optional.empty());
        assertThrows(RecursoNoEncontradoException.class, () -> servicio.listarPorTema(1L));
    }

    @Test
    void buscaPorUsuario() {
        when(comentarioRepository.findByIdUsuarioOrderByFechaDesc(3L)).thenReturn(List.of(comentario(1L, 3L)));
        assertEquals(1, servicio.buscarPorUsuario(3L).size());
    }

    @Test
    void comentaUnTemaActivo() {
        Tema tema = tema(EstadoContenido.ACTIVO);
        when(temaRepository.findById(1L)).thenReturn(Optional.of(tema));
        when(usuarioClient.validarUsuarioActivo(3L)).thenReturn(new UsuarioRemoto(3L, "u", true));
        when(comentarioRepository.save(any(Comentario.class))).thenAnswer(inv -> {
            Comentario c = inv.getArgument(0);
            c.setId(10L);
            return c;
        });
        ComentarioDTO dto = servicio.comentar(1L, new ComentarioRequest("Buen tema", 3L));
        assertEquals(10L, dto.getId());
        assertEquals("Buen tema", dto.getContenido());
    }

    @Test
    void noComentaTemaBaneado() {
        when(temaRepository.findById(1L)).thenReturn(Optional.of(tema(EstadoContenido.BANEADO)));
        assertThrows(ReglaNegocioException.class, () -> servicio.comentar(1L, new ComentarioRequest("x", 3L)));
        verify(comentarioRepository, never()).save(any());
    }

    @Test
    void noComentaTemaInexistente() {
        when(temaRepository.findById(1L)).thenReturn(Optional.empty());
        assertThrows(RecursoNoEncontradoException.class, () -> servicio.comentar(1L, new ComentarioRequest("x", 3L)));
    }

    @Test
    void noGuardaSiMsUsuariosNoResponde() {
        when(temaRepository.findById(1L)).thenReturn(Optional.of(tema(EstadoContenido.ACTIVO)));
        when(usuarioClient.validarUsuarioActivo(3L)).thenThrow(new ServicioNoDisponibleException("caido"));
        assertThrows(ServicioNoDisponibleException.class, () -> servicio.comentar(1L, new ComentarioRequest("x", 3L)));
        verify(comentarioRepository, never()).save(any());
    }

    @Test
    void actualizaElAutor() {
        Comentario existente = comentario(1L, 3L);
        when(comentarioRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(comentarioRepository.save(existente)).thenReturn(existente);
        ComentarioDTO dto = servicio.actualizar(1L, new ComentarioRequest("editado", 3L));
        assertEquals("editado", dto.getContenido());
    }

    @Test
    void noActualizaOtroUsuario() {
        when(comentarioRepository.findById(1L)).thenReturn(Optional.of(comentario(1L, 3L)));
        assertThrows(AccesoDenegadoException.class, () -> servicio.actualizar(1L, new ComentarioRequest("x", 4L)));
        verify(comentarioRepository, never()).save(any());
    }

    @Test
    void eliminaComentarioExistente() {
        Comentario existente = comentario(1L, 3L);
        when(comentarioRepository.findById(1L)).thenReturn(Optional.of(existente));
        servicio.eliminar(1L);
        verify(comentarioRepository).delete(existente);
    }

    @Test
    void eliminarInexistenteFalla() {
        when(comentarioRepository.findById(1L)).thenReturn(Optional.empty());
        assertThrows(RecursoNoEncontradoException.class, () -> servicio.eliminar(1L));
    }

    @Test
    void cambiaElEstado() {
        Comentario existente = comentario(1L, 3L);
        when(comentarioRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(comentarioRepository.save(existente)).thenReturn(existente);
        assertEquals(EstadoContenido.BANEADO, servicio.cambiarEstado(1L, EstadoContenido.BANEADO).getEstado());
    }
}
