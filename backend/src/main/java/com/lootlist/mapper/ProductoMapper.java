package com.lootlist.mapper;

import com.lootlist.dto.ProductoRequest;
import com.lootlist.dto.ProductoResponse;
import com.lootlist.model.Carpeta;
import com.lootlist.model.Producto;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class ProductoMapper {

    public Producto toEntity(ProductoRequest req, Carpeta carpeta) {
        Producto p = new Producto();
        aplicar(req, p);
        p.setCarpeta(carpeta);
        return p;
    }

    /** Copia los campos editables sobre la entidad (crear y editar). La foto la maneja ProductoService. */
    public void aplicar(ProductoRequest req, Producto p) {
        p.setNombre(req.nombre().trim());
        p.setPrecioEstimado(req.precioEstimado());
        p.setDescripcion(req.descripcion() == null ? "" : req.descripcion().trim());
        p.setUrgencia(req.urgencia());

        List<String> links = req.links() == null ? List.<String>of() : req.links().stream()
                .map(String::trim)
                .filter(l -> !l.isEmpty())
                .toList();
        p.getLinks().clear();
        p.getLinks().addAll(links);
    }

    public ProductoResponse toResponse(Producto p) {
        return new ProductoResponse(p.getId(), p.getNombre(), p.getPrecioEstimado(), p.getFotoClave(),
                p.getDescripcion(), p.getUrgencia(), List.copyOf(p.getLinks()));
    }
}
