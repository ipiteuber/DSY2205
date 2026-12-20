package com.duoc.usuarios.service;

import com.duoc.usuarios.dto.LoginRequest;
import com.duoc.usuarios.dto.LoginResponse;
import com.duoc.usuarios.dto.UsuarioDTO;
import com.duoc.usuarios.dto.UsuarioRequest;
import com.duoc.usuarios.dto.UsuariosPorRol;
import com.duoc.usuarios.exception.AccesoDenegadoException;
import com.duoc.usuarios.exception.ConflictoException;
import com.duoc.usuarios.exception.CredencialesInvalidasException;
import com.duoc.usuarios.exception.RecursoNoEncontradoException;
import com.duoc.usuarios.exception.ReglaNegocioException;
import com.duoc.usuarios.mapper.RolMapper;
import com.duoc.usuarios.mapper.UsuarioMapper;
import com.duoc.usuarios.model.Rol;
import com.duoc.usuarios.model.Usuario;
import com.duoc.usuarios.repository.RolRepository;
import com.duoc.usuarios.repository.UsuarioRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UsuarioServiceImplTest {

    @Mock
    private UsuarioRepository usuarioRepository;
    @Mock
    private RolRepository rolRepository;
    @Mock
    private PasswordEncoder passwordEncoder;

    private UsuarioServiceImpl servicio;
    private Rol rolAdmin;

    @BeforeEach
    void preparar() {
        servicio = new UsuarioServiceImpl(usuarioRepository, rolRepository,
                new UsuarioMapper(new RolMapper()), passwordEncoder);
        rolAdmin = Rol.builder().id(1L).nombre("ADMIN").descripcion("Admin").build();
    }

    private Usuario usuario(Long id, String nombre, String email, boolean activo) {
        return Usuario.builder().id(id).nombreUsuario(nombre).email(email).passwordHash("hash")
                .nombreCompleto("Nombre " + nombre).rol(rolAdmin).activo(activo).build();
    }

    private UsuarioRequest request(String nombre, String email, String password) {
        return new UsuarioRequest(nombre, email, password, "Nombre Completo", 1L, true);
    }

    @Test
    void listarConvierteTodosLosUsuarios() {
        when(usuarioRepository.findAll()).thenReturn(List.of(usuario(1L, "a", "a@x.cl", true), usuario(2L, "b", "b@x.cl", true)));

        List<UsuarioDTO> lista = servicio.listar();

        assertEquals(2, lista.size());
        assertEquals("b", lista.get(1).getNombreUsuario());
    }

    @Test
    void buscarPorIdDevuelveElUsuario() {
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(usuario(1L, "a", "a@x.cl", true)));

        assertEquals("a@x.cl", servicio.buscarPorId(1L).getEmail());
    }

    @Test
    void buscarPorIdInexistenteLanzaNoEncontrado() {
        when(usuarioRepository.findById(5L)).thenReturn(Optional.empty());

        RecursoNoEncontradoException ex = assertThrows(RecursoNoEncontradoException.class, () -> servicio.buscarPorId(5L));
        assertEquals("No existe un usuario con ID 5", ex.getMessage());
    }

    @Test
    void buscarPorRolEstadoYTextoDelegaEnElRepositorio() {
        Usuario u = usuario(1L, "a", "a@x.cl", true);
        when(usuarioRepository.findByRol_NombreIgnoreCase("admin")).thenReturn(List.of(u));
        when(usuarioRepository.findByActivo(true)).thenReturn(List.of(u));
        when(usuarioRepository.buscarPorTexto("nom")).thenReturn(List.of(u));

        assertEquals(1, servicio.buscarPorRol("admin").size());
        assertEquals(1, servicio.buscarPorEstado(true).size());
        assertEquals(1, servicio.buscarPorTexto("nom").size());
    }

    @Test
    void resumenPorRolDevuelveLoDelRepositorio() {
        List<UsuariosPorRol> resumen = List.of(new UsuariosPorRol("ADMIN", 2L));
        when(usuarioRepository.contarPorRol()).thenReturn(resumen);

        assertEquals(resumen, servicio.resumenPorRol());
    }

    @Test
    void crearEncriptaLaPasswordYGuarda() {
        when(usuarioRepository.existsByNombreUsuarioIgnoreCase("nuevo")).thenReturn(false);
        when(usuarioRepository.existsByEmailIgnoreCase("n@x.cl")).thenReturn(false);
        when(rolRepository.findById(1L)).thenReturn(Optional.of(rolAdmin));
        when(passwordEncoder.encode("Clave2026")).thenReturn("hash-nuevo");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(inv -> inv.getArgument(0));

        UsuarioDTO creado = servicio.crear(request("nuevo", "n@x.cl", "Clave2026"));

        assertEquals("nuevo", creado.getNombreUsuario());
        assertEquals("ADMIN", creado.getRol().getNombre());
        verify(usuarioRepository).save(org.mockito.ArgumentMatchers.argThat(u -> "hash-nuevo".equals(u.getPasswordHash())));
    }

    @Test
    void crearSinPasswordLanzaReglaDeNegocio() {
        assertThrows(ReglaNegocioException.class, () -> servicio.crear(request("nuevo", "n@x.cl", null)));
        assertThrows(ReglaNegocioException.class, () -> servicio.crear(request("nuevo", "n@x.cl", "   ")));
        verify(usuarioRepository, never()).save(any());
    }

    @Test
    void crearConNombreDeUsuarioRepetidoLanzaConflicto() {
        when(usuarioRepository.existsByNombreUsuarioIgnoreCase("admin")).thenReturn(true);

        ConflictoException ex = assertThrows(ConflictoException.class,
                () -> servicio.crear(request("admin", "n@x.cl", "Clave2026")));
        assertTrue(ex.getMessage().contains("admin"));
    }

    @Test
    void crearConEmailRepetidoLanzaConflicto() {
        when(usuarioRepository.existsByNombreUsuarioIgnoreCase("nuevo")).thenReturn(false);
        when(usuarioRepository.existsByEmailIgnoreCase("a@x.cl")).thenReturn(true);

        assertThrows(ConflictoException.class, () -> servicio.crear(request("nuevo", "a@x.cl", "Clave2026")));
    }

    @Test
    void crearConRolInexistenteLanzaNoEncontrado() {
        when(rolRepository.findById(1L)).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class, () -> servicio.crear(request("nuevo", "n@x.cl", "Clave2026")));
    }

    @Test
    void actualizarConservaLaPasswordSiNoViene() {
        Usuario existente = usuario(1L, "a", "a@x.cl", true);
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(usuarioRepository.existsByNombreUsuarioIgnoreCase("b")).thenReturn(false);
        when(usuarioRepository.existsByEmailIgnoreCase("b@x.cl")).thenReturn(false);
        when(rolRepository.findById(1L)).thenReturn(Optional.of(rolAdmin));
        when(usuarioRepository.save(existente)).thenReturn(existente);

        UsuarioDTO dto = servicio.actualizar(1L, request("b", "b@x.cl", ""));

        assertEquals("b", dto.getNombreUsuario());
        assertEquals("hash", existente.getPasswordHash());
        verify(passwordEncoder, never()).encode(any());
    }

    @Test
    void actualizarConPasswordNuevaLaEncripta() {
        Usuario existente = usuario(1L, "a", "a@x.cl", true);
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(rolRepository.findById(1L)).thenReturn(Optional.of(rolAdmin));
        when(passwordEncoder.encode("Otra2026")).thenReturn("hash-otra");
        when(usuarioRepository.save(existente)).thenReturn(existente);

        servicio.actualizar(1L, request("A", "A@x.cl", "Otra2026"));

        assertEquals("hash-otra", existente.getPasswordHash());
    }

    @Test
    void actualizarConPasswordNulaNoLaCambia() {
        Usuario existente = usuario(1L, "a", "a@x.cl", true);
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(rolRepository.findById(1L)).thenReturn(Optional.of(rolAdmin));
        when(usuarioRepository.save(existente)).thenReturn(existente);

        servicio.actualizar(1L, request("a", "a@x.cl", null));

        assertEquals("hash", existente.getPasswordHash());
    }

    @Test
    void actualizarConNombreDeOtroUsuarioLanzaConflicto() {
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(usuario(1L, "a", "a@x.cl", true)));
        when(usuarioRepository.existsByNombreUsuarioIgnoreCase("b")).thenReturn(true);

        assertThrows(ConflictoException.class, () -> servicio.actualizar(1L, request("b", "a@x.cl", null)));
    }

    @Test
    void actualizarConEmailDeOtroUsuarioLanzaConflicto() {
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(usuario(1L, "a", "a@x.cl", true)));
        when(usuarioRepository.existsByEmailIgnoreCase("b@x.cl")).thenReturn(true);

        assertThrows(ConflictoException.class, () -> servicio.actualizar(1L, request("a", "b@x.cl", null)));
    }

    @Test
    void actualizarInexistenteLanzaNoEncontrado() {
        when(usuarioRepository.findById(9L)).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class, () -> servicio.actualizar(9L, request("a", "a@x.cl", null)));
    }

    @Test
    void eliminarBorraElUsuario() {
        Usuario existente = usuario(1L, "a", "a@x.cl", true);
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(existente));

        servicio.eliminar(1L);

        verify(usuarioRepository).delete(existente);
    }

    @Test
    void eliminarInexistenteLanzaNoEncontrado() {
        when(usuarioRepository.findById(9L)).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class, () -> servicio.eliminar(9L));
    }

    @Test
    void loginCorrectoDevuelveDatosYRol() {
        when(usuarioRepository.findByNombreUsuarioIgnoreCaseOrEmailIgnoreCase("a", "a"))
                .thenReturn(Optional.of(usuario(1L, "a", "a@x.cl", true)));
        when(passwordEncoder.matches("Clave2026", "hash")).thenReturn(true);

        LoginResponse respuesta = servicio.login(new LoginRequest("a", "Clave2026"));

        assertEquals(1L, respuesta.idUsuario());
        assertEquals("ADMIN", respuesta.rol());
        assertTrue(respuesta.mensaje().contains("Nombre a"));
    }

    @Test
    void loginConUsuarioInexistenteLanzaCredencialesInvalidas() {
        when(usuarioRepository.findByNombreUsuarioIgnoreCaseOrEmailIgnoreCase("x", "x")).thenReturn(Optional.empty());

        assertThrows(CredencialesInvalidasException.class, () -> servicio.login(new LoginRequest("x", "y")));
    }

    @Test
    void loginConPasswordIncorrectaLanzaCredencialesInvalidas() {
        when(usuarioRepository.findByNombreUsuarioIgnoreCaseOrEmailIgnoreCase("a", "a"))
                .thenReturn(Optional.of(usuario(1L, "a", "a@x.cl", true)));
        when(passwordEncoder.matches("mala", "hash")).thenReturn(false);

        assertThrows(CredencialesInvalidasException.class, () -> servicio.login(new LoginRequest("a", "mala")));
    }

    @Test
    void loginDeCuentaDesactivadaLanzaAccesoDenegado() {
        Usuario inactivo = usuario(1L, "a", "a@x.cl", false);
        when(usuarioRepository.findByNombreUsuarioIgnoreCaseOrEmailIgnoreCase("a", "a")).thenReturn(Optional.of(inactivo));
        when(passwordEncoder.matches("Clave2026", "hash")).thenReturn(true);

        AccesoDenegadoException ex = assertThrows(AccesoDenegadoException.class,
                () -> servicio.login(new LoginRequest("a", "Clave2026")));
        assertFalse(ex.getMessage().isBlank());
    }
}
