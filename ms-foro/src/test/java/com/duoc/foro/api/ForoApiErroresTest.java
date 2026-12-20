package com.duoc.foro.api;

import com.duoc.foro.client.UsuarioClient;
import com.duoc.foro.dto.UsuarioRemoto;
import com.duoc.foro.exception.ServicioNoDisponibleException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

// Recorre los endpoints de punta a punta con H2, sobre todo las rutas de error
@SpringBootTest
@AutoConfigureMockMvc
@DirtiesContext(classMode = DirtiesContext.ClassMode.BEFORE_EACH_TEST_METHOD)
class ForoApiErroresTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private UsuarioClient usuarioClient;

    @BeforeEach
    void datosBase() throws Exception {
        when(usuarioClient.validarUsuarioActivo(anyLong())).thenReturn(new UsuarioRemoto(3L, "juanito_dev", true));
        json(post("/api/categorias"), """
                {"nombre":"Tecnología","descripcion":"Gadgets"}""").andExpect(status().isCreated());
        json(post("/api/temas"), """
                {"titulo":"Primer tema","contenido":"Contenido","idCategoria":1,"idUsuario":3}""")
                .andExpect(status().isCreated());
        json(post("/api/temas/1/comentarios"), """
                {"contenido":"Primer comentario","idUsuario":3}""").andExpect(status().isCreated());
    }

    @Test
    void categoriaDuplicadaDevuelveConflicto() throws Exception {
        json(post("/api/categorias"), """
                {"nombre":"tecnología"}""")
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.estado").value(409));
    }

    @Test
    void categoriaInexistenteDevuelve404() throws Exception {
        mockMvc.perform(get("/api/categorias/99"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensaje").value("No existe una categoría con ID 99"));
        json(put("/api/categorias/99"), """
                {"nombre":"X"}""").andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/categorias/99")).andExpect(status().isNotFound());
    }

    @Test
    void crudDeCategorias() throws Exception {
        mockMvc.perform(get("/api/categorias")).andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/categorias/1")).andExpect(jsonPath("$.nombre").value("Tecnología"));
        json(put("/api/categorias/1"), """
                {"nombre":"Ciencia","descripcion":"Otra"}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Ciencia"));
        json(post("/api/categorias"), """
                {"nombre":"Vacia"}""").andExpect(status().isCreated());
        mockMvc.perform(delete("/api/categorias/2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mensaje").value(containsString("eliminada")));
    }

    @Test
    void validacionDeCategoriaDevuelve400ConDetalle() throws Exception {
        json(post("/api/categorias"), """
                {"nombre":""}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje").value(containsString("nombre")));
    }

    @Test
    void validacionDeTemaDevuelve400() throws Exception {
        json(post("/api/temas"), """
                {"titulo":"abc","contenido":"","idCategoria":null,"idUsuario":null}""")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje").value(containsString("titulo")))
                .andExpect(jsonPath("$.mensaje").value(containsString(";")));
    }

    @Test
    void jsonMalFormadoDevuelve400() throws Exception {
        json(post("/api/temas"), "{no es json")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje").value("El formato de la solicitud no es válido"));
    }

    @Test
    void estadoInvalidoDevuelve400() throws Exception {
        json(patch("/api/temas/1/estado"), """
                {"estado":"OTRO"}""").andExpect(status().isBadRequest());
        json(patch("/api/temas/1/estado"), "{}").andExpect(status().isBadRequest());
    }

    @Test
    void idConTipoIncorrectoDevuelve400() throws Exception {
        mockMvc.perform(get("/api/temas/abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.estado").value(400));
    }

    @Test
    void sinMsUsuariosDevuelve503() throws Exception {
        when(usuarioClient.validarUsuarioActivo(anyLong()))
                .thenThrow(new ServicioNoDisponibleException("No se pudo conectar con ms-usuarios"));
        json(post("/api/temas"), """
                {"titulo":"Otro tema","contenido":"x","idCategoria":1,"idUsuario":3}""")
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.error").value("Service Unavailable"));
        json(post("/api/temas/1/comentarios"), """
                {"contenido":"x","idUsuario":3}""").andExpect(status().isServiceUnavailable());
    }

    @Test
    void temaInexistenteDevuelve404() throws Exception {
        mockMvc.perform(get("/api/temas/99")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/temas/99/comentarios")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/temas/categoria/99")).andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/temas/99")).andExpect(status().isNotFound());
        json(patch("/api/temas/99/estado"), """
                {"estado":"BANEADO"}""").andExpect(status().isNotFound());
        json(post("/api/temas/99/comentarios"), """
                {"contenido":"x","idUsuario":3}""").andExpect(status().isNotFound());
        json(post("/api/temas"), """
                {"titulo":"Titulo ok","contenido":"x","idCategoria":99,"idUsuario":3}""")
                .andExpect(status().isNotFound());
    }

    @Test
    void consultasDeTemas() throws Exception {
        mockMvc.perform(get("/api/temas")).andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/temas/usuario/3")).andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/temas/populares")).andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/temas/baneados")).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(get("/api/temas/categoria/1")).andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/temas/1/comentarios")).andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/temas/buscar")).andExpect(status().isBadRequest());
    }

    @Test
    void autorEditaYLuegoEliminaElTema() throws Exception {
        json(put("/api/temas/1"), """
                {"titulo":"Titulo editado","contenido":"nuevo","idCategoria":1,"idUsuario":3}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.titulo").value("Titulo editado"));
        mockMvc.perform(delete("/api/temas/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mensaje").value(containsString("eliminados")));
        mockMvc.perform(get("/api/comentarios")).andExpect(jsonPath("$", hasSize(0)));
    }

    @Test
    void crudDeComentarios() throws Exception {
        mockMvc.perform(get("/api/comentarios")).andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/comentarios/1")).andExpect(jsonPath("$.idTema").value(1));
        mockMvc.perform(get("/api/comentarios/usuario/3")).andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/comentarios/baneados")).andExpect(jsonPath("$", hasSize(0)));
        json(put("/api/comentarios/1"), """
                {"contenido":"Editado","idUsuario":3}""")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contenido").value("Editado"));
        json(patch("/api/comentarios/1/estado"), """
                {"estado":"BANEADO"}""").andExpect(jsonPath("$.estado").value("BANEADO"));
        mockMvc.perform(get("/api/comentarios/baneados")).andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(delete("/api/comentarios/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mensaje").value(containsString("eliminado")));
    }

    @Test
    void erroresDeComentarios() throws Exception {
        mockMvc.perform(get("/api/comentarios/99")).andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/comentarios/99")).andExpect(status().isNotFound());
        json(put("/api/comentarios/1"), """
                {"contenido":"Ajeno","idUsuario":4}""").andExpect(status().isForbidden());
        json(put("/api/comentarios/1"), """
                {"contenido":"","idUsuario":3}""").andExpect(status().isBadRequest());
        json(patch("/api/comentarios/99/estado"), """
                {"estado":"BANEADO"}""").andExpect(status().isNotFound());
    }

    @Test
    void corsPermiteElOrigenConfigurado() throws Exception {
        mockMvc.perform(options("/api/temas")
                        .header("Origin", "http://localhost:4200")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:4200"));
    }

    private org.springframework.test.web.servlet.ResultActions json(MockHttpServletRequestBuilder request, String body)
            throws Exception {
        return mockMvc.perform(request.contentType(MediaType.APPLICATION_JSON).content(body));
    }
}
