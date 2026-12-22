package com.lootlist.local;

import com.lootlist.model.Carpeta;
import com.lootlist.model.Usuario;
import com.lootlist.repository.CarpetaRepository;
import com.lootlist.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Prepara los datos mínimos de la versión de escritorio: el usuario "local" y su carpeta "General".
 * Corre antes de que el servidor web empiece a atender, así que la pantalla nunca ve la base a medio crear.
 */
@Component
@Profile("local")
@RequiredArgsConstructor
public class LocalBootstrap implements SmartInitializingSingleton {

    private final UsuarioRepository usuarios;
    private final CarpetaRepository carpetas;

    @Override
    public void afterSingletonsInstantiated() {
        Usuario usuario = usuarios.findByUsername(LocalUserFilter.USUARIO).orElseGet(() -> {
            Usuario nuevo = new Usuario();
            nuevo.setUsername(LocalUserFilter.USUARIO);
            nuevo.setPassword("sin-acceso-" + UUID.randomUUID()); // no se usa: en modo local no hay login
            return usuarios.save(nuevo);
        });
        if (carpetas.countByUsuarioUsername(usuario.getUsername()) == 0) {
            Carpeta general = new Carpeta();
            general.setNombre("General");
            general.setColor("#7dd3fc");
            general.setUsuario(usuario);
            carpetas.save(general);
        }
    }
}
