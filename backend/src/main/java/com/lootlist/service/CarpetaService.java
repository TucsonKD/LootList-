package com.lootlist.service;

import com.lootlist.dto.CarpetaRequest;
import com.lootlist.dto.CarpetaResponse;
import com.lootlist.exception.ConflictoException;
import com.lootlist.exception.CredencialesInvalidasException;
import com.lootlist.exception.RecursoNoEncontradoException;
import com.lootlist.mapper.CarpetaMapper;
import com.lootlist.model.Carpeta;
import com.lootlist.model.Producto;
import com.lootlist.model.Usuario;
import com.lootlist.repository.CarpetaRepository;
import com.lootlist.repository.ProductoRepository;
import com.lootlist.repository.UsuarioRepository;
import com.lootlist.storage.LimpiezaDeFotos;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;

/** Reglas de negocio de las carpetas. Todo se resuelve en nombre del usuario autenticado. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CarpetaService {

    private final CarpetaRepository carpetas;
    private final ProductoRepository productos;
    private final UsuarioRepository usuarios;
    private final CarpetaMapper mapper;
    private final LimpiezaDeFotos limpieza;

    public List<CarpetaResponse> listar(String username) {
        return carpetas.findByUsuarioUsernameOrderById(username).stream()
                .map(c -> mapper.toResponse(c, productos.findProjectedByCarpetaId(c.getId())))
                .toList();
    }

    @Transactional
    public CarpetaResponse crear(String username, CarpetaRequest req) {
        String nombre = req.nombre().trim();
        if (carpetas.existsByUsuarioUsernameAndNombreIgnoreCase(username, nombre)) {
            throw new ConflictoException("Ya tenés una carpeta llamada \"" + nombre + "\"");
        }
        Usuario dueno = usuarios.findByUsername(username).orElseThrow(CredencialesInvalidasException::new);
        Carpeta guardada = carpetas.save(mapper.toEntity(req, dueno));
        return mapper.toResponse(guardada, List.of());
    }

    @Transactional
    public void borrar(String username, Long id) {
        Carpeta carpeta = obtenerPropia(username, id);
        if (carpetas.countByUsuarioUsername(username) <= 1) {
            throw new ConflictoException("Tiene que quedar al menos una carpeta");
        }
        List<String> fotos = productos.findByCarpetaIdOrderByIdDesc(id).stream()
                .map(Producto::getFotoClave)
                .filter(Objects::nonNull)
                .toList();
        carpetas.delete(carpeta); // borra también sus productos (cascade)
        limpieza.borrarTodasTrasCommit(fotos);
    }

    /** Devuelve la carpeta solo si es del usuario; una ajena responde 404 para no revelar que existe. */
    public Carpeta obtenerPropia(String username, Long id) {
        return carpetas.findByIdAndUsuarioUsername(id, username)
                .orElseThrow(() -> new RecursoNoEncontradoException("Carpeta inexistente"));
    }
}
