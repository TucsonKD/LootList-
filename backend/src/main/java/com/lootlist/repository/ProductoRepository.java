package com.lootlist.repository;

import com.lootlist.dto.PrecioProducto;
import com.lootlist.model.Producto;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ProductoRepository extends JpaRepository<Producto, Long> {

    List<Producto> findByCarpetaIdOrderByIdDesc(Long carpetaId);

    Optional<Producto> findByIdAndCarpetaUsuarioUsername(Long id, String username);

    /** Proyección cerrada: solo selecciona la columna del precio. */
    List<PrecioProducto> findProjectedByCarpetaId(Long carpetaId);
}
