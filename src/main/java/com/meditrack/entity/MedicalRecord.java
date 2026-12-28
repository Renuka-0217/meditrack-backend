package com.meditrack.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "medical_records")
public class MedicalRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "patient_id", nullable = false)
    private Patient patient;

    @ManyToOne
    @JoinColumn(name = "doctor_id", nullable = false)
    private Doctor doctor;

    @Column(nullable = false)
    private String diagnosis;

    @Column(columnDefinition = "TEXT")
    private String symptoms;

    private Double weightKg;

    @Column(columnDefinition = "TEXT")
    private String prescription;

    @Column(columnDefinition = "TEXT")
    private String additionalInstructions;

    @Column(columnDefinition = "TEXT")
    private String clinicalNotes;

    @Column(columnDefinition = "TEXT")
    private String patientAddressSnapshot;

    private String doctorHospitalNameSnapshot;

    private String doctorHospitalAddressSnapshot;

    private LocalDateTime visitDate;

    public MedicalRecord() {
    }

    @PrePersist
    protected void onCreate() {
        this.visitDate = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Patient getPatient() {
        return patient;
    }

    public void setPatient(Patient patient) {
        this.patient = patient;
    }

    public Doctor getDoctor() {
        return doctor;
    }

    public void setDoctor(Doctor doctor) {
        this.doctor = doctor;
    }

    public String getDiagnosis() {
        return diagnosis;
    }

    public void setDiagnosis(String diagnosis) {
        this.diagnosis = diagnosis;
    }

    public String getSymptoms() {
        return symptoms;
    }

    public void setSymptoms(String symptoms) {
        this.symptoms = symptoms;
    }

    public Double getWeightKg() {
        return weightKg;
    }

    public void setWeightKg(Double weightKg) {
        this.weightKg = weightKg;
    }

    public String getPrescription() {
        return prescription;
    }

    public void setPrescription(String prescription) {
        this.prescription = prescription;
    }

    public String getAdditionalInstructions() {
        return additionalInstructions;
    }

    public void setAdditionalInstructions(String additionalInstructions) {
        this.additionalInstructions = additionalInstructions;
    }

    public String getClinicalNotes() {
        return clinicalNotes;
    }

    public void setClinicalNotes(String clinicalNotes) {
        this.clinicalNotes = clinicalNotes;
    }

    public String getPatientAddressSnapshot() {
        return patientAddressSnapshot;
    }

    public void setPatientAddressSnapshot(String patientAddressSnapshot) {
        this.patientAddressSnapshot = patientAddressSnapshot;
    }

    public String getDoctorHospitalNameSnapshot() {
        return doctorHospitalNameSnapshot;
    }

    public void setDoctorHospitalNameSnapshot(String doctorHospitalNameSnapshot) {
        this.doctorHospitalNameSnapshot = doctorHospitalNameSnapshot;
    }

    public String getDoctorHospitalAddressSnapshot() {
        return doctorHospitalAddressSnapshot;
    }

    public void setDoctorHospitalAddressSnapshot(String doctorHospitalAddressSnapshot) {
        this.doctorHospitalAddressSnapshot = doctorHospitalAddressSnapshot;
    }

    public LocalDateTime getVisitDate() {
        return visitDate;
    }

    public void setVisitDate(LocalDateTime visitDate) {
        this.visitDate = visitDate;
    }
}
