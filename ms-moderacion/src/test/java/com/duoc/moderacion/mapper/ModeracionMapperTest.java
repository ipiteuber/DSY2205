package com.duoc.moderacion.mapper;

import com.duoc.moderacion.dto.ModeracionDTO;
import com.duoc.moderacion.dto.ModeracionRequest;
import com.duoc.moderacion.model.AccionModeracion;
import com.duoc.moderacion.model.Moderacion;
import com.duoc.moderacion.model.Norma;
import com.duoc.moderacion.model.TipoContenido;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;

class ModeracionMapperTest {

    private final ModeracionMapper mapper = new ModeracionMapper(new NormaMapper());

    @Test
    void convierteModeracionConNormaADto() {
        LocalDateTime fecha = LocalDateTime.of(2026, 5, 1, 10, 30);
        Moderacion moderacion = Moderacion.builder().id(3L).tipoContenido(TipoContenido.TEMA).idContenido(5L)
                .idModerador(2L).accion(AccionModeracion.BANEAR).motivo("Spam").fecha(fecha)
                .norma(Norma.builder().id(1L).titulo("Spam").descripcion("Sin spam").build()).build();

        ModeracionDTO dto = mapper.aDto(moderacion);

        assertEquals(3L, dto.getId());
        assertEquals(TipoContenido.TEMA, dto.getTipoContenido());
        assertEquals(5L, dto.getIdContenido());
        assertEquals(2L, dto.getIdModerador());
        assertEquals(AccionModeracion.BANEAR, dto.getAccion());
        assertEquals("Spam", dto.getNorma().getTitulo());
        assertEquals("Spam", dto.getMotivo());
        assertEquals(fecha, dto.getFecha());
    }

    @Test
    void moderacionSinNormaQuedaConNormaNula() {
        Moderacion moderacion = Moderacion.builder().id(1L).accion(AccionModeracion.RESTAURAR).motivo("Apelacion").build();

        assertNull(mapper.aDto(moderacion).getNorma());
    }

    @Test
    void creaEntidadConLosDatosRecibidos() {
        Norma norma = Norma.builder().id(1L).titulo("Spam").descripcion("Sin spam").build();

        Moderacion moderacion = mapper.aEntidad(TipoContenido.COMENTARIO, 9L, AccionModeracion.BANEAR,
                new ModeracionRequest(2L, 1L, "Insultos"), norma);

        assertNull(moderacion.getId());
        assertEquals(TipoContenido.COMENTARIO, moderacion.getTipoContenido());
        assertEquals(9L, moderacion.getIdContenido());
        assertEquals(2L, moderacion.getIdModerador());
        assertEquals(AccionModeracion.BANEAR, moderacion.getAccion());
        assertSame(norma, moderacion.getNorma());
        assertEquals("Insultos", moderacion.getMotivo());
    }
}
