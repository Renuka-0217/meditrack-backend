package com.meditrack.config;

import com.meditrack.entity.AccountStatus;
import com.meditrack.entity.Role;
import com.meditrack.entity.User;
import com.meditrack.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(UserRepository userRepository, PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    public void run(String... args) {
        userRepository.findByEmail("admin@meditrack.com").ifPresentOrElse(
            existing -> {
                if (!existing.getPassword().startsWith("$2a$")) {
                    existing.setPassword(passwordEncoder.encode("admin123"));
                    userRepository.save(existing);
                }
            },
            () -> {
                User admin = new User();
                admin.setFullName("System Admin");
                admin.setEmail("admin@meditrack.com");
                admin.setPassword(passwordEncoder.encode("admin123"));
                admin.setPhone("9999999999");
                admin.setRole(Role.ADMIN);
                admin.setStatus(AccountStatus.APPROVED);
                userRepository.save(admin);
            }
        );
    }
}