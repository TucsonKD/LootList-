package com.lootlist.security;

import com.lootlist.config.AppProperties;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class JwtServiceTest {

    private static final String SECRETO = "clave-de-prueba-con-mas-de-32-caracteres-123";

    private JwtService servicio(String secreto, long expiracionMs) {
        return new JwtService(new AppProperties(
                new AppProperties.Jwt(secreto, expiracionMs), new AppProperties.Cors(List.of("http://localhost")),
                new AppProperties.Fotos("/tmp/fotos", 1_000_000)));
    }

    @Test
    void tokenValidoDevuelveElUsuario() {
        JwtService jwt = servicio(SECRETO, 60_000);
        assertThat(jwt.usuarioDe(jwt.generar("fede"))).contains("fede");
    }

    @Test
    void tokenVencidoSeRechaza() {
        JwtService jwt = servicio(SECRETO, -1_000);
        assertThat(jwt.usuarioDe(jwt.generar("fede"))).isEmpty();
    }

    @Test
    void tokenFirmadoConOtraClaveSeRechaza() {
        String token = servicio("otra-clave-distinta-con-mas-de-32-caracteres-999", 60_000).generar("fede");
        assertThat(servicio(SECRETO, 60_000).usuarioDe(token)).isEmpty();
    }

    @Test
    void tokenConPayloadAdulteradoSeRechaza() {
        JwtService jwt = servicio(SECRETO, 60_000);
        String[] partes = jwt.generar("fede").split("\\.");
        String payloadFalso = Base64.getUrlEncoder().withoutPadding()
                .encodeToString("{\"sub\":\"admin\"}".getBytes(StandardCharsets.UTF_8));
        assertThat(jwt.usuarioDe(partes[0] + "." + payloadFalso + "." + partes[2])).isEmpty();
    }

    @Test
    void textoQueNoEsUnJwtNoRompeNada() {
        JwtService jwt = servicio(SECRETO, 60_000);
        assertThat(jwt.usuarioDe("no-es-un-jwt")).isEmpty();
        assertThat(jwt.usuarioDe("")).isEmpty();
    }
}
