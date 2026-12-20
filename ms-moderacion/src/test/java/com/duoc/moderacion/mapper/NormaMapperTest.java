package com.duoc.moderacion.mapper;

import com.duoc.moderacion.dto.NormaDTO;
import com.duoc.moderacion.model.Norma;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class NormaMapperTest {

    private final NormaMapper mapper = new NormaMapper();

    @Test
    void convierteEntidadADto() {
        Norma norma = Norma.builder().id(4L).titulo("Respeto").descripcion("Sin insultos").build();

        NormaDTO dto = mapper.aDto(norma);

        assertEquals(4L, dto.getId());
        assertEquals("Respeto", dto.getTitulo());
        assertEquals("Sin insultos", dto.getDescripcion());
    }

    @Test
    void convierteDtoAEntidadSinCopiarId() {
        Norma norma = mapper.aEntidad(new NormaDTO(8L, "Spam", "Sin publicidad"));

        assertNull(norma.getId());
        assertEquals("Spam", norma.getTitulo());
        assertEquals("Sin publicidad", norma.getDescripcion());
    }

    @Test
    void actualizaSoloTituloYDescripcion() {
        Norma norma = Norma.builder().id(1L).titulo("Viejo").descripcion("Viejo texto").build();

        mapper.actualizar(norma, new NormaDTO(50L, "Nuevo", "Nuevo texto"));

        assertEquals(1L, norma.getId());
        assertEquals("Nuevo", norma.getTitulo());
        assertEquals("Nuevo texto", norma.getDescripcion());
    }
}
