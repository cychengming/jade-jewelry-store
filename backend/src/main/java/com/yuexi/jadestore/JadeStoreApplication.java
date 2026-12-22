package com.yuexi.jadestore;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class JadeStoreApplication {

    public static void main(String[] args) {
        SpringApplication.run(JadeStoreApplication.class, args);
    }
}
