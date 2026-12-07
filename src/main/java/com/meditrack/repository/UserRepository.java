package com.meditrack.repository;

import com.meditrack.entity.AccountStatus;
import com.meditrack.entity.Role;
import com.meditrack.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmail(String email);
    boolean existsByEmail(String email);
    List<User> findByRoleAndStatus(Role role, AccountStatus status);
    List<User> findByStatus(AccountStatus status);
}