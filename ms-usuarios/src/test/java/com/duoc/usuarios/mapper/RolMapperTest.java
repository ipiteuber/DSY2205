package com.duoc.usuarios.mapper;

import com.duoc.usuarios.dto.RolDTO;
import com.duoc.usuarios.model.Rol;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

class RolMapperTest {

    private final RolMapper mapper = new RolMapper();

    @Test
    void aDtoCopiaTodosLosCampos() {
        Rol rol = Rol.builder().id(3L).nombre("ADMIN").descripcion("Administra").build();

        RolDTO dto = mapper.aDto(rol);

        assertEquals(3L, dto.getId());
        assertEquals("ADMIN", dto.getNombre());
        assertEquals("Administra", dto.getDescripcion());
    }

    @Test
    void aEntidadPasaElNombreAMayusculas() {
        Rol rol = mapper.aEntidad(RolDTO.builder().nombre("moderador").descripcion("Modera").build());

        assertNull(rol.getId());
        assertEquals("MODERADOR", rol.getNombre());
        assertEquals("Modera", rol.getDescripcion());
    }

    @Test
    void actualizarReemplazaNombreYDescripcion() {
        Rol rol = Rol.builder().id(1L).nombre("VIEJO").descripcion("antes").build();

        mapper.actualizar(rol, RolDTO.builder().nombre("nuevo").descripcion("despues").build());

        assertEquals(1L, rol.getId());
        assertEquals("NUEVO", rol.getNombre());
        assertEquals("despues", rol.getDescripcion());
    }
}
