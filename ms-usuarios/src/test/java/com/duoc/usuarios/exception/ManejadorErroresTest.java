package com.duoc.usuarios.exception;

import org.junit.jupiter.api.Test;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpInputMessage;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

class ManejadorErroresTest {

    private final ManejadorErrores manejador = new ManejadorErrores();

    private void verificar(ResponseEntity<Map<String, Object>> respuesta, HttpStatus estado, String mensaje) {
        assertEquals(estado, respuesta.getStatusCode());
        Map<String, Object> cuerpo = respuesta.getBody();
        assertNotNull(cuerpo);
        assertEquals(estado.value(), cuerpo.get("estado"));
        assertEquals(estado.getReasonPhrase(), cuerpo.get("error"));
        assertEquals(mensaje, cuerpo.get("mensaje"));
        assertNotNull(cuerpo.get("fecha"));
    }

    @Test
    void noEncontradoDevuelve404() {
        verificar(manejador.noEncontrado(new RecursoNoEncontradoException("no esta")), HttpStatus.NOT_FOUND, "no esta");
    }

    @Test
    void conflictoDevuelve409() {
        verificar(manejador.conflicto(new ConflictoException("repetido")), HttpStatus.CONFLICT, "repetido");
    }

    @Test
    void credencialesInvalidasDevuelve401() {
        verificar(manejador.credenciales(new CredencialesInvalidasException("mala")), HttpStatus.UNAUTHORIZED, "mala");
    }

    @Test
    void accesoDenegadoDevuelve403() {
        verificar(manejador.accesoDenegado(new AccesoDenegadoException("prohibido")), HttpStatus.FORBIDDEN, "prohibido");
    }

    @Test
    void reglaDeNegocioDevuelve400() {
        verificar(manejador.reglaNegocio(new ReglaNegocioException("regla")), HttpStatus.BAD_REQUEST, "regla");
    }

    @Test
    void formatoInvalidoDevuelve400ConMensajeGenerico() {
        ResponseEntity<Map<String, Object>> porJson = manejador.formatoInvalido(new HttpMessageNotReadableException("json roto", (HttpInputMessage) null));
        ResponseEntity<Map<String, Object>> porTipo = manejador.formatoInvalido(
                new MethodArgumentTypeMismatchException("abc", Long.class, "id", null, null));

        assertEquals(HttpStatus.BAD_REQUEST, porJson.getStatusCode());
        assertEquals(HttpStatus.BAD_REQUEST, porTipo.getStatusCode());
        assertEquals(porJson.getBody().get("mensaje"), porTipo.getBody().get("mensaje"));
    }

    @Test
    void validacionSinErroresDeCampoDevuelveMensajeGenerico() throws Exception {
        BeanPropertyBindingResult resultado = new BeanPropertyBindingResult(new Object(), "datos");
        MethodArgumentNotValidException ex = new MethodArgumentNotValidException(
                new MethodParameter(getClass().getDeclaredMethod("metodoDeEjemplo", String.class), 0), resultado);

        ResponseEntity<Map<String, Object>> respuesta = manejador.validacion(ex);

        assertEquals(HttpStatus.BAD_REQUEST, respuesta.getStatusCode());
        assertNotNull(respuesta.getBody().get("mensaje"));
    }

    @Test
    void validacionUneLosErroresDeCadaCampo() throws Exception {
        BeanPropertyBindingResult resultado = new BeanPropertyBindingResult(new Object(), "datos");
        resultado.addError(new FieldError("datos", "email", "obligatorio"));
        resultado.addError(new FieldError("datos", "nombre", "muy corto"));
        MethodArgumentNotValidException ex = new MethodArgumentNotValidException(
                new MethodParameter(getClass().getDeclaredMethod("metodoDeEjemplo", String.class), 0), resultado);

        ResponseEntity<Map<String, Object>> respuesta = manejador.validacion(ex);

        assertEquals("email: obligatorio; nombre: muy corto", respuesta.getBody().get("mensaje"));
    }

    @SuppressWarnings("unused")
    private void metodoDeEjemplo(String parametro) {
    }
}
