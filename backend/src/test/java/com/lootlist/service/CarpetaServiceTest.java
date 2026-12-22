package com.lootlist.service;

import com.lootlist.dto.CarpetaRequest;
import com.lootlist.dto.CarpetaResponse;
import com.lootlist.dto.PrecioProducto;
import com.lootlist.exception.ConflictoException;
import com.lootlist.exception.RecursoNoEncontradoException;
import com.lootlist.mapper.CarpetaMapper;
import com.lootlist.model.Carpeta;
import com.lootlist.model.Producto;
import com.lootlist.model.Usuario;
import com.lootlist.repository.CarpetaRepository;
import com.lootlist.repository.ProductoRepository;
import com.lootlist.repository.UsuarioRepository;
import com.lootlist.storage.LimpiezaDeFotos;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class CarpetaServiceTest {

    @Mock CarpetaRepository carpetas;
    @Mock ProductoRepository productos;
    @Mock UsuarioRepository usuarios;
    @Mock LimpiezaDeFotos limpieza;
    @Spy CarpetaMapper mapper = new CarpetaMapper();
    @InjectMocks CarpetaService service;

    private Carpeta carpeta(Long id, String nombre) {
        Carpeta c = new Carpeta();
        c.setId(id);
        c.setNombre(nombre);
        c.setColor("#7dd3fc");
        return c;
    }

    private PrecioProducto precio(String valor) {
        return () -> valor == null ? null : new BigDecimal(valor);
    }

    @Test
    void listarSumaLosPreciosYCuentaLosItems() {
        when(carpetas.findByUsuarioUsernameOrderById("fede")).thenReturn(List.of(carpeta(1L, "Gaming")));
        when(productos.findProjectedByCarpetaId(1L)).thenReturn(List.of(precio("100.50"), precio("49.50"), precio(null)));

        List<CarpetaResponse> r = service.listar("fede");

        assertThat(r).hasSize(1);
        assertThat(r.get(0).total()).isEqualByComparingTo("150.00");
        assertThat(r.get(0).items()).isEqualTo(3);
    }

    @Test
    void crearNormalizaNombreYColor() {
        when(usuarios.findByUsername("fede")).thenReturn(Optional.of(new Usuario()));
        when(carpetas.save(any(Carpeta.class))).thenAnswer(inv -> {
            Carpeta c = inv.getArgument(0);
            c.setId(5L);
            return c;
        });

        CarpetaResponse r = service.crear("fede", new CarpetaRequest("  Instrumentos ", "#ABCDEF"));

        assertThat(r.id()).isEqualTo(5L);
        assertThat(r.nombre()).isEqualTo("Instrumentos");
        assertThat(r.color()).isEqualTo("#abcdef");
        assertThat(r.total()).isEqualByComparingTo("0");
        assertThat(r.items()).isZero();
    }

    @Test
    void crearConNombreRepetidoLanzaConflicto() {
        when(carpetas.existsByUsuarioUsernameAndNombreIgnoreCase("fede", "Gaming")).thenReturn(true);

        assertThatThrownBy(() -> service.crear("fede", new CarpetaRequest(" Gaming ", "#ffffff")))
                .isInstanceOf(ConflictoException.class);
        verify(carpetas, never()).save(any());
    }

    @Test
    void borrarLaUltimaCarpetaLanzaConflicto() {
        Carpeta c = carpeta(1L, "General");
        when(carpetas.findByIdAndUsuarioUsername(1L, "fede")).thenReturn(Optional.of(c));
        when(carpetas.countByUsuarioUsername("fede")).thenReturn(1L);

        assertThatThrownBy(() -> service.borrar("fede", 1L)).isInstanceOf(ConflictoException.class);
        verify(carpetas, never()).delete(any());
    }

    @Test
    void borrarUnaCarpetaAjenaResponde404() {
        when(carpetas.findByIdAndUsuarioUsername(1L, "intruso")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.borrar("intruso", 1L)).isInstanceOf(RecursoNoEncontradoException.class);
        verify(carpetas, never()).delete(any());
    }

    @Test
    void borrarEliminaLaCarpetaCuandoQuedaOtra() {
        Carpeta c = carpeta(1L, "Gaming");
        when(carpetas.findByIdAndUsuarioUsername(1L, "fede")).thenReturn(Optional.of(c));
        when(carpetas.countByUsuarioUsername("fede")).thenReturn(2L);

        service.borrar("fede", 1L);

        verify(carpetas).delete(c);
    }

    @Test
    void borrarTambienPideBorrarLosArchivosDeLasFotosDeSusProductos() {
        Carpeta c = carpeta(1L, "Gaming");
        Producto conFoto = new Producto();
        conFoto.setFotoClave("aaaa.jpg");
        Producto sinFoto = new Producto();
        when(carpetas.findByIdAndUsuarioUsername(1L, "fede")).thenReturn(Optional.of(c));
        when(carpetas.countByUsuarioUsername("fede")).thenReturn(2L);
        when(productos.findByCarpetaIdOrderByIdDesc(1L)).thenReturn(List.of(conFoto, sinFoto));

        service.borrar("fede", 1L);

        verify(limpieza).borrarTodasTrasCommit(List.of("aaaa.jpg")); // solo la que tiene foto
    }

    @Test
    void siNoSePuedeBorrarLaCarpetaNoSeTocanLasFotos() {
        Carpeta c = carpeta(1L, "General");
        when(carpetas.findByIdAndUsuarioUsername(1L, "fede")).thenReturn(Optional.of(c));
        when(carpetas.countByUsuarioUsername("fede")).thenReturn(1L);

        assertThatThrownBy(() -> service.borrar("fede", 1L)).isInstanceOf(ConflictoException.class);

        verifyNoInteractions(limpieza);
    }
}
