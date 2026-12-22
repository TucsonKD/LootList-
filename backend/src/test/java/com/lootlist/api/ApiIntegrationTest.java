package com.lootlist.api;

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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMultipartHttpServletRequestBuilder;

import javax.imageio.ImageIO;
import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Prueba la API completa (seguridad + controladores + servicios + base H2 + fotos en disco) a través de HTTP simulado. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiIntegrationTest {

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    // ------------------------------------------------------------------ helpers
    private String usuarioNuevo() {
        return "user_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
    }

    private JsonNode llamar(MockHttpServletRequestBuilder req, String token, Object body, int esperado) throws Exception {
        if (token != null) req.header("Authorization", "Bearer " + token);
        if (body != null) {
            req.contentType(MediaType.APPLICATION_JSON)
               .content(body instanceof String s ? s : json.writeValueAsString(body));
        }
        String res = mvc.perform(req).andExpect(status().is(esperado)).andReturn()
                .getResponse().getContentAsString(StandardCharsets.UTF_8);
        return res.isBlank() ? json.nullNode() : json.readTree(res);
    }

    private String registrar(String usuario) throws Exception {
        JsonNode r = llamar(post("/api/auth/registro"), null,
                Map.of("username", usuario, "password", "secreto123"), 201);
        return r.get("token").asText();
    }

    private long primeraCarpeta(String token) throws Exception {
        return llamar(get("/api/carpetas"), token, null, 200).get(0).get("id").asLong();
    }

    private Map<String, Object> datos(String nombre, String precio, String urgencia) {
        Map<String, Object> d = new HashMap<>();
        d.put("nombre", nombre);
        d.put("precioEstimado", new BigDecimal(precio));
        d.put("descripcion", "desc");
        d.put("urgencia", urgencia);
        d.put("links", List.of("https://ejemplo.com/a"));
        return d;
    }

    /** Crear y editar productos viajan como multipart: parte "datos" (JSON) y parte "foto" (opcional). */
    private MockHttpServletRequestBuilder conProducto(HttpMethod metodo, String url, Map<String, Object> datos,
                                                      MockMultipartFile foto) throws Exception {
        MockMultipartHttpServletRequestBuilder b = multipart(metodo, url)
                .file(new MockMultipartFile("datos", "", MediaType.APPLICATION_JSON_VALUE, json.writeValueAsBytes(datos)));
        if (foto != null) b.file(foto);
        return b;
    }

    private byte[] png(int ancho, int alto, Color color) throws IOException {
        BufferedImage img = new BufferedImage(ancho, alto, BufferedImage.TYPE_INT_RGB);
        var g = img.createGraphics();
        g.setColor(color);
        g.fillRect(0, 0, ancho, alto);
        g.dispose();
        ByteArrayOutputStream salida = new ByteArrayOutputStream();
        ImageIO.write(img, "png", salida);
        return salida.toByteArray();
    }

    private MockMultipartFile foto(Color color) throws IOException {
        return new MockMultipartFile("foto", "foto.png", "image/png", png(1200, 600, color));
    }

    private JsonNode crearProducto(String token, long carpetaId, String nombre, String precio, MockMultipartFile foto)
            throws Exception {
        return llamar(conProducto(HttpMethod.POST, "/api/carpetas/" + carpetaId + "/productos",
                datos(nombre, precio, "ROJO"), foto), token, null, 201);
    }

    private long crearProductoSimple(String token, long carpetaId, String nombre, String precio) throws Exception {
        return crearProducto(token, carpetaId, nombre, precio, null).get("id").asLong();
    }

    private MockHttpServletResponse pedirFoto(String clave) throws Exception {
        return mvc.perform(get("/api/fotos/" + clave)).andReturn().getResponse(); // sin token, como lo hace un <img>
    }

    // ------------------------------------------------------------------ autenticación
    @Test
    void sinTokenDevuelve401EnFormatoJson() throws Exception {
        JsonNode e = llamar(get("/api/carpetas"), null, null, 401);
        assertThat(e.get("status").asInt()).isEqualTo(401);
        assertThat(e.get("mensaje").asText()).isEqualTo("Necesitás iniciar sesión");
    }

    @Test
    void tokenInvalidoDevuelve401() throws Exception {
        llamar(get("/api/carpetas"), "abc.def.ghi", null, 401);
    }

    @Test
    void registrarCreaLaCarpetaGeneral() throws Exception {
        String token = registrar(usuarioNuevo());
        JsonNode carpetas = llamar(get("/api/carpetas"), token, null, 200);
        assertThat(carpetas.size()).isEqualTo(1);
        assertThat(carpetas.get(0).get("nombre").asText()).isEqualTo("General");
        assertThat(carpetas.get(0).get("items").asInt()).isZero();
    }

    @Test
    void registrarUnUsuarioRepetidoDevuelve409AunqueCambienLasMayusculas() throws Exception {
        String usuario = usuarioNuevo();
        registrar(usuario);
        JsonNode e = llamar(post("/api/auth/registro"), null,
                Map.of("username", usuario.toUpperCase(), "password", "secreto123"), 409);
        assertThat(e.get("mensaje").asText()).isEqualTo("Ese usuario ya existe");
    }

    @Test
    void registrarConDatosInvalidosDevuelve400ConDetalles() throws Exception {
        JsonNode e = llamar(post("/api/auth/registro"), null, Map.of("username", "a!", "password", "123"), 400);
        assertThat(e.get("detalles").has("username")).isTrue();
        assertThat(e.get("detalles").has("password")).isTrue();
    }

    @Test
    void loginConClaveIncorrectaDevuelve401() throws Exception {
        String usuario = usuarioNuevo();
        registrar(usuario);
        JsonNode e = llamar(post("/api/auth/login"), null, Map.of("username", usuario, "password", "incorrecta"), 401);
        assertThat(e.get("mensaje").asText()).isEqualTo("Usuario o contraseña incorrectos");
    }

    @Test
    void loginCorrectoDevuelveTokenYNoDistingueMayusculas() throws Exception {
        String usuario = usuarioNuevo();
        registrar(usuario);
        JsonNode r = llamar(post("/api/auth/login"), null,
                Map.of("username", usuario.toUpperCase(), "password", "secreto123"), 200);
        assertThat(r.get("token").asText()).isNotBlank();
        assertThat(r.get("username").asText()).isEqualTo(usuario);
    }

    // ------------------------------------------------------------------ aislamiento entre usuarios
    @Test
    void unUsuarioNoPuedeVerNiModificarLoDeOtro() throws Exception {
        String tokenA = registrar(usuarioNuevo());
        String tokenB = registrar(usuarioNuevo());
        long carpetaA = primeraCarpeta(tokenA);
        JsonNode productoA = crearProducto(tokenA, carpetaA, "Teclado", "100.00", foto(Color.RED));
        long idA = productoA.get("id").asLong();
        String claveA = productoA.get("fotoClave").asText();

        llamar(get("/api/carpetas/" + carpetaA + "/productos"), tokenB, null, 404);
        llamar(conProducto(HttpMethod.POST, "/api/carpetas/" + carpetaA + "/productos", datos("Intruso", "1", "VERDE"), null), tokenB, null, 404);
        llamar(conProducto(HttpMethod.PUT, "/api/productos/" + idA, datos("Hackeado", "1", "VERDE"), foto(Color.BLUE)), tokenB, null, 404);
        llamar(delete("/api/productos/" + idA), tokenB, null, 404);
        llamar(delete("/api/carpetas/" + carpetaA), tokenB, null, 404);

        for (JsonNode c : llamar(get("/api/carpetas"), tokenB, null, 200)) {
            assertThat(c.get("id").asLong()).isNotEqualTo(carpetaA);
        }
        JsonNode delDueno = llamar(get("/api/carpetas/" + carpetaA + "/productos"), tokenA, null, 200);
        assertThat(delDueno.size()).isEqualTo(1);
        assertThat(delDueno.get(0).get("nombre").asText()).isEqualTo("Teclado");
        assertThat(delDueno.get(0).get("fotoClave").asText()).isEqualTo(claveA); // la foto del dueño sigue intacta
        assertThat(pedirFoto(claveA).getStatus()).isEqualTo(200);
    }

    // ------------------------------------------------------------------ productos
    @Test
    void crudDeProductosActualizaElTotalDeLaCarpeta() throws Exception {
        String token = registrar(usuarioNuevo());
        long carpeta = primeraCarpeta(token);
        long p1 = crearProductoSimple(token, carpeta, "Teclado", "100.50");
        long p2 = crearProductoSimple(token, carpeta, "Mouse", "49.50");

        JsonNode resumen = llamar(get("/api/carpetas"), token, null, 200).get(0);
        assertThat(resumen.get("total").decimalValue()).isEqualByComparingTo("150.00");
        assertThat(resumen.get("items").asInt()).isEqualTo(2);

        JsonNode editado = llamar(conProducto(HttpMethod.PUT, "/api/productos/" + p1,
                datos("  Teclado v2 ", "80.00", "AMARILLO"), null), token, null, 200);
        assertThat(editado.get("nombre").asText()).isEqualTo("Teclado v2");
        assertThat(editado.get("urgencia").asText()).isEqualTo("AMARILLO");

        resumen = llamar(get("/api/carpetas"), token, null, 200).get(0);
        assertThat(resumen.get("total").decimalValue()).isEqualByComparingTo("129.50");

        llamar(delete("/api/productos/" + p2), token, null, 204);
        resumen = llamar(get("/api/carpetas"), token, null, 200).get(0);
        assertThat(resumen.get("items").asInt()).isEqualTo(1);
    }

    @Test
    void crearProductoInvalidoDevuelve400ConDetallesPorCampo() throws Exception {
        String token = registrar(usuarioNuevo());
        long carpeta = primeraCarpeta(token);
        Map<String, Object> malo = datos("  ", "1", "VERDE");
        malo.put("precioEstimado", new BigDecimal("-1"));
        malo.put("links", List.of("ftp://no-valido"));

        JsonNode e = llamar(conProducto(HttpMethod.POST, "/api/carpetas/" + carpeta + "/productos", malo, null), token, null, 400);

        List<String> campos = new ArrayList<>();
        e.get("detalles").fieldNames().forEachRemaining(campos::add);
        assertThat(campos).contains("nombre", "precioEstimado");
        assertThat(campos).anyMatch(c -> c.startsWith("links"));
    }

    @Test
    void crearSinLaParteDatosDevuelve400() throws Exception {
        String token = registrar(usuarioNuevo());
        long carpeta = primeraCarpeta(token);

        llamar(multipart(HttpMethod.POST, "/api/carpetas/" + carpeta + "/productos").file(foto(Color.RED)), token, null, 400);
    }

    // ------------------------------------------------------------------ fotos
    @Test
    void laFotoSeGuardaComoArchivoYSeSirveSinToken() throws Exception {
        String token = registrar(usuarioNuevo());
        long carpeta = primeraCarpeta(token);

        JsonNode creado = crearProducto(token, carpeta, "Teclado", "100.00", foto(Color.RED));

        assertThat(creado.has("foto")).isFalse(); // ya no viaja la imagen dentro del JSON
        String clave = creado.get("fotoClave").asText();
        assertThat(clave).matches("^[0-9a-f]{32}\\.jpg$");

        MockHttpServletResponse res = pedirFoto(clave);
        assertThat(res.getStatus()).isEqualTo(200);
        assertThat(res.getContentType()).isEqualTo("image/jpeg");
        assertThat(res.getHeader("Cache-Control")).contains("immutable");
        byte[] bytes = res.getContentAsByteArray();
        assertThat(bytes[0] & 0xFF).isEqualTo(0xFF); // es un JPEG real
        assertThat(bytes[1] & 0xFF).isEqualTo(0xD8);
        BufferedImage img = ImageIO.read(new java.io.ByteArrayInputStream(bytes));
        assertThat(img.getWidth()).isEqualTo(800); // 1200x600 se redujo a 800x400
        assertThat(img.getHeight()).isEqualTo(400);

        JsonNode lista = llamar(get("/api/carpetas/" + carpeta + "/productos"), token, null, 200);
        assertThat(lista.get(0).get("fotoClave").asText()).isEqualTo(clave);
    }

    @Test
    void unProductoSinFotoTieneFotoClaveNula() throws Exception {
        String token = registrar(usuarioNuevo());
        JsonNode creado = crearProducto(token, primeraCarpeta(token), "Mouse", "10", null);
        assertThat(creado.get("fotoClave").isNull()).isTrue();
    }

    @Test
    void reemplazarLaFotoBorraElArchivoAnterior() throws Exception {
        String token = registrar(usuarioNuevo());
        JsonNode creado = crearProducto(token, primeraCarpeta(token), "Teclado", "100", foto(Color.RED));
        long id = creado.get("id").asLong();
        String vieja = creado.get("fotoClave").asText();

        JsonNode editado = llamar(conProducto(HttpMethod.PUT, "/api/productos/" + id, datos("Teclado", "100", "ROJO"), foto(Color.BLUE)), token, null, 200);

        String nueva = editado.get("fotoClave").asText();
        assertThat(nueva).isNotEqualTo(vieja);
        assertThat(pedirFoto(nueva).getStatus()).isEqualTo(200);
        assertThat(pedirFoto(vieja).getStatus()).isEqualTo(404);
    }

    @Test
    void editarSinEnviarFotoLaConserva() throws Exception {
        String token = registrar(usuarioNuevo());
        JsonNode creado = crearProducto(token, primeraCarpeta(token), "Teclado", "100", foto(Color.RED));
        String clave = creado.get("fotoClave").asText();

        JsonNode editado = llamar(conProducto(HttpMethod.PUT, "/api/productos/" + creado.get("id").asLong(),
                datos("Teclado nuevo", "120", "VERDE"), null), token, null, 200);

        assertThat(editado.get("fotoClave").asText()).isEqualTo(clave);
        assertThat(pedirFoto(clave).getStatus()).isEqualTo(200);
    }

    @Test
    void quitarLaFotoBorraElArchivo() throws Exception {
        String token = registrar(usuarioNuevo());
        JsonNode creado = crearProducto(token, primeraCarpeta(token), "Teclado", "100", foto(Color.RED));
        String clave = creado.get("fotoClave").asText();
        Map<String, Object> d = datos("Teclado", "100", "ROJO");
        d.put("quitarFoto", true);

        JsonNode editado = llamar(conProducto(HttpMethod.PUT, "/api/productos/" + creado.get("id").asLong(), d, null), token, null, 200);

        assertThat(editado.get("fotoClave").isNull()).isTrue();
        assertThat(pedirFoto(clave).getStatus()).isEqualTo(404);
    }

    @Test
    void borrarElProductoBorraSuFoto() throws Exception {
        String token = registrar(usuarioNuevo());
        JsonNode creado = crearProducto(token, primeraCarpeta(token), "Teclado", "100", foto(Color.RED));
        String clave = creado.get("fotoClave").asText();

        llamar(delete("/api/productos/" + creado.get("id").asLong()), token, null, 204);

        assertThat(pedirFoto(clave).getStatus()).isEqualTo(404);
    }

    @Test
    void borrarUnaCarpetaBorraLasFotosDeSusProductos() throws Exception {
        String token = registrar(usuarioNuevo());
        long carpeta = llamar(post("/api/carpetas"), token, Map.of("nombre", "Instrumentos", "color", "#ff00aa"), 201)
                .get("id").asLong();
        String clave1 = crearProducto(token, carpeta, "Guitarra", "500", foto(Color.RED)).get("fotoClave").asText();
        String clave2 = crearProducto(token, carpeta, "Bajo", "400", foto(Color.BLUE)).get("fotoClave").asText();
        assertThat(pedirFoto(clave1).getStatus()).isEqualTo(200);

        llamar(delete("/api/carpetas/" + carpeta), token, null, 204);

        assertThat(pedirFoto(clave1).getStatus()).isEqualTo(404);
        assertThat(pedirFoto(clave2).getStatus()).isEqualTo(404);
    }

    @Test
    void unArchivoQueNoEsImagenDevuelve400YNoCreaElProducto() throws Exception {
        String token = registrar(usuarioNuevo());
        long carpeta = primeraCarpeta(token);
        MockMultipartFile texto = new MockMultipartFile("foto", "nota.png", "image/png",
                "esto no es una imagen".getBytes(StandardCharsets.UTF_8));

        JsonNode e = llamar(conProducto(HttpMethod.POST, "/api/carpetas/" + carpeta + "/productos", datos("X", "1", "VERDE"), texto), token, null, 400);

        assertThat(e.get("mensaje").asText()).isEqualTo("La foto no es una imagen válida");
        assertThat(llamar(get("/api/carpetas/" + carpeta + "/productos"), token, null, 200).size()).isZero();
    }

    @Test
    void unaFotoMasPesadaQueElMaximoDevuelve400() throws Exception {
        String token = registrar(usuarioNuevo());
        long carpeta = primeraCarpeta(token);
        MockMultipartFile enorme = new MockMultipartFile("foto", "gigante.png", "image/png", new byte[5 * 1024 * 1024 + 1]);

        JsonNode e = llamar(conProducto(HttpMethod.POST, "/api/carpetas/" + carpeta + "/productos", datos("X", "1", "VERDE"), enorme), token, null, 400);

        assertThat(e.get("mensaje").asText()).startsWith("La foto supera el máximo");
    }

    @Test
    void unaFotoInexistenteODeFormatoInvalidoDevuelve404() throws Exception {
        assertThat(pedirFoto("0".repeat(32) + ".jpg").getStatus()).isEqualTo(404);
        assertThat(pedirFoto("no-es-una-clave").getStatus()).isEqualTo(404);
    }

    // ------------------------------------------------------------------ carpetas
    @Test
    void noSePuedeBorrarLaUltimaCarpeta() throws Exception {
        String token = registrar(usuarioNuevo());
        JsonNode e = llamar(delete("/api/carpetas/" + primeraCarpeta(token)), token, null, 409);
        assertThat(e.get("mensaje").asText()).isEqualTo("Tiene que quedar al menos una carpeta");
    }

    @Test
    void noSePuedeRepetirElNombreDeUnaCarpetaIgnorandoMayusculas() throws Exception {
        String token = registrar(usuarioNuevo());
        llamar(post("/api/carpetas"), token, Map.of("nombre", "general", "color", "#ffffff"), 409);
    }

    @Test
    void borrarUnaCarpetaBorraSusProductos() throws Exception {
        String token = registrar(usuarioNuevo());
        JsonNode nueva = llamar(post("/api/carpetas"), token, Map.of("nombre", "Instrumentos", "color", "#ff00aa"), 201);
        long carpeta = nueva.get("id").asLong();
        assertThat(nueva.get("items").asInt()).isZero();

        crearProductoSimple(token, carpeta, "Guitarra", "500.00");
        llamar(delete("/api/carpetas/" + carpeta), token, null, 204);

        llamar(get("/api/carpetas/" + carpeta + "/productos"), token, null, 404);
        assertThat(llamar(get("/api/carpetas"), token, null, 200).size()).isEqualTo(1);
    }

    // ------------------------------------------------------------------ errores generales
    @Test
    void unaRutaInexistenteDevuelve404EnFormatoJson() throws Exception {
        String token = registrar(usuarioNuevo());
        JsonNode e = llamar(get("/api/no-existe"), token, null, 404);
        assertThat(e.get("status").asInt()).isEqualTo(404);
        assertThat(e.has("mensaje")).isTrue();
    }

    @Test
    void unJsonMalFormadoDevuelve400() throws Exception {
        String token = registrar(usuarioNuevo());
        JsonNode e = llamar(post("/api/carpetas"), token, "{esto no es json", 400);
        assertThat(e.get("mensaje").asText()).startsWith("El cuerpo de la solicitud");
    }
}
