package com.lootlist.local;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/**
 * Levanta la aplicación COMPLETA con el perfil "local" (la versión de escritorio): Flyway con el esquema H2, Hibernate,
 * una base en un archivo temporal, fotos en una carpeta temporal, sin login. Es la prueba que más se parece a ejecutar
 * el programa instalado.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("local")
class LocalModeIntegrationTest {

    static Path datos;

    @DynamicPropertySource
    static void carpetaDeDatos(DynamicPropertyRegistry registry) throws IOException {
        datos = Files.createTempDirectory("lootlist-local-test");
        registry.add("LOOTLIST_DATA", () -> datos.toString().replace('\\', '/'));
    }

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    private JsonNode obtener(String ruta) throws Exception {
        String cuerpo = mvc.perform(get(ruta)).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        return json.readTree(cuerpo);
    }

    private byte[] png() throws IOException {
        ByteArrayOutputStream salida = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(900, 600, BufferedImage.TYPE_INT_RGB), "png", salida);
        return salida.toByteArray();
    }

    @Test
    void configJsLeAvisaAlFrontendQueEstaEnModoLocal() throws Exception {
        MockHttpServletResponse res = mvc.perform(get("/config.js")).andReturn().getResponse();

        assertThat(res.getStatus()).isEqualTo(200);
        assertThat(res.getContentType()).contains("javascript");
        assertThat(res.getContentAsString()).contains("modo: 'local'").contains("api: '/api'");
    }

    @Test
    void sinLoginYaHayUnaCarpetaGeneral() throws Exception {
        JsonNode carpetas = obtener("/api/carpetas");

        assertThat(carpetas.size()).isGreaterThanOrEqualTo(1);
        assertThat(carpetas.get(0).get("nombre").asText()).isEqualTo("General");
    }

    @Test
    void sePuedeCrearUnProductoConFotoSinAutenticarse() throws Exception {
        long carpeta = obtener("/api/carpetas").get(0).get("id").asLong();
        Map<String, Object> datosProducto = Map.of("nombre", "Teclado", "precioEstimado", 100.5, "descripcion", "mecánico",
                "urgencia", "ROJO", "links", List.of("https://tienda.com/a"), "quitarFoto", false);

        MockHttpServletResponse res = mvc.perform(multipart(HttpMethod.POST, "/api/carpetas/" + carpeta + "/productos")
                        .file(new MockMultipartFile("datos", "", MediaType.APPLICATION_JSON_VALUE, json.writeValueAsBytes(datosProducto)))
                        .file(new MockMultipartFile("foto", "foto.png", "image/png", png())))
                .andReturn().getResponse();

        assertThat(res.getStatus()).isEqualTo(201);
        String clave = json.readTree(res.getContentAsString(StandardCharsets.UTF_8)).get("fotoClave").asText();
        assertThat(clave).matches("^[0-9a-f]{32}\\.jpg$");
        assertThat(datos.resolve("fotos").resolve(clave)).exists(); // quedó en la carpeta de datos del usuario
        assertThat(mvc.perform(get("/api/fotos/" + clave)).andReturn().getResponse().getStatus()).isEqualTo(200);
    }

    @Test
    void laBaseDeDatosEsUnArchivoDentroDeLaCarpetaDeDatos() throws Exception {
        obtener("/api/carpetas"); // la base ya está abierta
        assertThat(datos.resolve("db")).isDirectory();
        assertThat(Files.list(datos.resolve("db")).anyMatch(p -> p.getFileName().toString().startsWith("lootlist"))).isTrue();
    }

    @Test
    void lasRutasDelFrontendDevuelvenIndexHtmlParaQueResuelvaElRouterDeAngular() throws Exception {
        MockHttpServletResponse res = mvc.perform(get("/login")).andReturn().getResponse();

        assertThat(res.getStatus()).isEqualTo(200);
        assertThat(res.getContentAsString(StandardCharsets.UTF_8)).contains("app-root");
    }

    @Test
    void unaRutaDeApiInexistenteDa404EnJsonYNoLaPaginaDelFrontend() throws Exception {
        MockHttpServletResponse res = mvc.perform(get("/api/no-existe")).andReturn().getResponse();

        assertThat(res.getStatus()).isEqualTo(404);
        assertThat(res.getContentAsString(StandardCharsets.UTF_8)).doesNotContain("app-root");
    }

    @Test
    void enModoLocalNoExisteElLogin() throws Exception {
        int estado = mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content("{\"username\":\"a\",\"password\":\"b\"}")).andReturn().getResponse().getStatus();

        assertThat(estado).isIn(404, 405);
    }
}
