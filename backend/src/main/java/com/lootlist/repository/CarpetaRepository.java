package com.lootlist.repository;

import com.lootlist.model.Carpeta;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CarpetaRepository extends JpaRepository<Carpeta, Long> {

    List<Carpeta> findByUsuarioUsernameOrderById(String username);

    Optional<Carpeta> findByIdAndUsuarioUsername(Long id, String username);

    long countByUsuarioUsername(String username);

    boolean existsByUsuarioUsernameAndNombreIgnoreCase(String username, String nombre);
}
