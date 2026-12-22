package com.lootlist.local;

import org.junit.jupiter.api.Test;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.http.ResponseEntity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

class LocalControllerTest {

    @Test
    void configJsAvisaAlFrontendQueEstaEnModoLocalYDondeEstaLaApi() {
        LocalController controlador = new LocalController(mock(ConfigurableApplicationContext.class));

        ResponseEntity<String> respuesta = controlador.config();

        assertThat(respuesta.getStatusCode().value()).isEqualTo(200);
        assertThat(respuesta.getBody()).contains("window.LOOTLIST").contains("modo: 'local'").contains("api: '/api'");
        assertThat(respuesta.getHeaders().getCacheControl()).contains("no-store"); // nunca debe quedar en caché
    }
}
