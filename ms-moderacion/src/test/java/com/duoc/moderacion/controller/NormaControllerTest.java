package com.duoc.moderacion.controller;

import com.duoc.moderacion.dto.NormaDTO;
import com.duoc.moderacion.exception.ConflictoException;
import com.duoc.moderacion.exception.ManejadorErrores;
import com.duoc.moderacion.exception.RecursoNoEncontradoException;
import com.duoc.moderacion.service.NormaService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class NormaControllerTest {

    @Mock
    private NormaService normaService;

    private MockMvc mockMvc;

    @BeforeEach
    void preparar() {
        mockMvc = MockMvcBuilders.standaloneSetup(new NormaController(normaService))
                .setControllerAdvice(new ManejadorErrores()).build();
    }

    @Test
    void listaLasNormas() throws Exception {
        when(normaService.listar()).thenReturn(List.of(new NormaDTO(1L, "Spam", "Sin spam"), new NormaDTO(2L, "Respeto", "Sin insultos")));

        mockMvc.perform(get("/api/normas"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[1].titulo").value("Respeto"));
    }

    @Test
    void obtieneNormaPorId() throws Exception {
        when(normaService.buscarPorId(1L)).thenReturn(new NormaDTO(1L, "Spam", "Sin spam"));

        mockMvc.perform(get("/api/normas/1")).andExpect(status().isOk()).andExpect(jsonPath("$.titulo").value("Spam"));
    }

    @Test
    void normaInexistenteDevuelve404ConMensaje() throws Exception {
        when(normaService.buscarPorId(9L)).thenThrow(new RecursoNoEncontradoException("No existe una norma con ID 9"));

        mockMvc.perform(get("/api/normas/9"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.estado").value(404))
                .andExpect(jsonPath("$.error").value("Not Found"))
                .andExpect(jsonPath("$.mensaje").value("No existe una norma con ID 9"))
                .andExpect(jsonPath("$.fecha").exists());
    }

    @Test
    void creaNormaYResponde201() throws Exception {
        when(normaService.crear(any(NormaDTO.class))).thenReturn(new NormaDTO(5L, "Spam", "Sin spam"));

        mockMvc.perform(post("/api/normas").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"titulo\":\"Spam\",\"descripcion\":\"Sin spam\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(5));
    }

    @Test
    void crearNormaSinTituloDevuelve400ConElCampo() throws Exception {
        mockMvc.perform(post("/api/normas").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"titulo\":\"\",\"descripcion\":\"Sin spam\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje", containsString("titulo")));
        verifyNoInteractions(normaService);
    }

    @Test
    void crearNormaConDescripcionMuyLargaDevuelve400() throws Exception {
        String larga = "a".repeat(501);

        mockMvc.perform(post("/api/normas").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"titulo\":\"Spam\",\"descripcion\":\"" + larga + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje", containsString("descripcion")));
    }

    @Test
    void jsonMalFormadoDevuelve400() throws Exception {
        mockMvc.perform(post("/api/normas").contentType(MediaType.APPLICATION_JSON).content("{titulo"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje").value("El formato de la solicitud no es válido"));
    }

    @Test
    void idNoNumericoDevuelve400() throws Exception {
        mockMvc.perform(get("/api/normas/abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.estado").value(400));
    }

    @Test
    void actualizaNorma() throws Exception {
        when(normaService.actualizar(any(Long.class), any(NormaDTO.class))).thenReturn(new NormaDTO(1L, "Nuevo", "Texto"));

        mockMvc.perform(put("/api/normas/1").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"titulo\":\"Nuevo\",\"descripcion\":\"Texto\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.titulo").value("Nuevo"));
    }

    @Test
    void actualizarConDatosInvalidosNoLlegaAlServicio() throws Exception {
        mockMvc.perform(put("/api/normas/1").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"titulo\":\"Nuevo\"}"))
                .andExpect(status().isBadRequest());
        verify(normaService, never()).actualizar(any(), any());
    }

    @Test
    void eliminaNormaYConfirma() throws Exception {
        mockMvc.perform(delete("/api/normas/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mensaje").value("Norma con ID 1 eliminada correctamente"));
        verify(normaService).eliminar(1L);
    }

    @Test
    void eliminarNormaEnUsoDevuelve409() throws Exception {
        doThrow(new ConflictoException("La norma tiene moderaciones")).when(normaService).eliminar(1L);

        mockMvc.perform(delete("/api/normas/1"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.estado").value(409))
                .andExpect(jsonPath("$.mensaje").value("La norma tiene moderaciones"));
    }
}
