package com.duoc.moderacion.client;

import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.atomic.AtomicReference;

// Servidor HTTP minimo en un puerto libre para probar los clientes REST
class ServidorFalso implements AutoCloseable {

    private final HttpServer servidor;
    final AtomicReference<String> metodo = new AtomicReference<>();
    final AtomicReference<String> ruta = new AtomicReference<>();
    final AtomicReference<String> cuerpo = new AtomicReference<>();

    ServidorFalso(int estado, String respuesta) throws IOException {
        servidor = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        servidor.createContext("/", intercambio -> {
            metodo.set(intercambio.getRequestMethod());
            ruta.set(intercambio.getRequestURI().getPath());
            cuerpo.set(new String(intercambio.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            byte[] bytes = respuesta.getBytes(StandardCharsets.UTF_8);
            intercambio.getResponseHeaders().add("Content-Type", "application/json");
            if (bytes.length == 0) {
                intercambio.sendResponseHeaders(estado, -1);
            } else {
                intercambio.sendResponseHeaders(estado, bytes.length);
                intercambio.getResponseBody().write(bytes);
            }
            intercambio.close();
        });
        servidor.start();
    }

    String url() {
        return "http://127.0.0.1:" + servidor.getAddress().getPort();
    }

    // Direccion de un puerto donde no escucha nadie
    static String urlCaida() throws IOException {
        ServidorFalso temporal = new ServidorFalso(200, "");
        String url = temporal.url();
        temporal.close();
        return url;
    }

    @Override
    public void close() {
        servidor.stop(0);
    }
}
