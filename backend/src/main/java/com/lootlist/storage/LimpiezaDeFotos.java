package com.lootlist.storage;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.Collection;
import java.util.List;
import java.util.Objects;

/**
 * Mantiene la base y el disco consistentes. Borrar un archivo es irreversible, así que se hace SOLO después de que
 * la transacción de la base confirmó; y un archivo recién guardado se borra si esa transacción se revierte.
 */
@Component
@RequiredArgsConstructor
public class LimpiezaDeFotos {

    private final AlmacenFotos almacen;

    /** Borra la foto cuando la transacción actual termine bien (o ya, si no hay transacción). */
    public void borrarTrasCommit(String clave) {
        borrarTodasTrasCommit(clave == null ? List.of() : List.of(clave));
    }

    public void borrarTodasTrasCommit(Collection<String> claves) {
        List<String> aBorrar = claves.stream().filter(Objects::nonNull).toList();
        if (aBorrar.isEmpty()) return;

        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    aBorrar.forEach(almacen::borrar);
                }
            });
        } else {
            aBorrar.forEach(almacen::borrar);
        }
    }

    /** Si la transacción actual se revierte, borra esta foto recién guardada para no dejar archivos huérfanos. */
    public void borrarSiHayRollback(String clave) {
        if (clave == null || !TransactionSynchronizationManager.isSynchronizationActive()) return;
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int estado) {
                if (estado != STATUS_COMMITTED) almacen.borrar(clave);
            }
        });
    }
}
