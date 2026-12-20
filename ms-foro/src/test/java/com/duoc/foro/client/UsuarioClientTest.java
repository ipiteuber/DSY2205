package com.duoc.foro.client;

import com.duoc.foro.dto.UsuarioRemoto;
import com.duoc.foro.exception.ReglaNegocioException;
import com.duoc.foro.exception.ServicioNoDisponibleException;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

// Se prueba contra un servidor HTTP local que hace de ms-usuarios
class UsuarioClientTest {

    private HttpServer servidor;
    private String url;

    @BeforeEach
    void levantarServidor() throws IOException {
        servidor = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
        responder("/api/usuarios/3", 200, """
                {"id":3,"nombreUsuario":"juanito_dev","activo":true,"correo":"x@x.cl"}""");
        responder("/api/usuarios/4", 200, """
                {"id":4,"nombreUsuario":"inactivo","activo":false}""");
        responder("/api/usuarios/5", 200, """
                {"id":5,"nombreUsuario":"sinestado"}""");
        responder("/api/usuarios/6", 200, "null");
        responder("/api/usuarios/99", 404, "{}");
        servidor.start();
        url = "http://localhost:" + servidor.getAddress().getPort();
    }

    @AfterEach
    void detenerServidor() {
        servidor.stop(0);
    }

    @Test
    void devuelveElUsuarioActivo() {
        UsuarioRemoto usuario = new UsuarioClient(url).validarUsuarioActivo(3L);
        assertEquals(3L, usuario.id());
        assertEquals("juanito_dev", usuario.nombreUsuario());
        assertTrue(usuario.activo());
    }

    @Test
    void rechazaUsuarioDesactivado() {
        ReglaNegocioException ex = assertThrows(ReglaNegocioException.class,
                () -> new UsuarioClient(url).validarUsuarioActivo(4L));
        assertTrue(ex.getMessage().contains("desactivado"));
    }

    @Test
    void rechazaUsuarioSinCampoActivo() {
        assertThrows(ReglaNegocioException.class, () -> new UsuarioClient(url).validarUsuarioActivo(5L));
    }

    @Test
    void rechazaRespuestaVacia() {
        assertThrows(ReglaNegocioException.class, () -> new UsuarioClient(url).validarUsuarioActivo(6L));
    }

    @Test
    void usuarioInexistenteDevuelveReglaDeNegocio() {
        ReglaNegocioException ex = assertThrows(ReglaNegocioException.class,
                () -> new UsuarioClient(url).validarUsuarioActivo(99L));
        assertEquals("El usuario con ID 99 no existe", ex.getMessage());
    }

    @Test
    void sinConexionLanzaServicioNoDisponible() throws IOException {
        int puertoLibre;
        try (ServerSocket socket = new ServerSocket(0)) {
            puertoLibre = socket.getLocalPort();
        }
        UsuarioClient cliente = new UsuarioClient("http://localhost:" + puertoLibre);
        assertThrows(ServicioNoDisponibleException.class, () -> cliente.validarUsuarioActivo(3L));
    }

    private void responder(String ruta, int codigo, String cuerpo) {
        servidor.createContext(ruta, exchange -> {
            byte[] bytes = cuerpo.getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().add("Content-Type", "application/json");
            exchange.sendResponseHeaders(codigo, bytes.length);
            exchange.getResponseBody().write(bytes);
            exchange.close();
        });
    }
}
