package com.duoc.usuarios.controller;

import com.duoc.usuarios.dto.LoginResponse;
import com.duoc.usuarios.dto.RolDTO;
import com.duoc.usuarios.dto.UsuarioDTO;
import com.duoc.usuarios.dto.UsuariosPorRol;
import com.duoc.usuarios.exception.AccesoDenegadoException;
import com.duoc.usuarios.exception.ConflictoException;
import com.duoc.usuarios.exception.CredencialesInvalidasException;
import com.duoc.usuarios.exception.ManejadorErrores;
import com.duoc.usuarios.exception.RecursoNoEncontradoException;
import com.duoc.usuarios.exception.ReglaNegocioException;
import com.duoc.usuarios.service.RolService;
import com.duoc.usuarios.service.UsuarioService;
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
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@ExtendWith(MockitoExtension.class)
class UsuarioControllerTest {

    private static final String USUARIO_VALIDO = """
            {"nombreUsuario":"pia","email":"pia@duoc.cl","password":"Clave2026",
             "nombreCompleto":"Pia Perez","idRol":1,"activo":true}""";

    @Mock
    private UsuarioService usuarioService;
    @Mock
    private RolService rolService;

    private MockMvc mockMvc;

    @BeforeEach
    void preparar() {
        mockMvc = MockMvcBuilders
                .standaloneSetup(new UsuarioController(usuarioService), new AuthController(usuarioService),
                        new RolController(rolService))
                .setControllerAdvice(new ManejadorErrores())
                .build();
    }

    private UsuarioDTO dto(Long id, String nombre) {
        return UsuarioDTO.builder().id(id).nombreUsuario(nombre).email(nombre + "@duoc.cl")
                .nombreCompleto("Nombre " + nombre).rol(RolDTO.builder().id(1L).nombre("ADMIN").build())
                .activo(true).build();
    }

