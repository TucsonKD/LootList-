package com.lootlist.model;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;
import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Entity
@Getter
@Setter
public class Producto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String nombre;

    @Column(precision = 14, scale = 2)
    private BigDecimal precioEstimado = BigDecimal.ZERO;

    /** Clave del archivo de la foto en el almacén (nunca el contenido): ver AlmacenFotos. */
    @Column(name = "foto_clave", length = 64)
    private String fotoClave;

    @Column(columnDefinition = "TEXT")
    private String descripcion;

    @Enumerated(EnumType.STRING)
    @JdbcTypeCode(SqlTypes.VARCHAR)
    @Column(nullable = false, length = 10)
    private Urgencia urgencia = Urgencia.VERDE;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "producto_links", joinColumns = @JoinColumn(name = "producto_id"))
    @Column(name = "url", length = 1000)
    private List<String> links = new ArrayList<>();

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "carpeta_id")
    private Carpeta carpeta;
}
