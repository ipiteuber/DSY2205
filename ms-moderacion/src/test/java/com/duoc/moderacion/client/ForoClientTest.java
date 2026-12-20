package com.duoc.moderacion.client;

import com.duoc.moderacion.exception.RecursoNoEncontradoException;
import com.duoc.moderacion.exception.ServicioNoDisponibleException;
import com.duoc.moderacion.model.TipoContenido;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ForoClientTest {

    @Test
    void cambiaEstadoDeTemaEnRutaDeTemas() throws Exception {
        try (ServidorFalso foro = new ServidorFalso(200, "")) {
            new ForoClient(foro.url()).cambiarEstado(TipoContenido.TEMA, 7L, "BANEADO");

            assertEquals("PATCH", foro.metodo.get());
            assertEquals("/api/temas/7/estado", foro.ruta.get());
            assertTrue(foro.cuerpo.get().contains("\"estado\":\"BANEADO\""));
        }
    }

    @Test
    void cambiaEstadoDeComentarioEnRutaDeComentarios() throws Exception {
        try (ServidorFalso foro = new ServidorFalso(200, "")) {
            new ForoClient(foro.url()).cambiarEstado(TipoContenido.COMENTARIO, 9L, "ACTIVO");

            assertEquals("/api/comentarios/9/estado", foro.ruta.get());
            assertTrue(foro.cuerpo.get().contains("\"estado\":\"ACTIVO\""));
        }
    }

    @Test
    void temaInexistenteLanzaRecursoNoEncontrado() throws Exception {
        try (ServidorFalso foro = new ServidorFalso(404, "{}")) {
            RecursoNoEncontradoException ex = assertThrows(RecursoNoEncontradoException.class,
                    () -> new ForoClient(foro.url()).cambiarEstado(TipoContenido.TEMA, 7L, "BANEADO"));
            assertEquals("El tema con ID 7 no existe en el foro", ex.getMessage());
        }
    }

    @Test
    void comentarioInexistenteLanzaRecursoNoEncontrado() throws Exception {
        try (ServidorFalso foro = new ServidorFalso(404, "{}")) {
            RecursoNoEncontradoException ex = assertThrows(RecursoNoEncontradoException.class,
                    () -> new ForoClient(foro.url()).cambiarEstado(TipoContenido.COMENTARIO, 3L, "BANEADO"));
            assertEquals("El comentario con ID 3 no existe en el foro", ex.getMessage());
        }
    }

    @Test
    void foroCaidoLanzaServicioNoDisponible() throws Exception {
        ForoClient cliente = new ForoClient(ServidorFalso.urlCaida());
        assertThrows(ServicioNoDisponibleException.class,
                () -> cliente.cambiarEstado(TipoContenido.TEMA, 1L, "BANEADO"));
    }
}
