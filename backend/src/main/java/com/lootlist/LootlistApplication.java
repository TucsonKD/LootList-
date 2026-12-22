package com.lootlist;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class LootlistApplication {

    public static void main(String[] args) {
        SpringApplication.run(LootlistApplication.class, args);
    }
}
