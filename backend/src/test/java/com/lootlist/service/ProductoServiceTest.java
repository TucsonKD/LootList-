package com.lootlist.service;

import com.lootlist.dto.ProductoRequest;
import com.lootlist.dto.ProductoResponse;
import com.lootlist.exception.DatosInvalidosException;
import com.lootlist.exception.RecursoNoEncontradoException;
import com.lootlist.mapper.ProductoMapper;
import com.lootlist.model.Carpeta;
import com.lootlist.model.Producto;
import com.lootlist.model.Urgencia;
import com.lootlist.repository.ProductoRepository;
import com.lootlist.storage.AlmacenFotos;
import com.lootlist.storage.LimpiezaDeFotos;
import com.lootlist.storage.ProcesadorImagen;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.Spy;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;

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
class ProductoServiceTest {

    @Mock ProductoRepository productos;
    @Mock CarpetaService carpetas;
    @Mock AlmacenFotos almacen;
    @Mock ProcesadorImagen procesador;
    @Mock LimpiezaDeFotos limpieza;
    @Spy ProductoMapper mapper = new ProductoMapper();
    @InjectMocks ProductoService service;

    private ProductoRequest request(String nombre, String precio, String descripcion, List<String> links, boolean quitarFoto) {
        return new ProductoRequest(nombre, new BigDecimal(precio), descripcion, Urgencia.ROJO, links, quitarFoto);
    }

    private ProductoRequest simple() {
        return request("Teclado", "100", null, List.of(), false);
    }

    private MockMultipartFile foto() {
        return new MockMultipartFile("foto", "a.png", "image/png", new byte[]{1, 2, 3});
    }

    private Producto productoConFoto(String clave) {
        Producto p = new Producto();
        p.setId(3L);
        p.setNombre("Viejo");
        p.setFotoClave(clave);
        return p;
    }

    private void carpetaPropia() {
        Carpeta carpeta = new Carpeta();
        carpeta.setId(1L);
        when(carpetas.obtenerPropia("fede", 1L)).thenReturn(carpeta);
    }

    private void guardarDevuelveConId() {
        when(productos.save(any(Producto.class))).thenAnswer(inv -> {
            Producto p = inv.getArgument(0);
            p.setId(9L);
            return p;
        });
    }

    // ------------------------------------------------------------------ crear
    @Test
    void crearSinFotoLimpiaLosDatosYNoTocaElAlmacen() {
        carpetaPropia();
        guardarDevuelveConId();

        ProductoResponse r = service.crear("fede", 1L,
                request("  Teclado  ", "100.50", null, List.of(" https://a.com ", "  "), false), null);

        assertThat(r.id()).isEqualTo(9L);
        assertThat(r.nombre()).isEqualTo("Teclado");
        assertThat(r.descripcion()).isEmpty();
        assertThat(r.links()).containsExactly("https://a.com");
        assertThat(r.urgencia()).isEqualTo(Urgencia.ROJO);
        assertThat(r.fotoClave()).isNull();
        verifyNoInteractions(almacen, procesador, limpieza);
    }

    @Test
    void crearConFotoLaProcesaLaGuardaYSeMarcaParaBorrarseSiHayRollback() {
        carpetaPropia();
        guardarDevuelveConId();
        when(procesador.normalizar(any(byte[].class))).thenReturn(new byte[]{9, 9});
        when(almacen.guardar(any(byte[].class))).thenReturn("nueva.jpg");

        ProductoResponse r = service.crear("fede", 1L, simple(), foto());

        assertThat(r.fotoClave()).isEqualTo("nueva.jpg");
        verify(limpieza).borrarSiHayRollback("nueva.jpg");
    }

    @Test
    void crearConUnArchivoVacioEquivaleASinFoto() {
        carpetaPropia();
        guardarDevuelveConId();

        ProductoResponse r = service.crear("fede", 1L, simple(), new MockMultipartFile("foto", new byte[0]));

        assertThat(r.fotoClave()).isNull();
        verifyNoInteractions(almacen, procesador);
    }

    @Test
    void crearConUnaFotoInvalidaPropagaElErrorYNoGuardaNada() {
        carpetaPropia();
        when(procesador.normalizar(any(byte[].class)))
                .thenThrow(new DatosInvalidosException("La foto no es una imagen válida"));

        assertThatThrownBy(() -> service.crear("fede", 1L, simple(), foto()))
                .isInstanceOf(DatosInvalidosException.class)
                .hasMessage("La foto no es una imagen válida");
        verifyNoInteractions(almacen, limpieza);
        verify(productos, never()).save(any());
    }

