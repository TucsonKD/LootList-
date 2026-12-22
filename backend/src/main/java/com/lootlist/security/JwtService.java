package com.lootlist.security;

import com.lootlist.config.AppProperties;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Optional;

@Service
public class JwtService {

    private final SecretKey clave;
    private final long expiracionMs;

    public JwtService(AppProperties props) {
        this.clave = Keys.hmacShaKeyFor(props.jwt().secret().getBytes(StandardCharsets.UTF_8)); // exige >= 32 bytes
        this.expiracionMs = props.jwt().expirationMs();
    }

    public String generar(String username) {
        Date ahora = new Date();
        return Jwts.builder()
                .subject(username)
                .issuedAt(ahora)
                .expiration(new Date(ahora.getTime() + expiracionMs))
                .signWith(clave)
                .compact();
    }

    /** Devuelve el username si el token es válido y no venció; vacío en cualquier otro caso. */
    public Optional<String> usuarioDe(String token) {
        try {
            return Optional.of(Jwts.parser().verifyWith(clave).build()
                    .parseSignedClaims(token).getPayload().getSubject());
        } catch (JwtException | IllegalArgumentException e) {
            return Optional.empty();
        }
    }
}
