package com.duoc.moderacion.client;

import com.duoc.moderacion.dto.UsuarioRemoto;
import com.duoc.moderacion.exception.ReglaNegocioException;
import com.duoc.moderacion.exception.ServicioNoDisponibleException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class UsuarioClientTest {

    @Test
    void obtieneUsuarioConSuRol() throws Exception {
        String json = """
                {"id":2,"nombreUsuario":"mod_camila","activo":true,"correo":"x@y.cl","rol":{"id":3,"nombre":"MODERADOR"}}""";
        try (ServidorFalso usuarios = new ServidorFalso(200, json)) {
            UsuarioRemoto usuario = new UsuarioClient(usuarios.url()).obtenerUsuario(2L);

            assertEquals("GET", usuarios.metodo.get());
            assertEquals("/api/usuarios/2", usuarios.ruta.get());
            assertEquals("mod_camila", usuario.nombreUsuario());
            assertTrue(usuario.activo());
            assertEquals("MODERADOR", usuario.nombreRol());
        }
    }

    @Test
    void usuarioSinRolDevuelveNombreRolVacio() throws Exception {
        try (ServidorFalso usuarios = new ServidorFalso(200, "{\"id\":5,\"nombreUsuario\":\"ana\",\"activo\":true}")) {
            assertEquals("", new UsuarioClient(usuarios.url()).obtenerUsuario(5L).nombreRol());
        }
    }

    @Test
    void usuarioInexistenteLanzaReglaNegocio() throws Exception {
        try (ServidorFalso usuarios = new ServidorFalso(404, "{}")) {
            ReglaNegocioException ex = assertThrows(ReglaNegocioException.class,
                    () -> new UsuarioClient(usuarios.url()).obtenerUsuario(99L));
            assertEquals("El usuario con ID 99 no existe", ex.getMessage());
        }
    }

    @Test
    void usuariosCaidoLanzaServicioNoDisponible() throws Exception {
        UsuarioClient cliente = new UsuarioClient(ServidorFalso.urlCaida());
        assertThrows(ServicioNoDisponibleException.class, () -> cliente.obtenerUsuario(1L));
    }
}
