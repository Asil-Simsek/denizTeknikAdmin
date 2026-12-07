// src/main/java/com/denizteknic/backend/config/SchedulerConfig.java
package com.denizteknic.backend.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;

@Configuration
public class SchedulerConfig {
    @Bean
    public ThreadPoolTaskScheduler taskScheduler() {
        ThreadPoolTaskScheduler sch = new ThreadPoolTaskScheduler();
        sch.setPoolSize(4);
        sch.setThreadNamePrefix("reminder-");
        sch.initialize();
        return sch;
    }
}
