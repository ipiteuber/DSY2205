package com.duoc.moderacion.controller;

import com.duoc.moderacion.dto.ModeracionDTO;
import com.duoc.moderacion.dto.ModeracionRequest;
import com.duoc.moderacion.dto.ModeracionesPorNorma;
import com.duoc.moderacion.exception.AccesoDenegadoException;
import com.duoc.moderacion.exception.ManejadorErrores;
import com.duoc.moderacion.exception.RecursoNoEncontradoException;
import com.duoc.moderacion.exception.ReglaNegocioException;
import com.duoc.moderacion.exception.ServicioNoDisponibleException;
import com.duoc.moderacion.model.AccionModeracion;
import com.duoc.moderacion.model.TipoContenido;
import com.duoc.moderacion.service.ModeracionService;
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
import static org.mockito.ArgumentMatchers.eq;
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
class ModeracionControllerTest {

    private static final String CUERPO_BANEO = "{\"idModerador\":2,\"idNorma\":1,\"motivo\":\"Spam\"}";

    @Mock
    private ModeracionService moderacionService;

    private MockMvc mockMvc;

    @BeforeEach
    void preparar() {
        mockMvc = MockMvcBuilders.standaloneSetup(new ModeracionController(moderacionService))
                .setControllerAdvice(new ManejadorErrores()).build();
    }

    private ModeracionDTO dto(Long id, AccionModeracion accion) {
        return ModeracionDTO.builder().id(id).tipoContenido(TipoContenido.TEMA).idContenido(5L).idModerador(2L)
                .accion(accion).motivo("Spam").build();
    }

