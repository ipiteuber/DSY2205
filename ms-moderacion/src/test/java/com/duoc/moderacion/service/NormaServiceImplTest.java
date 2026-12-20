package com.duoc.moderacion.service;

import com.duoc.moderacion.dto.NormaDTO;
import com.duoc.moderacion.exception.ConflictoException;
import com.duoc.moderacion.exception.RecursoNoEncontradoException;
import com.duoc.moderacion.mapper.NormaMapper;
import com.duoc.moderacion.model.Norma;
import com.duoc.moderacion.repository.ModeracionRepository;
import com.duoc.moderacion.repository.NormaRepository;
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
class NormaServiceImplTest {

    @Mock
    private NormaRepository normaRepository;

    @Mock
    private ModeracionRepository moderacionRepository;

    private NormaServiceImpl servicio;

    @BeforeEach
    void preparar() {
        servicio = new NormaServiceImpl(normaRepository, moderacionRepository, new NormaMapper());
    }

    private Norma norma(Long id, String titulo) {
        return Norma.builder().id(id).titulo(titulo).descripcion("Descripcion de " + titulo).build();
    }

    @Test
    void listaTodasLasNormas() {
        when(normaRepository.findAll()).thenReturn(List.of(norma(1L, "Spam"), norma(2L, "Respeto")));

        List<NormaDTO> normas = servicio.listar();

        assertEquals(2, normas.size());
        assertEquals("Respeto", normas.get(1).getTitulo());
    }

    @Test
    void buscaNormaPorId() {
        when(normaRepository.findById(1L)).thenReturn(Optional.of(norma(1L, "Spam")));

        assertEquals("Spam", servicio.buscarPorId(1L).getTitulo());
    }

    @Test
    void buscarNormaInexistenteLanzaNoEncontrado() {
        when(normaRepository.findById(9L)).thenReturn(Optional.empty());

        RecursoNoEncontradoException ex = assertThrows(RecursoNoEncontradoException.class, () -> servicio.buscarPorId(9L));
        assertEquals("No existe una norma con ID 9", ex.getMessage());
    }

    @Test
    void creaNormaYDevuelveElIdGenerado() {
        when(normaRepository.save(any(Norma.class))).thenAnswer(inv -> {
            Norma guardada = inv.getArgument(0);
            guardada.setId(12L);
            return guardada;
        });

        NormaDTO creada = servicio.crear(new NormaDTO(null, "Spam", "Sin publicidad"));

        assertEquals(12L, creada.getId());
        assertEquals("Sin publicidad", creada.getDescripcion());
    }

    @Test
    void actualizaNormaExistente() {
        Norma existente = norma(1L, "Viejo");
        when(normaRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(normaRepository.save(existente)).thenReturn(existente);

        NormaDTO actualizada = servicio.actualizar(1L, new NormaDTO(null, "Nuevo", "Texto nuevo"));

        assertEquals("Nuevo", actualizada.getTitulo());
        assertEquals("Texto nuevo", existente.getDescripcion());
    }

    @Test
    void actualizarNormaInexistenteNoGuarda() {
        when(normaRepository.findById(9L)).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class,
                () -> servicio.actualizar(9L, new NormaDTO(null, "X", "Y")));
        verify(normaRepository, never()).save(any());
    }

    @Test
    void eliminaNormaSinModeraciones() {
        Norma existente = norma(1L, "Spam");
        when(normaRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(moderacionRepository.existsByNorma_Id(1L)).thenReturn(false);

        servicio.eliminar(1L);

        verify(normaRepository).delete(existente);
    }

    @Test
    void noEliminaNormaConModeracionesAsociadas() {
        when(normaRepository.findById(1L)).thenReturn(Optional.of(norma(1L, "Spam")));
        when(moderacionRepository.existsByNorma_Id(1L)).thenReturn(true);

        assertThrows(ConflictoException.class, () -> servicio.eliminar(1L));
        verify(normaRepository, never()).delete(any());
    }

    @Test
    void eliminarNormaInexistenteLanzaNoEncontrado() {
        when(normaRepository.findById(9L)).thenReturn(Optional.empty());

        assertThrows(RecursoNoEncontradoException.class, () -> servicio.eliminar(9L));
    }
}