    @Test
    void listarDevuelveLosUsuarios() throws Exception {
        when(usuarioService.listar()).thenReturn(List.of(dto(1L, "a"), dto(2L, "b")));

        mockMvc.perform(get("/api/usuarios"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[1].nombreUsuario").value("b"));
    }

    @Test
    void obtenerInexistenteDevuelve404ConElMensaje() throws Exception {
        when(usuarioService.buscarPorId(9L)).thenThrow(new RecursoNoEncontradoException("No existe un usuario con ID 9"));

        mockMvc.perform(get("/api/usuarios/9"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.estado").value(404))
                .andExpect(jsonPath("$.mensaje").value("No existe un usuario con ID 9"));
    }

    @Test
    void idNoNumericoDevuelve400() throws Exception {
        mockMvc.perform(get("/api/usuarios/abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.estado").value(400));
    }

    @Test
    void filtrosPorRolEstadoYTextoDevuelvenLaLista() throws Exception {
        when(usuarioService.buscarPorRol("admin")).thenReturn(List.of(dto(1L, "a")));
        when(usuarioService.buscarPorEstado(false)).thenReturn(List.of());
        when(usuarioService.buscarPorTexto("pia")).thenReturn(List.of(dto(3L, "pia")));

        mockMvc.perform(get("/api/usuarios/rol/admin")).andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/usuarios/estado/false")).andExpect(jsonPath("$", hasSize(0)));
        mockMvc.perform(get("/api/usuarios/buscar").param("texto", "pia"))
                .andExpect(jsonPath("$[0].nombreUsuario").value("pia"));
    }

    @Test
    void buscarSinTextoDevuelve400() throws Exception {
        mockMvc.perform(get("/api/usuarios/buscar")).andExpect(status().isBadRequest());
    }

    @Test
    void resumenPorRolDevuelveLasCantidades() throws Exception {
        when(usuarioService.resumenPorRol()).thenReturn(List.of(new UsuariosPorRol("ADMIN", 4L)));

        mockMvc.perform(get("/api/usuarios/resumen-roles"))
                .andExpect(jsonPath("$[0].rol").value("ADMIN"))
                .andExpect(jsonPath("$[0].cantidad").value(4));
    }

    @Test
    void crearDevuelve201ConElUsuario() throws Exception {
        when(usuarioService.crear(any())).thenReturn(dto(1L, "pia"));

        mockMvc.perform(post("/api/usuarios").contentType(MediaType.APPLICATION_JSON).content(USUARIO_VALIDO))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());
    }

    @Test
    void crearConDatosInvalidosDevuelve400ConElDetalleDeCampos() throws Exception {
        mockMvc.perform(post("/api/usuarios").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombreUsuario":"ab","email":"no-es-email","password":"123","nombreCompleto":"","idRol":null}"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje").value(containsString("nombreUsuario")))
                .andExpect(jsonPath("$.mensaje").value(containsString("email")))
                .andExpect(jsonPath("$.mensaje").value(containsString("idRol")));
    }

    @Test
    void crearConJsonRotoDevuelve400() throws Exception {
        mockMvc.perform(post("/api/usuarios").contentType(MediaType.APPLICATION_JSON).content("{no es json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.estado").value(400));
    }

    @Test
    void crearDuplicadoDevuelve409() throws Exception {
        when(usuarioService.crear(any())).thenThrow(new ConflictoException("El nombre de usuario pia ya esta en uso"));

        mockMvc.perform(post("/api/usuarios").contentType(MediaType.APPLICATION_JSON).content(USUARIO_VALIDO))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("Conflict"));
    }

    @Test
    void crearSinPasswordPorReglaDeNegocioDevuelve400() throws Exception {
        when(usuarioService.crear(any())).thenThrow(new ReglaNegocioException("falta la clave"));

        mockMvc.perform(post("/api/usuarios").contentType(MediaType.APPLICATION_JSON).content(USUARIO_VALIDO))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje").value("falta la clave"));
    }

    @Test
    void actualizarDevuelveElUsuarioModificado() throws Exception {
        when(usuarioService.actualizar(any(), any())).thenReturn(dto(1L, "pia"));

        mockMvc.perform(put("/api/usuarios/1").contentType(MediaType.APPLICATION_JSON).content(USUARIO_VALIDO))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombreUsuario").value("pia"));
    }

    @Test
    void actualizarInexistenteDevuelve404() throws Exception {
        when(usuarioService.actualizar(any(), any())).thenThrow(new RecursoNoEncontradoException("no existe"));

        mockMvc.perform(put("/api/usuarios/9").contentType(MediaType.APPLICATION_JSON).content(USUARIO_VALIDO))
                .andExpect(status().isNotFound());
    }

    @Test
    void eliminarDevuelveMensajeConElId() throws Exception {
        mockMvc.perform(delete("/api/usuarios/4"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mensaje").value("Usuario con ID 4 eliminado correctamente"));
        verify(usuarioService).eliminar(4L);
    }

    @Test
    void eliminarInexistenteDevuelve404() throws Exception {
        doThrow(new RecursoNoEncontradoException("no existe")).when(usuarioService).eliminar(9L);

        mockMvc.perform(delete("/api/usuarios/9")).andExpect(status().isNotFound());
    }

    @Test
    void loginCorrectoDevuelve200() throws Exception {
        when(usuarioService.login(any())).thenReturn(new LoginResponse(1L, "pia", "Pia Perez", "ADMIN", "ok"));

        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"usuario":"pia","password":"Clave2026"}"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rol").value("ADMIN"));
    }

    @Test
    void loginConCredencialesMalasDevuelve401() throws Exception {
        when(usuarioService.login(any())).thenThrow(new CredencialesInvalidasException("incorrectos"));

        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"usuario":"pia","password":"mala"}"""))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.mensaje").value("incorrectos"));
    }

    @Test
    void loginDeCuentaDesactivadaDevuelve403() throws Exception {
        when(usuarioService.login(any())).thenThrow(new AccesoDenegadoException("cuenta desactivada"));

        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"usuario":"pia","password":"Clave2026"}"""))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.estado").value(403));
    }

    @Test
    void loginSinCamposDevuelve400() throws Exception {
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje").value(containsString("usuario")))
                .andExpect(jsonPath("$.mensaje").value(containsString("password")));
    }

    @Test
    void rolesListarObtenerYCrear() throws Exception {
        RolDTO admin = RolDTO.builder().id(1L).nombre("ADMIN").descripcion("Admin").build();
        when(rolService.listar()).thenReturn(List.of(admin));
        when(rolService.buscarPorId(1L)).thenReturn(admin);
        when(rolService.crear(any())).thenReturn(admin);

        mockMvc.perform(get("/api/roles")).andExpect(jsonPath("$", hasSize(1)));
        mockMvc.perform(get("/api/roles/1")).andExpect(jsonPath("$.nombre").value("ADMIN"));
        mockMvc.perform(post("/api/roles").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"admin","descripcion":"Admin"}"""))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(1));
    }

    @Test
    void crearRolSinNombreDevuelve400() throws Exception {
        mockMvc.perform(post("/api/roles").contentType(MediaType.APPLICATION_JSON).content("""
                        {"nombre":"","descripcion":"x"}"""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje").value(containsString("nombre")));
    }

    @Test
    void actualizarRolDevuelveElRolModificado() throws Exception {
        when(rolService.actualizar(any(), any())).thenReturn(RolDTO.builder().id(2L).nombre("EDITOR").build());

        mockMvc.perform(put("/api/roles/2").contentType(MediaType.APPLICATION_JSON).content("""
                        {"nombre":"editor"}"""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("EDITOR"));
    }

    @Test
    void rolInexistenteDevuelve404() throws Exception {
        when(rolService.buscarPorId(9L)).thenThrow(new RecursoNoEncontradoException("no existe el rol"));

        mockMvc.perform(get("/api/roles/9"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.mensaje").value("no existe el rol"));
    }

    @Test
    void eliminarRolDevuelveMensajeConElId() throws Exception {
        mockMvc.perform(delete("/api/roles/2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mensaje").value("Rol con ID 2 eliminado correctamente"));
    }

    @Test
    void eliminarRolConUsuariosDevuelve409() throws Exception {
        doThrow(new ConflictoException("tiene usuarios")).when(rolService).eliminar(1L);

        mockMvc.perform(delete("/api/roles/1")).andExpect(status().isConflict());
    }
}
