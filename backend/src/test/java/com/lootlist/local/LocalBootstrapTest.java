package com.lootlist.local;

import com.lootlist.model.Carpeta;
import com.lootlist.model.Usuario;
import com.lootlist.repository.CarpetaRepository;
import com.lootlist.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LocalBootstrapTest {

    @Mock UsuarioRepository usuarios;
    @Mock CarpetaRepository carpetas;
    @InjectMocks LocalBootstrap bootstrap;

    private Usuario usuarioLocal() {
        Usuario u = new Usuario();
        u.setUsername("local");
        return u;
    }

    @Test
    void enUnaBaseVaciaCreaElUsuarioLocalYLaCarpetaGeneral() {
        when(usuarios.findByUsername("local")).thenReturn(Optional.empty());
        when(usuarios.save(any(Usuario.class))).thenAnswer(inv -> inv.getArgument(0));

        bootstrap.afterSingletonsInstantiated();

        ArgumentCaptor<Usuario> usuario = ArgumentCaptor.forClass(Usuario.class);
        verify(usuarios).save(usuario.capture());
        assertThat(usuario.getValue().getUsername()).isEqualTo("local");
        assertThat(usuario.getValue().getPassword()).startsWith("sin-acceso-"); // no hay login: la clave no sirve para nada

        ArgumentCaptor<Carpeta> carpeta = ArgumentCaptor.forClass(Carpeta.class);
        verify(carpetas).save(carpeta.capture());
        assertThat(carpeta.getValue().getNombre()).isEqualTo("General");
        assertThat(carpeta.getValue().getColor()).isEqualTo("#7dd3fc");
        assertThat(carpeta.getValue().getUsuario().getUsername()).isEqualTo("local");
    }

    @Test
    void siYaEstaTodoNoCreaNadaDeNuevo() {
        when(usuarios.findByUsername("local")).thenReturn(Optional.of(usuarioLocal()));
        when(carpetas.countByUsuarioUsername("local")).thenReturn(3L);

        bootstrap.afterSingletonsInstantiated();

        verify(usuarios, never()).save(any());
        verify(carpetas, never()).save(any());
    }

    @Test
    void siElUsuarioExistePeroNoTieneCarpetasCreaSoloLaCarpeta() {
        when(usuarios.findByUsername("local")).thenReturn(Optional.of(usuarioLocal()));
        when(carpetas.countByUsuarioUsername("local")).thenReturn(0L);

        bootstrap.afterSingletonsInstantiated();

        verify(usuarios, never()).save(any());
        verify(carpetas).save(any(Carpeta.class));
    }
}
