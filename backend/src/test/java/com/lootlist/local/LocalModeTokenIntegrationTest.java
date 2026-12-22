package com.lootlist.local;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;

/** Igual que la versión de escritorio instalada: el lanzador define un token y solo quien lo conoce puede usar la API. */
@SpringBootTest(properties = "app.local.token=token-de-prueba")
@AutoConfigureMockMvc
@ActiveProfiles("local")
class LocalModeTokenIntegrationTest {

    @DynamicPropertySource
    static void carpetaDeDatos(DynamicPropertyRegistry registry) throws IOException {
        String carpeta = Files.createTempDirectory("lootlist-local-token-test").toString().replace('\\', '/');
        registry.add("LOOTLIST_DATA", () -> carpeta);
    }

    @Autowired MockMvc mvc;

    @Test
    void laApiSinElTokenDa403() throws Exception {
        MockHttpServletResponse res = mvc.perform(get("/api/carpetas")).andReturn().getResponse();

        assertThat(res.getStatus()).isEqualTo(403);
        assertThat(res.getContentAsString(StandardCharsets.UTF_8)).contains("Acceso denegado");
    }

    @Test
    void laApiConElTokenCorrectoFunciona() throws Exception {
        MockHttpServletResponse res = mvc.perform(get("/api/carpetas").header("X-Lootlist-Token", "token-de-prueba"))
                .andReturn().getResponse();

        assertThat(res.getStatus()).isEqualTo(200);
        assertThat(res.getContentAsString(StandardCharsets.UTF_8)).contains("General");
    }

    @Test
    void lasFotosYLaApiExigenTokenPeroLaPaginaYConfigJsNo() throws Exception {
        assertThat(mvc.perform(get("/api/fotos/" + "0".repeat(32) + ".jpg")).andReturn().getResponse().getStatus()).isEqualTo(403);
        assertThat(mvc.perform(get("/config.js")).andReturn().getResponse().getStatus()).isEqualTo(200);
        assertThat(mvc.perform(get("/")).andReturn().getResponse().getStatus()).isEqualTo(200);
    }
}
