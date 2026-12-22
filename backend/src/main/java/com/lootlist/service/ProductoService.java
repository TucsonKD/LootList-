package com.lootlist.service;

import com.lootlist.dto.ProductoRequest;
import com.lootlist.dto.ProductoResponse;
import com.lootlist.exception.DatosInvalidosException;
import com.lootlist.exception.RecursoNoEncontradoException;
import com.lootlist.mapper.ProductoMapper;
import com.lootlist.model.Carpeta;
import com.lootlist.model.Producto;
import com.lootlist.repository.ProductoRepository;
import com.lootlist.storage.AlmacenFotos;
import com.lootlist.storage.LimpiezaDeFotos;
import com.lootlist.storage.ProcesadorImagen;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.List;

/** Reglas de negocio de los productos: un producto solo es accesible a través de una carpeta propia. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ProductoService {

    private final ProductoRepository productos;
    private final CarpetaService carpetas;
    private final ProductoMapper mapper;
    private final AlmacenFotos almacen;
    private final ProcesadorImagen procesador;
    private final LimpiezaDeFotos limpieza;

    public List<ProductoResponse> listar(String username, Long carpetaId) {
        carpetas.obtenerPropia(username, carpetaId); // 404 si la carpeta no es del usuario
        return productos.findByCarpetaIdOrderByIdDesc(carpetaId).stream()
                .map(mapper::toResponse)
                .toList();
    }

    @Transactional
    public ProductoResponse crear(String username, Long carpetaId, ProductoRequest req, MultipartFile foto) {
        Carpeta carpeta = carpetas.obtenerPropia(username, carpetaId);
        Producto p = mapper.toEntity(req, carpeta);
        if (hayArchivo(foto)) p.setFotoClave(guardarFoto(foto));
        return mapper.toResponse(productos.save(p));
    }

    /** Con foto nueva la reemplaza; sin foto la conserva, salvo que quitarFoto sea true. */
    @Transactional
    public ProductoResponse actualizar(String username, Long id, ProductoRequest req, MultipartFile foto) {
        Producto p = obtenerPropio(username, id);
        mapper.aplicar(req, p); // la entidad es "managed": el cambio se persiste al cerrar la transacción

        String fotoAnterior = p.getFotoClave();
        if (hayArchivo(foto)) {
            p.setFotoClave(guardarFoto(foto));
            limpieza.borrarTrasCommit(fotoAnterior);
        } else if (req.quitarFoto()) {
            p.setFotoClave(null);
            limpieza.borrarTrasCommit(fotoAnterior);
        }
        return mapper.toResponse(p);
    }

    @Transactional
    public void borrar(String username, Long id) {
        Producto p = obtenerPropio(username, id);
        String clave = p.getFotoClave();
        productos.delete(p);
        limpieza.borrarTrasCommit(clave);
    }

    private Producto obtenerPropio(String username, Long id) {
        return productos.findByIdAndCarpetaUsuarioUsername(id, username)
                .orElseThrow(() -> new RecursoNoEncontradoException("Producto inexistente"));
    }

    private boolean hayArchivo(MultipartFile foto) {
        return foto != null && !foto.isEmpty();
    }

    /** Valida y normaliza la imagen, la guarda como archivo y la marca para borrarse si la transacción se revierte. */
    private String guardarFoto(MultipartFile archivo) {
        byte[] jpeg;
        try {
            jpeg = procesador.normalizar(archivo.getBytes());
        } catch (IOException e) {
            throw new DatosInvalidosException("No se pudo leer la foto enviada");
        }
        String clave = almacen.guardar(jpeg);
        limpieza.borrarSiHayRollback(clave);
        return clave;
    }
}
