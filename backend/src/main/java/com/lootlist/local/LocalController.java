package com.lootlist.local;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.SpringApplication;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.context.annotation.Profile;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("local")
@RequiredArgsConstructor
public class LocalController {

    private final ConfigurableApplicationContext contexto;

    /** El frontend lo carga antes de arrancar: le avisa que está en modo local (sin login) y dónde está la API. */
    @GetMapping(value = "/config.js", produces = "text/javascript")
    public ResponseEntity<String> config() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body("window.LOOTLIST = { modo: 'local', api: '/api' };\n");
    }

    /** La aplicación de escritorio lo usa al cerrarse, para que la base se cierre limpiamente. */
    @PostMapping("/api/local/apagar")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public void apagar() {
        Thread apagado = new Thread(() -> {
            try {
                Thread.sleep(200); // deja terminar de responder
            } catch (InterruptedException ignorada) {
                Thread.currentThread().interrupt();
            }
            System.exit(SpringApplication.exit(contexto, () -> 0));
        }, "apagado-lootlist");
        apagado.start();
    }
}