    // ------------------------------------------------------------------ actualizar
    @Test
    void actualizarConFotoNuevaReemplazaLaAnteriorYBorraLaVieja() {
        Producto existente = productoConFoto("vieja.jpg");
        when(productos.findByIdAndCarpetaUsuarioUsername(3L, "fede")).thenReturn(Optional.of(existente));
        when(procesador.normalizar(any(byte[].class))).thenReturn(new byte[]{9});
        when(almacen.guardar(any(byte[].class))).thenReturn("nueva.jpg");

        ProductoResponse r = service.actualizar("fede", 3L, request("Nuevo", "80.00", "detalle", List.of(), false), foto());

        assertThat(existente.getFotoClave()).isEqualTo("nueva.jpg");
        assertThat(r.fotoClave()).isEqualTo("nueva.jpg");
        assertThat(existente.getNombre()).isEqualTo("Nuevo");
        verify(limpieza).borrarTrasCommit("vieja.jpg"); // la vieja se borra recién cuando la base confirma
        verify(limpieza).borrarSiHayRollback("nueva.jpg");
        verify(productos, never()).save(any());
    }

    @Test
    void actualizarSinFotoConservaLaActual() {
        Producto existente = productoConFoto("vieja.jpg");
        when(productos.findByIdAndCarpetaUsuarioUsername(3L, "fede")).thenReturn(Optional.of(existente));

        ProductoResponse r = service.actualizar("fede", 3L, simple(), null);

        assertThat(r.fotoClave()).isEqualTo("vieja.jpg");
        verifyNoInteractions(almacen, procesador, limpieza);
    }

    @Test
    void actualizarConQuitarFotoLaDejaSinFotoYBorraElArchivo() {
        Producto existente = productoConFoto("vieja.jpg");
        when(productos.findByIdAndCarpetaUsuarioUsername(3L, "fede")).thenReturn(Optional.of(existente));

        ProductoResponse r = service.actualizar("fede", 3L, request("X", "1", null, List.of(), true), null);

        assertThat(r.fotoClave()).isNull();
        assertThat(existente.getFotoClave()).isNull();
        verify(limpieza).borrarTrasCommit("vieja.jpg");
    }

    @Test
    void actualizarQuitandoFotoEnUnProductoSinFotoNoFalla() {
        Producto existente = productoConFoto(null);
        when(productos.findByIdAndCarpetaUsuarioUsername(3L, "fede")).thenReturn(Optional.of(existente));

        service.actualizar("fede", 3L, request("X", "1", null, List.of(), true), null);

        verify(limpieza).borrarTrasCommit(null); // la propia limpieza ignora las claves nulas
    }

    @Test
    void siLaFotoNuevaEsInvalidaLaAnteriorSeConserva() {
        Producto existente = productoConFoto("vieja.jpg");
        when(productos.findByIdAndCarpetaUsuarioUsername(3L, "fede")).thenReturn(Optional.of(existente));
        when(procesador.normalizar(any(byte[].class)))
                .thenThrow(new DatosInvalidosException("La foto no es una imagen válida"));

        assertThatThrownBy(() -> service.actualizar("fede", 3L, simple(), foto()))
                .isInstanceOf(DatosInvalidosException.class);

        assertThat(existente.getFotoClave()).isEqualTo("vieja.jpg");
        verify(limpieza, never()).borrarTrasCommit("vieja.jpg");
    }

    @Test
    void actualizarUnProductoAjenoResponde404() {
        when(productos.findByIdAndCarpetaUsuarioUsername(3L, "intruso")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.actualizar("intruso", 3L, simple(), foto()))
                .isInstanceOf(RecursoNoEncontradoException.class);
        verifyNoInteractions(almacen, procesador);
    }

    // ------------------------------------------------------------------ listar / borrar
    @Test
    void listarUnaCarpetaAjenaNoConsultaProductos() {
        when(carpetas.obtenerPropia("intruso", 7L)).thenThrow(new RecursoNoEncontradoException("Carpeta inexistente"));

        assertThatThrownBy(() -> service.listar("intruso", 7L)).isInstanceOf(RecursoNoEncontradoException.class);
        verifyNoInteractions(productos);
    }

    @Test
    void borrarEliminaElProductoYPideBorrarSuFoto() {
        Producto existente = productoConFoto("vieja.jpg");
        when(productos.findByIdAndCarpetaUsuarioUsername(3L, "fede")).thenReturn(Optional.of(existente));

        service.borrar("fede", 3L);

        verify(productos).delete(existente);
        verify(limpieza).borrarTrasCommit("vieja.jpg");
    }

    @Test
    void borrarUnProductoAjenoResponde404() {
        when(productos.findByIdAndCarpetaUsuarioUsername(3L, "intruso")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.borrar("intruso", 3L)).isInstanceOf(RecursoNoEncontradoException.class);
        verify(productos, never()).delete(any());
        verifyNoInteractions(limpieza);
    }
}
