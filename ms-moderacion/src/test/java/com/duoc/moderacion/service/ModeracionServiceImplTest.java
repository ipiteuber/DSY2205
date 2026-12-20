package com.duoc.moderacion.service;

import com.duoc.moderacion.client.ForoClient;
import com.duoc.moderacion.client.UsuarioClient;
import com.duoc.moderacion.dto.ModeracionDTO;
import com.duoc.moderacion.dto.ModeracionRequest;
import com.duoc.moderacion.dto.ModeracionesPorNorma;
import com.duoc.moderacion.dto.UsuarioRemoto;
import com.duoc.moderacion.exception.AccesoDenegadoException;
import com.duoc.moderacion.exception.RecursoNoEncontradoException;
import com.duoc.moderacion.exception.ReglaNegocioException;
import com.duoc.moderacion.exception.ServicioNoDisponibleException;
import com.duoc.moderacion.mapper.ModeracionMapper;
import com.duoc.moderacion.mapper.NormaMapper;
import com.duoc.moderacion.model.AccionModeracion;
import com.duoc.moderacion.model.Moderacion;
import com.duoc.moderacion.model.Norma;
import com.duoc.moderacion.model.TipoContenido;
import com.duoc.moderacion.repository.ModeracionRepository;
import com.duoc.moderacion.repository.NormaRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ModeracionServiceImplTest {

    @Mock
    private ModeracionRepository moderacionRepository;

    @Mock
    private NormaRepository normaRepository;

    @Mock
    private UsuarioClient usuarioClient;

    @Mock
    private ForoClient foroClient;

    private ModeracionServiceImpl servicio;

    @BeforeEach
    void preparar() {
        servicio = new ModeracionServiceImpl(moderacionRepository, normaRepository,
                new ModeracionMapper(new NormaMapper()), usuarioClient, foroClient);
    }

    private void usuarioConRol(Long id, String rol, boolean activo) {
        when(usuarioClient.obtenerUsuario(id))
                .thenReturn(new UsuarioRemoto(id, "usuario" + id, activo, new UsuarioRemoto.RolRemoto(1L, rol)));
    }

    private Norma norma() {
        return Norma.builder().id(1L).titulo("Spam").descripcion("Sin spam").build();
    }

    private Moderacion moderacion(Long id) {
        return Moderacion.builder().id(id).tipoContenido(TipoContenido.TEMA).idContenido(5L).idModerador(2L)
                .accion(AccionModeracion.BANEAR).norma(norma()).motivo("Spam").build();
    }

    private void guardarDevolviendoLoMismo() {
        when(moderacionRepository.save(any(Moderacion.class))).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void listaModeracionesDelMasNuevoAlMasAntiguo() {
        when(moderacionRepository.findAllByOrderByFechaDesc()).thenReturn(List.of(moderacion(2L), moderacion(1L)));

        List<ModeracionDTO> lista = servicio.listar();

        assertEquals(List.of(2L, 1L), lista.stream().map(ModeracionDTO::getId).toList());
    }

    @Test
    void buscaModeracionPorId() {
        when(moderacionRepository.findById(3L)).thenReturn(Optional.of(moderacion(3L)));

        ModeracionDTO dto = servicio.buscarPorId(3L);

        assertEquals(3L, dto.getId());
        assertEquals("Spam", dto.getNorma().getTitulo());
    }

    @Test
    void buscarModeracionInexistenteLanzaNoEncontrado() {
        when(moderacionRepository.findById(3L)).thenReturn(Optional.empty());

        RecursoNoEncontradoException ex = assertThrows(RecursoNoEncontradoException.class, () -> servicio.buscarPorId(3L));
        assertTrue(ex.getMessage().contains("3"));
    }

    @Test
    void buscaPorModerador() {
        when(moderacionRepository.findByIdModeradorOrderByFechaDesc(2L)).thenReturn(List.of(moderacion(1L)));

        assertEquals(1, servicio.buscarPorModerador(2L).size());
    }

    @Test
    void buscaPorTipoDeContenido() {
        when(moderacionRepository.findByTipoContenidoOrderByFechaDesc(TipoContenido.TEMA))
                .thenReturn(List.of(moderacion(1L), moderacion(2L)));

        assertEquals(2, servicio.buscarPorTipo(TipoContenido.TEMA).size());
    }

    @Test
    void historialDeUnContenido() {
        when(moderacionRepository.findByTipoContenidoAndIdContenidoOrderByFechaAsc(TipoContenido.TEMA, 5L))
                .thenReturn(List.of(moderacion(1L)));

        assertEquals(5L, servicio.historialDeContenido(TipoContenido.TEMA, 5L).get(0).getIdContenido());
    }

    @Test
    void resumenPorNormaCuentaSoloBaneos() {
        List<ModeracionesPorNorma> resumen = List.of(new ModeracionesPorNorma(1L, "Spam", 3L));
        when(moderacionRepository.contarPorNorma(AccionModeracion.BANEAR)).thenReturn(resumen);

        assertEquals(resumen, servicio.resumenPorNorma());
    }

    @Test
    void moderadorBaneaTemaYAvisaAlForo() {
        usuarioConRol(2L, "MODERADOR", true);
        when(normaRepository.findById(1L)).thenReturn(Optional.of(norma()));
        guardarDevolviendoLoMismo();

        ModeracionDTO dto = servicio.banear(TipoContenido.TEMA, 5L, new ModeracionRequest(2L, 1L, "Venta de cuentas"));

        assertEquals(AccionModeracion.BANEAR, dto.getAccion());
        assertEquals("Venta de cuentas", dto.getMotivo());
        verify(foroClient).cambiarEstado(TipoContenido.TEMA, 5L, "BANEADO");
    }

    @Test
    void adminBaneaComentario() {
        usuarioConRol(1L, "ADMIN", true);
        when(normaRepository.findById(1L)).thenReturn(Optional.of(norma()));
        guardarDevolviendoLoMismo();

        servicio.banear(TipoContenido.COMENTARIO, 8L, new ModeracionRequest(1L, 1L, "Insultos"));

        verify(foroClient).cambiarEstado(TipoContenido.COMENTARIO, 8L, "BANEADO");
    }

    @Test
    void usuarioComunNoPuedeBanear() {
        usuarioConRol(3L, "USUARIO", true);

        AccesoDenegadoException ex = assertThrows(AccesoDenegadoException.class,
                () -> servicio.banear(TipoContenido.TEMA, 5L, new ModeracionRequest(3L, 1L, "No me gusta")));

        assertTrue(ex.getMessage().contains("USUARIO"));
        verifyNoInteractions(foroClient);
        verify(moderacionRepository, never()).save(any());
    }

    @Test
    void usuarioDesactivadoNoPuedeBanear() {
        usuarioConRol(2L, "MODERADOR", false);

        AccesoDenegadoException ex = assertThrows(AccesoDenegadoException.class,
                () -> servicio.banear(TipoContenido.TEMA, 5L, new ModeracionRequest(2L, 1L, "Spam")));

        assertTrue(ex.getMessage().contains("desactivado"));
    }

    @Test
    void usuarioConActivoNuloSeTrataComoDesactivado() {
        when(usuarioClient.obtenerUsuario(2L))
                .thenReturn(new UsuarioRemoto(2L, "mod", null, new UsuarioRemoto.RolRemoto(1L, "MODERADOR")));

        assertThrows(AccesoDenegadoException.class,
                () -> servicio.banear(TipoContenido.TEMA, 5L, new ModeracionRequest(2L, 1L, "Spam")));
    }

    @Test
    void usuarioSinRolNoPuedeBanear() {
        when(usuarioClient.obtenerUsuario(4L)).thenReturn(new UsuarioRemoto(4L, "sinrol", true, null));

        assertThrows(AccesoDenegadoException.class,
                () -> servicio.banear(TipoContenido.TEMA, 5L, new ModeracionRequest(4L, 1L, "Spam")));
    }

    @Test
    void banearSinNormaLanzaReglaDeNegocio() {
        usuarioConRol(1L, "ADMIN", true);

        assertThrows(ReglaNegocioException.class,
                () -> servicio.banear(TipoContenido.TEMA, 5L, new ModeracionRequest(1L, null, "Spam")));
        verifyNoInteractions(foroClient);
    }

    @Test
    void banearConNormaInexistenteLanzaNoEncontrado() {
        usuarioConRol(1L, "ADMIN", true);
        when(normaRepository.findById(77L)).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class,
                () -> servicio.banear(TipoContenido.TEMA, 5L, new ModeracionRequest(1L, 77L, "Spam")));
        verifyNoInteractions(foroClient);
    }

    @Test
    void siElForoFallaNoSeGuardaLaModeracion() {
        usuarioConRol(1L, "ADMIN", true);
        when(normaRepository.findById(1L)).thenReturn(Optional.of(norma()));
        doThrow(new ServicioNoDisponibleException("ms-foro caido"))
                .when(foroClient).cambiarEstado(TipoContenido.TEMA, 5L, "BANEADO");

        assertThrows(ServicioNoDisponibleException.class,
                () -> servicio.banear(TipoContenido.TEMA, 5L, new ModeracionRequest(1L, 1L, "Spam")));
        verify(moderacionRepository, never()).save(any());
    }

    @Test
    void siMsUsuariosNoRespondePropagaElError() {
        when(usuarioClient.obtenerUsuario(1L)).thenThrow(new ServicioNoDisponibleException("ms-usuarios caido"));

        assertThrows(ServicioNoDisponibleException.class,
                () -> servicio.banear(TipoContenido.TEMA, 5L, new ModeracionRequest(1L, 1L, "Spam")));
    }

    @Test
    void adminRestauraSinNorma() {
        usuarioConRol(1L, "ADMIN", true);
        guardarDevolviendoLoMismo();

        ModeracionDTO dto = servicio.restaurar(TipoContenido.TEMA, 5L, new ModeracionRequest(1L, null, "Apelacion aceptada"));

        assertEquals(AccionModeracion.RESTAURAR, dto.getAccion());
        assertNull(dto.getNorma());
        verify(foroClient).cambiarEstado(TipoContenido.TEMA, 5L, "ACTIVO");
        verify(normaRepository, never()).findById(any());
    }

    @Test
    void adminRestauraConNormaIndicada() {
        usuarioConRol(1L, "ADMIN", true);
        when(normaRepository.findById(1L)).thenReturn(Optional.of(norma()));
        guardarDevolviendoLoMismo();

        ModeracionDTO dto = servicio.restaurar(TipoContenido.COMENTARIO, 6L, new ModeracionRequest(1L, 1L, "Error de criterio"));

        assertEquals("Spam", dto.getNorma().getTitulo());
        verify(foroClient).cambiarEstado(TipoContenido.COMENTARIO, 6L, "ACTIVO");
    }

    @Test
    void moderadorNoPuedeRestaurar() {
        usuarioConRol(2L, "MODERADOR", true);

        assertThrows(AccesoDenegadoException.class,
                () -> servicio.restaurar(TipoContenido.TEMA, 5L, new ModeracionRequest(2L, null, "Apelacion")));
        verifyNoInteractions(foroClient);
    }

    @Test
    void actualizaMotivoYNorma() {
        Moderacion existente = moderacion(3L);
        Norma otra = Norma.builder().id(2L).titulo("Respeto").descripcion("Sin insultos").build();
        when(moderacionRepository.findById(3L)).thenReturn(Optional.of(existente));
        when(normaRepository.findById(2L)).thenReturn(Optional.of(otra));
        guardarDevolviendoLoMismo();

        ModeracionDTO dto = servicio.actualizar(3L, new ModeracionRequest(2L, 2L, "Motivo corregido"));

        assertEquals("Motivo corregido", dto.getMotivo());
        assertEquals("Respeto", dto.getNorma().getTitulo());
    }

    @Test
    void actualizarSinNormaConservaLaNormaActual() {
        when(moderacionRepository.findById(3L)).thenReturn(Optional.of(moderacion(3L)));
        guardarDevolviendoLoMismo();

        ModeracionDTO dto = servicio.actualizar(3L, new ModeracionRequest(2L, null, "Solo motivo"));

        assertEquals("Solo motivo", dto.getMotivo());
        assertEquals("Spam", dto.getNorma().getTitulo());
        verify(normaRepository, never()).findById(any());
    }

    @Test
    void actualizarModeracionInexistenteLanzaNoEncontrado() {
        when(moderacionRepository.findById(3L)).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class,
                () -> servicio.actualizar(3L, new ModeracionRequest(2L, null, "x")));
    }

    @Test
    void eliminaModeracionExistente() {
        Moderacion existente = moderacion(3L);
        when(moderacionRepository.findById(3L)).thenReturn(Optional.of(existente));

        servicio.eliminar(3L);

        ArgumentCaptor<Moderacion> borrada = ArgumentCaptor.forClass(Moderacion.class);
        verify(moderacionRepository).delete(borrada.capture());
        assertEquals(3L, borrada.getValue().getId());
    }

    @Test
    void eliminarModeracionInexistenteLanzaNoEncontrado() {
        when(moderacionRepository.findById(3L)).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class, () -> servicio.eliminar(3L));
        verify(moderacionRepository, never()).delete(any());
    }
}
