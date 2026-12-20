package com.duoc.foro.model;

import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class PrePersistTest {

    @Test
    void temaNuevoTraeValoresPorDefecto() {
        Tema tema = new Tema();
        tema.alCrear();
        assertNotNull(tema.getFechaCreacion());
        assertEquals(EstadoContenido.ACTIVO, tema.getEstado());
        assertEquals(0, tema.getVisitas());
    }

    @Test
    void temaConservaLosValoresQueYaTiene() {
        LocalDateTime fecha = LocalDateTime.of(2025, 5, 5, 10, 0);
        Tema tema = Tema.builder().fechaCreacion(fecha).estado(EstadoContenido.BANEADO).visitas(4).build();
        tema.alCrear();
        assertEquals(fecha, tema.getFechaCreacion());
        assertEquals(EstadoContenido.BANEADO, tema.getEstado());
        assertEquals(4, tema.getVisitas());
    }

    @Test
    void comentarioNuevoTraeValoresPorDefecto() {
        Comentario comentario = new Comentario();
        comentario.alCrear();
        assertNotNull(comentario.getFecha());
        assertEquals(EstadoContenido.ACTIVO, comentario.getEstado());
    }

    @Test
    void comentarioConservaLosValoresQueYaTiene() {
        LocalDateTime fecha = LocalDateTime.of(2025, 5, 5, 10, 0);
        Comentario comentario = Comentario.builder().fecha(fecha).estado(EstadoContenido.BANEADO).build();
        comentario.alCrear();
        assertEquals(fecha, comentario.getFecha());
        assertEquals(EstadoContenido.BANEADO, comentario.getEstado());
    }
}
