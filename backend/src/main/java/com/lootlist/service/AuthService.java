package com.lootlist.service;

import com.lootlist.dto.AuthResponse;
import com.lootlist.dto.LoginRequest;
import com.lootlist.dto.RegistroRequest;
import com.lootlist.exception.ConflictoException;
import com.lootlist.exception.CredencialesInvalidasException;
import com.lootlist.model.Carpeta;
import com.lootlist.model.Usuario;
import com.lootlist.repository.CarpetaRepository;
import com.lootlist.repository.UsuarioRepository;
import com.lootlist.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("!local")
@RequiredArgsConstructor
public class AuthService {

    private static final String CARPETA_INICIAL = "General";
    private static final String COLOR_INICIAL = "#7dd3fc";

    private final UsuarioRepository usuarios;
    private final CarpetaRepository carpetas;
    private final PasswordEncoder encoder;
    private final AuthenticationManager authManager;
    private final JwtService jwt;

    @Transactional
    public AuthResponse registrar(RegistroRequest req) {
        String username = normalizar(req.username());
        if (usuarios.existsByUsername(username)) {
            throw new ConflictoException("Ese usuario ya existe");
        }
        Usuario u = new Usuario();
        u.setUsername(username);
        u.setPassword(encoder.encode(req.password()));
        usuarios.save(u);

        Carpeta inicial = new Carpeta(); // cada usuario nuevo arranca con una carpeta
        inicial.setNombre(CARPETA_INICIAL);
        inicial.setColor(COLOR_INICIAL);
        inicial.setUsuario(u);
        carpetas.save(inicial);

        return new AuthResponse(jwt.generar(username), username);
    }

    public AuthResponse login(LoginRequest req) {
        String username = normalizar(req.username());
        try {
            authManager.authenticate(new UsernamePasswordAuthenticationToken(username, req.password()));
        } catch (AuthenticationException e) {
            throw new CredencialesInvalidasException();
        }
        return new AuthResponse(jwt.generar(username), username);
    }

    private String normalizar(String username) {
        return username.trim().toLowerCase();
    }
}
