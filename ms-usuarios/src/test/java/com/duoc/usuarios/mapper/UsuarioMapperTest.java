package com.duoc.usuarios.mapper;

import com.duoc.usuarios.dto.UsuarioDTO;
import com.duoc.usuarios.dto.UsuarioRequest;
import com.duoc.usuarios.model.Rol;
import com.duoc.usuarios.model.Usuario;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

class UsuarioMapperTest {

    private final UsuarioMapper mapper = new UsuarioMapper(new RolMapper());
    private final Rol rolAdmin = Rol.builder().id(1L).nombre("ADMIN").descripcion("Admin").build();

    @Test
    void aDtoIncluyeElRolYNoLaPassword() {
        LocalDateTime fecha = LocalDateTime.of(2026, 1, 15, 10, 30);
        Usuario usuario = Usuario.builder().id(7L).nombreUsuario("pia").email("pia@duoc.cl")
                .passwordHash("hash").nombreCompleto("Pia Perez").rol(rolAdmin)
                .activo(true).fechaRegistro(fecha).build();

        UsuarioDTO dto = mapper.aDto(usuario);

        assertEquals(7L, dto.getId());
        assertEquals("pia", dto.getNombreUsuario());
        assertEquals("pia@duoc.cl", dto.getEmail());
        assertEquals("Pia Perez", dto.getNombreCompleto());
        assertEquals("ADMIN", dto.getRol().getNombre());
        assertTrue(dto.getActivo());
        assertEquals(fecha, dto.getFechaRegistro());
    }

    @Test
    void aEntidadUsaElHashRecibidoYElRol() {
        UsuarioRequest datos = new UsuarioRequest("pia", "pia@duoc.cl", "secreta", "Pia Perez", 1L, false);

        Usuario usuario = mapper.aEntidad(datos, rolAdmin, "hash-bcrypt");

        assertEquals("pia", usuario.getNombreUsuario());
        assertEquals("pia@duoc.cl", usuario.getEmail());
        assertEquals("hash-bcrypt", usuario.getPasswordHash());
        assertEquals(rolAdmin, usuario.getRol());
        assertFalse(usuario.getActivo());
    }

    @Test
    void actualizarCambiaLosDatosYElEstadoSiVieneInformado() {
        Usuario usuario = Usuario.builder().nombreUsuario("viejo").email("v@duoc.cl")
                .nombreCompleto("Viejo").passwordHash("h").activo(true).build();
        UsuarioRequest datos = new UsuarioRequest("nuevo", "n@duoc.cl", null, "Nuevo Nombre", 1L, false);

        mapper.actualizar(usuario, datos, rolAdmin);

        assertEquals("nuevo", usuario.getNombreUsuario());
        assertEquals("n@duoc.cl", usuario.getEmail());
        assertEquals("Nuevo Nombre", usuario.getNombreCompleto());
        assertEquals(rolAdmin, usuario.getRol());
        assertFalse(usuario.getActivo());
        assertEquals("h", usuario.getPasswordHash());
    }

    @Test
    void actualizarMantieneElEstadoSiNoVieneInformado() {
        Usuario usuario = Usuario.builder().nombreUsuario("a").email("a@duoc.cl").activo(true).build();
        UsuarioRequest datos = new UsuarioRequest("a", "a@duoc.cl", null, "A", 1L, null);

        mapper.actualizar(usuario, datos, rolAdmin);

        assertTrue(usuario.getActivo());
    }

    @Test
    void aEntidadSinEstadoLoDejaNuloParaQueLoCompleteLaEntidad() {
        UsuarioRequest datos = new UsuarioRequest("pia", "pia@duoc.cl", "secreta", "Pia", 1L, null);

        assertNull(mapper.aEntidad(datos, rolAdmin, "h").getActivo());
    }
}
