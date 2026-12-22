package com.lootlist.mapper;

import com.lootlist.dto.CarpetaRequest;
import com.lootlist.dto.CarpetaResponse;
import com.lootlist.dto.PrecioProducto;
import com.lootlist.model.Carpeta;
import com.lootlist.model.Usuario;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;
import java.util.Objects;

@Component
public class CarpetaMapper {

    public Carpeta toEntity(CarpetaRequest req, Usuario dueno) {
        Carpeta c = new Carpeta();
        c.setNombre(req.nombre().trim());
        c.setColor(req.color().toLowerCase());
        c.setUsuario(dueno);
        return c;
    }

    public CarpetaResponse toResponse(Carpeta c, List<PrecioProducto> precios) {
        BigDecimal total = precios.stream()
                .map(PrecioProducto::getPrecioEstimado)
                .filter(Objects::nonNull)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return new CarpetaResponse(c.getId(), c.getNombre(), c.getColor(), total, precios.size());
    }
}
