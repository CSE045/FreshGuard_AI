package com.freshguard;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class FreshGuardApplication {

    public static void main(String[] args) {
        SpringApplication.run(FreshGuardApplication.class, args);
    }
}
