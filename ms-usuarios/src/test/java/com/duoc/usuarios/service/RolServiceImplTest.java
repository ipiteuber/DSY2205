package com.duoc.usuarios.service;

import com.duoc.usuarios.dto.RolDTO;
import com.duoc.usuarios.exception.ConflictoException;
import com.duoc.usuarios.exception.RecursoNoEncontradoException;
import com.duoc.usuarios.mapper.RolMapper;
import com.duoc.usuarios.model.Rol;
import com.duoc.usuarios.repository.RolRepository;
import com.duoc.usuarios.repository.UsuarioRepository;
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
class RolServiceImplTest {

    @Mock
    private RolRepository rolRepository;
    @Mock
    private UsuarioRepository usuarioRepository;

    private RolServiceImpl servicio;

    @BeforeEach
    void preparar() {
        servicio = new RolServiceImpl(rolRepository, usuarioRepository, new RolMapper());
    }

    private Rol rol(Long id, String nombre) {
        return Rol.builder().id(id).nombre(nombre).descripcion("desc").build();
    }

    @Test
    void listarDevuelveTodosLosRoles() {
        when(rolRepository.findAll()).thenReturn(List.of(rol(1L, "ADMIN"), rol(2L, "USUARIO")));

        List<RolDTO> roles = servicio.listar();

        assertEquals(2, roles.size());
        assertEquals("USUARIO", roles.get(1).getNombre());
    }

    @Test
    void buscarPorIdDevuelveElRol() {
        when(rolRepository.findById(1L)).thenReturn(Optional.of(rol(1L, "ADMIN")));

        assertEquals("ADMIN", servicio.buscarPorId(1L).getNombre());
    }

    @Test
    void buscarPorIdInexistenteLanzaNoEncontrado() {
        when(rolRepository.findById(9L)).thenReturn(Optional.empty());

        RecursoNoEncontradoException ex = assertThrows(RecursoNoEncontradoException.class, () -> servicio.buscarPorId(9L));
        assertEquals("No existe un rol con ID 9", ex.getMessage());
    }

    @Test
    void crearGuardaElRolEnMayusculas() {
        when(rolRepository.existsByNombreIgnoreCase("editor")).thenReturn(false);
        when(rolRepository.save(any(Rol.class))).thenAnswer(inv -> {
            Rol r = inv.getArgument(0);
            r.setId(5L);
            return r;
        });

        RolDTO creado = servicio.crear(RolDTO.builder().nombre("editor").descripcion("Edita").build());

        assertEquals(5L, creado.getId());
        assertEquals("EDITOR", creado.getNombre());
    }

    @Test
    void crearConNombreRepetidoLanzaConflicto() {
        when(rolRepository.existsByNombreIgnoreCase("admin")).thenReturn(true);

        assertThrows(ConflictoException.class, () -> servicio.crear(RolDTO.builder().nombre("admin").build()));
        verify(rolRepository, never()).save(any());
    }

    @Test
    void actualizarCambiaNombreYDescripcion() {
        Rol existente = rol(1L, "ADMIN");
        when(rolRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(rolRepository.save(existente)).thenReturn(existente);

        RolDTO actualizado = servicio.actualizar(1L, RolDTO.builder().nombre("super").descripcion("nueva").build());

        assertEquals("SUPER", actualizado.getNombre());
        assertEquals("nueva", actualizado.getDescripcion());
    }

    @Test
    void actualizarInexistenteLanzaNoEncontrado() {
        when(rolRepository.findById(9L)).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class,
                () -> servicio.actualizar(9L, RolDTO.builder().nombre("x").build()));
    }

    @Test
    void eliminarRolSinUsuariosLoBorra() {
        Rol existente = rol(2L, "USUARIO");
        when(rolRepository.findById(2L)).thenReturn(Optional.of(existente));
        when(usuarioRepository.existsByRol_Id(2L)).thenReturn(false);

        servicio.eliminar(2L);

        verify(rolRepository).delete(existente);
    }

    @Test
    void eliminarRolConUsuariosLanzaConflicto() {
        when(rolRepository.findById(1L)).thenReturn(Optional.of(rol(1L, "ADMIN")));
        when(usuarioRepository.existsByRol_Id(1L)).thenReturn(true);

        ConflictoException ex = assertThrows(ConflictoException.class, () -> servicio.eliminar(1L));
        assertEquals("No se puede eliminar el rol ADMIN porque tiene usuarios asignados", ex.getMessage());
        verify(rolRepository, never()).delete(any());
    }

    @Test
    void eliminarInexistenteLanzaNoEncontrado() {
        when(rolRepository.findById(9L)).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class, () -> servicio.eliminar(9L));
    }
}
