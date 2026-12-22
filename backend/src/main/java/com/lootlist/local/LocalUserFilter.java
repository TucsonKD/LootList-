package com.lootlist.local;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

/**
 * Autentica todas las peticiones como el usuario "local". Además, si la aplicación de escritorio definió un token,
 * exige el encabezado X-Lootlist-Token en /api: así una página web cualquiera, abierta en otro navegador de la
 * misma PC, no puede usar la API aunque conozca el puerto.
 */
class LocalUserFilter extends OncePerRequestFilter {

    static final String USUARIO = "local";
    static final String ENCABEZADO = "X-Lootlist-Token";

    private final String token;

    LocalUserFilter(String token) {
        this.token = token == null ? "" : token;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        if (!token.isBlank() && req.getRequestURI().startsWith("/api/") && !token.equals(req.getHeader(ENCABEZADO))) {
            res.setStatus(HttpServletResponse.SC_FORBIDDEN);
            res.setContentType("application/json");
            res.setCharacterEncoding("UTF-8");
            res.getWriter().write("{\"status\":403,\"error\":\"Forbidden\",\"mensaje\":\"Acceso denegado\"}");
            return;
        }
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken(
                USUARIO, null, List.of(new SimpleGrantedAuthority("ROLE_USER"))));
        chain.doFilter(req, res);
    }
}
