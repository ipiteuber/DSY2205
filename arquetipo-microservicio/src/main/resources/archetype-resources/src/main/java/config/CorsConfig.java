#set( $d = '$' )
package ${package}.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

// CORS para que el frontend en Angular pueda llamar a la API desde el navegador.
// Acepta patrones como http://*.direct.labs.play-with-docker.com para la nube de Docker
@Configuration
public class CorsConfig implements WebMvcConfigurer {

    @Value("${d}{cors.origenes:http://localhost:4200}")
    private String[] origenes;

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
                .allowedOriginPatterns(origenes)
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS");
    }
}
