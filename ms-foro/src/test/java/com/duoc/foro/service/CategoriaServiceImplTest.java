package com.duoc.foro.service;

import com.duoc.foro.dto.CategoriaDTO;
import com.duoc.foro.dto.CategoriaResumen;
import com.duoc.foro.exception.ConflictoException;
import com.duoc.foro.exception.RecursoNoEncontradoException;
import com.duoc.foro.mapper.CategoriaMapper;
import com.duoc.foro.model.Categoria;
import com.duoc.foro.model.EstadoContenido;
import com.duoc.foro.repository.CategoriaRepository;
import com.duoc.foro.repository.TemaRepository;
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
class CategoriaServiceImplTest {

    @Mock
    private CategoriaRepository categoriaRepository;
    @Mock
    private TemaRepository temaRepository;

    private CategoriaServiceImpl servicio;

    @BeforeEach
    void preparar() {
        servicio = new CategoriaServiceImpl(categoriaRepository, temaRepository, new CategoriaMapper());
    }

    private Categoria categoria(Long id, String nombre) {
        return Categoria.builder().id(id).nombre(nombre).descripcion("desc").build();
    }

    @Test
    void listaTodasLasCategorias() {
        when(categoriaRepository.findAll()).thenReturn(List.of(categoria(1L, "A"), categoria(2L, "B")));
        assertEquals(2, servicio.listar().size());
    }

    @Test
    void buscaPorId() {
        when(categoriaRepository.findById(1L)).thenReturn(Optional.of(categoria(1L, "A")));
        assertEquals("A", servicio.buscarPorId(1L).getNombre());
    }

    @Test
    void buscarPorIdInexistenteFalla() {
        when(categoriaRepository.findById(9L)).thenReturn(Optional.empty());
        assertThrows(RecursoNoEncontradoException.class, () -> servicio.buscarPorId(9L));
    }

    @Test
    void resumenUsaSoloTemasActivos() {
        List<CategoriaResumen> filas = List.of(new CategoriaResumen(1L, "A", 3L));
        when(categoriaRepository.resumenTemas(EstadoContenido.ACTIVO)).thenReturn(filas);
        assertEquals(filas, servicio.resumen());
    }

    @Test
    void creaCategoriaNueva() {
        when(categoriaRepository.existsByNombreIgnoreCase("Nueva")).thenReturn(false);
        when(categoriaRepository.save(any(Categoria.class))).thenReturn(categoria(4L, "Nueva"));
        CategoriaDTO creada = servicio.crear(CategoriaDTO.builder().nombre("Nueva").build());
        assertEquals(4L, creada.getId());
    }

    @Test
    void noCreaCategoriaDuplicada() {
        when(categoriaRepository.existsByNombreIgnoreCase("Repetida")).thenReturn(true);
        assertThrows(ConflictoException.class,
                () -> servicio.crear(CategoriaDTO.builder().nombre("Repetida").build()));
        verify(categoriaRepository, never()).save(any());
    }

    @Test
    void actualizaCategoriaExistente() {
        Categoria existente = categoria(1L, "Vieja");
        when(categoriaRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(categoriaRepository.save(existente)).thenReturn(existente);
        CategoriaDTO resultado = servicio.actualizar(1L, CategoriaDTO.builder().nombre("Nueva").descripcion("d").build());
        assertEquals("Nueva", resultado.getNombre());
    }

    @Test
    void actualizarInexistenteFalla() {
        when(categoriaRepository.findById(1L)).thenReturn(Optional.empty());
        assertThrows(RecursoNoEncontradoException.class,
                () -> servicio.actualizar(1L, CategoriaDTO.builder().nombre("x").build()));
    }

    @Test
    void eliminaCategoriaSinTemas() {
        Categoria existente = categoria(1L, "A");
        when(categoriaRepository.findById(1L)).thenReturn(Optional.of(existente));
        when(temaRepository.existsByCategoria_Id(1L)).thenReturn(false);
        servicio.eliminar(1L);
        verify(categoriaRepository).delete(existente);
    }

    @Test
    void noEliminaCategoriaConTemas() {
        when(categoriaRepository.findById(1L)).thenReturn(Optional.of(categoria(1L, "A")));
        when(temaRepository.existsByCategoria_Id(1L)).thenReturn(true);
        assertThrows(ConflictoException.class, () -> servicio.eliminar(1L));
        verify(categoriaRepository, never()).delete(any());
    }
}
