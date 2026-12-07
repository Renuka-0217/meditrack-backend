package com.meditrack.repository;

import com.meditrack.entity.MedicalReport;
import com.meditrack.entity.Patient;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MedicalReportRepository extends JpaRepository<MedicalReport, Long> {
    List<MedicalReport> findByPatientOrderByUploadedAtDesc(Patient patient);
}