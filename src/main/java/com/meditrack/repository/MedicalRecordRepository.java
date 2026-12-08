package com.meditrack.repository;

import com.meditrack.entity.MedicalRecord;
import com.meditrack.entity.Patient;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MedicalRecordRepository extends JpaRepository<MedicalRecord, Long> {
    List<MedicalRecord> findByPatientOrderByVisitDateDesc(Patient patient);
    List<MedicalRecord> findAllByIdIn(List<Long> ids);
}