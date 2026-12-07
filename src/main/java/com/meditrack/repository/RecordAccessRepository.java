package com.meditrack.repository;

import com.meditrack.entity.AccessStatus;
import com.meditrack.entity.Doctor;
import com.meditrack.entity.Patient;
import com.meditrack.entity.RecordAccess;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface RecordAccessRepository extends JpaRepository<RecordAccess, Long> {
    List<RecordAccess> findByPatientOrderByRequestedAtDesc(Patient patient);
    List<RecordAccess> findByDoctorAndStatusIn(Doctor doctor, List<AccessStatus> statuses);
    Optional<RecordAccess> findByPatientAndDoctor(Patient patient, Doctor doctor);
}