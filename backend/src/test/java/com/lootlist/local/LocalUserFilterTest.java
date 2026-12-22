package com.lootlist.local;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import static org.assertj.core.api.Assertions.assertThat;

class LocalUserFilterTest {

    @AfterEach
    void limpiar() {
        SecurityContextHolder.clearContext();
    }

    private MockHttpServletResponse ejecutar(LocalUserFilter filtro, MockHttpServletRequest req, MockFilterChain cadena)
            throws Exception {
        MockHttpServletResponse res = new MockHttpServletResponse();
        filtro.doFilter(req, res, cadena);
        return res;
    }

    private MockHttpServletRequest pedido(String ruta, String token) {
        MockHttpServletRequest req = new MockHttpServletRequest("GET", ruta);
        if (token != null) req.addHeader(LocalUserFilter.ENCABEZADO, token);
        return req;
    }

    @Test
    void sinTokenConfiguradoTodaPeticionActuaComoElUsuarioLocal() throws Exception {
        MockFilterChain cadena = new MockFilterChain();

        MockHttpServletResponse res = ejecutar(new LocalUserFilter(""), pedido("/api/carpetas", null), cadena);

        assertThat(res.getStatus()).isEqualTo(200);
        assertThat(cadena.getRequest()).isNotNull(); // la petición siguió su camino
        assertThat(SecurityContextHolder.getContext().getAuthentication().getName()).isEqualTo("local");
        assertThat(SecurityContextHolder.getContext().getAuthentication().isAuthenticated()).isTrue();
    }

    @Test
    void conTokenSeRechazaLaApiSinElEncabezado() throws Exception {
        MockFilterChain cadena = new MockFilterChain();

        MockHttpServletResponse res = ejecutar(new LocalUserFilter("secreto"), pedido("/api/carpetas", null), cadena);

        assertThat(res.getStatus()).isEqualTo(403);
        assertThat(res.getContentAsString()).contains("Acceso denegado");
        assertThat(cadena.getRequest()).isNull(); // nunca llegó al controlador
        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNull();
    }

    @Test
    void conTokenSeRechazaLaApiConUnEncabezadoIncorrecto() throws Exception {
        MockFilterChain cadena = new MockFilterChain();

        MockHttpServletResponse res = ejecutar(new LocalUserFilter("secreto"), pedido("/api/carpetas", "otro"), cadena);

        assertThat(res.getStatus()).isEqualTo(403);
        assertThat(cadena.getRequest()).isNull();
    }

    @Test
    void conElTokenCorrectoLaPeticionPasa() throws Exception {
        MockFilterChain cadena = new MockFilterChain();

        MockHttpServletResponse res = ejecutar(new LocalUserFilter("secreto"), pedido("/api/carpetas", "secreto"), cadena);

        assertThat(res.getStatus()).isEqualTo(200);
        assertThat(cadena.getRequest()).isNotNull();
        assertThat(SecurityContextHolder.getContext().getAuthentication().getName()).isEqualTo("local");
    }

    @Test
    void lasRutasQueNoSonDeLaApiNoPidenToken() throws Exception {
        for (String ruta : new String[]{"/", "/config.js", "/login", "/media/fuente.woff2"}) {
            MockFilterChain cadena = new MockFilterChain();

            MockHttpServletResponse res = ejecutar(new LocalUserFilter("secreto"), pedido(ruta, null), cadena);

            assertThat(res.getStatus()).as(ruta).isEqualTo(200);
            assertThat(cadena.getRequest()).as(ruta).isNotNull();
        }
    }

    @Test
    void elApagadoTambienExigeElToken() throws Exception {
        MockFilterChain cadena = new MockFilterChain();
        MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/local/apagar");

        MockHttpServletResponse res = ejecutar(new LocalUserFilter("secreto"), req, cadena);

        assertThat(res.getStatus()).isEqualTo(403);
        assertThat(cadena.getRequest()).isNull();
    }
}
