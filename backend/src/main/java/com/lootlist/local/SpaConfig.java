package com.lootlist.local;

import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.resource.PathResourceResolver;

import java.io.IOException;

/**
 * Sirve el frontend de Angular (compilado dentro del jar, en /static). Cualquier ruta que no sea un archivo
 * (por ejemplo /login) devuelve index.html para que el Router de Angular la resuelva; /api/** nunca cae acá.
 */
@Configuration
@Profile("local")
public class SpaConfig implements WebMvcConfigurer {

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/**")
                .addResourceLocations("classpath:/static/")
                .resourceChain(true)
                .addResolver(new PathResourceResolver() {
                    @Override
                    protected Resource getResource(String ruta, Resource ubicacion) throws IOException {
                        if (ruta.startsWith("api/")) return null; // una ruta de API inexistente debe dar 404, no la página
                        Resource pedido = ubicacion.createRelative(ruta);
                        return pedido.exists() && pedido.isReadable() ? pedido : new ClassPathResource("static/index.html");
                    }
                });
    }
}