    @Test
    void listaModeraciones() throws Exception {
        when(moderacionService.listar()).thenReturn(List.of(dto(1L, AccionModeracion.BANEAR), dto(2L, AccionModeracion.RESTAURAR)));

        mockMvc.perform(get("/api/moderacion"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[1].accion").value("RESTAURAR"));
    }

    @Test
    void obtieneModeracionPorId() throws Exception {
        when(moderacionService.buscarPorId(1L)).thenReturn(dto(1L, AccionModeracion.BANEAR));

        mockMvc.perform(get("/api/moderacion/1")).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(1));
    }

    @Test
    void moderacionInexistenteDevuelve404() throws Exception {
        when(moderacionService.buscarPorId(8L)).thenThrow(new RecursoNoEncontradoException("No existe una moderación con ID 8"));

        mockMvc.perform(get("/api/moderacion/8"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensaje").value("No existe una moderación con ID 8"));
    }

    @Test
    void filtraPorModerador() throws Exception {
        when(moderacionService.buscarPorModerador(2L)).thenReturn(List.of(dto(1L, AccionModeracion.BANEAR)));

        mockMvc.perform(get("/api/moderacion/moderador/2")).andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void filtraPorTipo() throws Exception {
        when(moderacionService.buscarPorTipo(TipoContenido.COMENTARIO)).thenReturn(List.of());

        mockMvc.perform(get("/api/moderacion/tipo/COMENTARIO")).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void tipoDesconocidoDevuelve400() throws Exception {
        mockMvc.perform(get("/api/moderacion/tipo/FORO"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje").value("El formato de la solicitud no es válido"));
        verifyNoInteractions(moderacionService);
    }

    @Test
    void consultaHistorialDeContenido() throws Exception {
        when(moderacionService.historialDeContenido(TipoContenido.TEMA, 5L)).thenReturn(List.of(dto(1L, AccionModeracion.BANEAR)));

        mockMvc.perform(get("/api/moderacion/historial/TEMA/5")).andExpect(jsonPath("$[0].idContenido").value(5));
    }

    @Test
    void resumenPorNorma() throws Exception {
        when(moderacionService.resumenPorNorma()).thenReturn(List.of(new ModeracionesPorNorma(1L, "Spam", 4L)));

        mockMvc.perform(get("/api/moderacion/resumen-normas"))
                .andExpect(jsonPath("$[0].norma").value("Spam"))
                .andExpect(jsonPath("$[0].baneos").value(4));
    }

    @Test
    void baneaTemaYResponde201() throws Exception {
        when(moderacionService.banear(eq(TipoContenido.TEMA), eq(5L), any(ModeracionRequest.class)))
                .thenReturn(dto(1L, AccionModeracion.BANEAR));

        mockMvc.perform(post("/api/moderacion/temas/5/banear").contentType(MediaType.APPLICATION_JSON).content(CUERPO_BANEO))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accion").value("BANEAR"));
    }

    @Test
    void restauraTemaYResponde201() throws Exception {
        when(moderacionService.restaurar(eq(TipoContenido.TEMA), eq(5L), any(ModeracionRequest.class)))
                .thenReturn(dto(2L, AccionModeracion.RESTAURAR));

        mockMvc.perform(post("/api/moderacion/temas/5/restaurar").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idModerador\":1,\"motivo\":\"Apelacion\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accion").value("RESTAURAR"));
    }

    @Test
    void baneaComentario() throws Exception {
        when(moderacionService.banear(eq(TipoContenido.COMENTARIO), eq(9L), any(ModeracionRequest.class)))
                .thenReturn(dto(3L, AccionModeracion.BANEAR));

        mockMvc.perform(post("/api/moderacion/comentarios/9/banear").contentType(MediaType.APPLICATION_JSON).content(CUERPO_BANEO))
                .andExpect(status().isCreated());
    }

    @Test
    void restauraComentario() throws Exception {
        when(moderacionService.restaurar(eq(TipoContenido.COMENTARIO), eq(9L), any(ModeracionRequest.class)))
                .thenReturn(dto(4L, AccionModeracion.RESTAURAR));

        mockMvc.perform(post("/api/moderacion/comentarios/9/restaurar").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"idModerador\":1,\"motivo\":\"Apelacion\"}"))
                .andExpect(status().isCreated());
    }

    @Test
    void rolSinPermisoDevuelve403() throws Exception {
        when(moderacionService.banear(eq(TipoContenido.TEMA), eq(5L), any(ModeracionRequest.class)))
                .thenThrow(new AccesoDenegadoException("El usuario juan tiene rol USUARIO"));

        mockMvc.perform(post("/api/moderacion/temas/5/banear").contentType(MediaType.APPLICATION_JSON).content(CUERPO_BANEO))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.estado").value(403))
                .andExpect(jsonPath("$.error").value("Forbidden"));
    }

    @Test
    void reglaDeNegocioDevuelve400() throws Exception {
        when(moderacionService.banear(eq(TipoContenido.TEMA), eq(5L), any(ModeracionRequest.class)))
                .thenThrow(new ReglaNegocioException("Para banear hay que indicar la norma"));

        mockMvc.perform(post("/api/moderacion/temas/5/banear").contentType(MediaType.APPLICATION_JSON).content(CUERPO_BANEO))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje").value("Para banear hay que indicar la norma"));
    }

    @Test
    void servicioCaidoDevuelve503() throws Exception {
        when(moderacionService.banear(eq(TipoContenido.TEMA), eq(5L), any(ModeracionRequest.class)))
                .thenThrow(new ServicioNoDisponibleException("No se pudo conectar con ms-foro"));

        mockMvc.perform(post("/api/moderacion/temas/5/banear").contentType(MediaType.APPLICATION_JSON).content(CUERPO_BANEO))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.estado").value(503))
                .andExpect(jsonPath("$.mensaje").value("No se pudo conectar con ms-foro"));
    }

    @Test
    void banearSinMotivoNiModeradorDevuelve400ConTodosLosCampos() throws Exception {
        mockMvc.perform(post("/api/moderacion/temas/5/banear").contentType(MediaType.APPLICATION_JSON).content("{\"idNorma\":1}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje", containsString("idModerador")))
                .andExpect(jsonPath("$.mensaje", containsString("motivo")));
        verifyNoInteractions(moderacionService);
    }

    @Test
    void motivoMuyLargoDevuelve400() throws Exception {
        String cuerpo = "{\"idModerador\":2,\"idNorma\":1,\"motivo\":\"" + "m".repeat(501) + "\"}";

        mockMvc.perform(post("/api/moderacion/comentarios/9/banear").contentType(MediaType.APPLICATION_JSON).content(cuerpo))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje", containsString("500")));
    }

    @Test
    void actualizaModeracion() throws Exception {
        when(moderacionService.actualizar(eq(1L), any(ModeracionRequest.class))).thenReturn(dto(1L, AccionModeracion.BANEAR));

        mockMvc.perform(put("/api/moderacion/1").contentType(MediaType.APPLICATION_JSON).content(CUERPO_BANEO))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1));
    }

    @Test
    void eliminaModeracionYConfirma() throws Exception {
        mockMvc.perform(delete("/api/moderacion/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mensaje", containsString("eliminado correctamente")));
        verify(moderacionService).eliminar(1L);
    }
}
