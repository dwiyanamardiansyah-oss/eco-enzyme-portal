-- =============================================================================
-- Database: eco_enzyme_db
-- Portal Manajemen Eco-Enzyme Warga Terpadu
-- MySQL 8.0+ / MariaDB (XAMPP / Laragon / MySQL Workbench / phpMyAdmin)
-- =============================================================================

CREATE DATABASE IF NOT EXISTS eco_enzyme_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE eco_enzyme_db;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS inventory_transactions;
DROP TABLE IF EXISTS environmental_distributions;
DROP TABLE IF EXISTS citizen_requests;
DROP TABLE IF EXISTS waste_deposits;
DROP TABLE IF EXISTS batches;
DROP TABLE IF EXISTS locations_or_containers;
DROP TABLE IF EXISTS environmental_areas;
DROP TABLE IF EXISTS education_guides;
DROP TABLE IF EXISTS users;

SET FOREIGN_KEY_CHECKS = 1;

-- 1. Tabel Pengguna (Admin Utama & Operator Lapangan)
CREATE TABLE users (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    whatsapp VARCHAR(30) NULL,
    password_hash TEXT NOT NULL,
    role ENUM('admin', 'operator') NOT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Tabel Lokasi Pengumpulan & Wadah Fermentasi
CREATE TABLE locations_or_containers (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    kind ENUM('location', 'container') NOT NULL,
    code VARCHAR(40) NOT NULL UNIQUE,
    name VARCHAR(140) NOT NULL,
    address_or_detail TEXT NOT NULL,
    capacity_liters DECIMAL(10, 2) NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_container_capacity CHECK (capacity_liters IS NULL OR capacity_liters > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Tabel Area Lingkungan Penyaluran
CREATE TABLE environmental_areas (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(140) NOT NULL UNIQUE,
    coordinator_name VARCHAR(120) NOT NULL,
    notes TEXT NULL,
    is_active TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Tabel Batch Fermentasi Eco-Enzyme (Rasio 3 : 1 : 10, Estimasi Panen 90 Hari)
CREATE TABLE batches (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    batch_code VARCHAR(40) NOT NULL UNIQUE,
    location_id INT UNSIGNED NOT NULL,
    container_id INT UNSIGNED NOT NULL,
    operator_id INT UNSIGNED NULL,
    organic_waste_kg DECIMAL(10, 2) NOT NULL,
    molasses_kg DECIMAL(10, 2) NOT NULL,
    water_liters DECIMAL(10, 2) NOT NULL,
    start_date DATE NOT NULL,
    estimated_harvest_date DATE NOT NULL,
    actual_harvest_date DATE NULL,
    harvest_volume_liters DECIMAL(10, 2) NULL,
    status ENUM('Fermentasi', 'Siap Panen', 'Sudah Dipanen') NOT NULL DEFAULT 'Fermentasi',
    notes TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_batch_location FOREIGN KEY (location_id) REFERENCES locations_or_containers(id) ON DELETE RESTRICT,
    CONSTRAINT fk_batch_container FOREIGN KEY (container_id) REFERENCES locations_or_containers(id) ON DELETE RESTRICT,
    CONSTRAINT fk_batch_operator FOREIGN KEY (operator_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_batch_waste CHECK (organic_waste_kg > 0),
    CONSTRAINT chk_batch_molasses CHECK (molasses_kg > 0),
    CONSTRAINT chk_batch_water CHECK (water_liters > 0),
    CONSTRAINT chk_batch_harvest CHECK (harvest_volume_liters IS NULL OR harvest_volume_liters > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Tabel Laporan Setoran Sampah Organik Warga
CREATE TABLE waste_deposits (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ticket_code VARCHAR(40) NOT NULL UNIQUE,
    citizen_name VARCHAR(120) NOT NULL,
    whatsapp VARCHAR(30) NOT NULL,
    location_id INT UNSIGNED NOT NULL,
    weight_kg DECIMAL(10, 2) NOT NULL,
    waste_type VARCHAR(160) NOT NULL,
    status ENUM('Menunggu', 'Terverifikasi', 'Ditolak') NOT NULL DEFAULT 'Menunggu',
    verified_by INT UNSIGNED NULL,
    verification_note TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_deposit_location FOREIGN KEY (location_id) REFERENCES locations_or_containers(id) ON DELETE RESTRICT,
    CONSTRAINT fk_deposit_verifier FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_deposit_weight CHECK (weight_kg > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Tabel Permintaan Eco-Enzyme Warga
CREATE TABLE citizen_requests (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    ticket_code VARCHAR(40) NOT NULL UNIQUE,
    citizen_name VARCHAR(120) NOT NULL,
    whatsapp VARCHAR(30) NOT NULL,
    area_name VARCHAR(140) NOT NULL,
    requested_liters DECIMAL(10, 2) NOT NULL,
    purpose TEXT NOT NULL,
    status ENUM('Menunggu', 'Disetujui', 'Selesai', 'Ditolak') NOT NULL DEFAULT 'Menunggu',
    processed_by INT UNSIGNED NULL,
    operator_note TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_request_processor FOREIGN KEY (processed_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_request_liters CHECK (requested_liters > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Tabel Penyaluran Eco-Enzyme untuk Lingkungan
CREATE TABLE environmental_distributions (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    area_id INT UNSIGNED NULL,
    area_name VARCHAR(140) NOT NULL,
    volume_liters DECIMAL(10, 2) NOT NULL,
    purpose TEXT NOT NULL,
    responsible_person VARCHAR(120) NOT NULL,
    recorded_by INT UNSIGNED NULL,
    distributed_at DATE NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_dist_area FOREIGN KEY (area_id) REFERENCES environmental_areas(id) ON DELETE SET NULL,
    CONSTRAINT fk_dist_recorder FOREIGN KEY (recorded_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_dist_volume CHECK (volume_liters > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Tabel Stock Ledger (Riwayat Mutasi Stok - Tidak Boleh Negatif)
CREATE TABLE inventory_transactions (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    transaction_type ENUM(
        'MASUK_PANEN',
        'KELUAR_WARGA',
        'PEMBALIKAN_WARGA',
        'KELUAR_LINGKUNGAN',
        'PENYESUAIAN'
    ) NOT NULL,
    delta_liters DECIMAL(10, 2) NOT NULL,
    balance_before DECIMAL(10, 2) NOT NULL,
    balance_after DECIMAL(10, 2) NOT NULL,
    reference_type VARCHAR(40) NOT NULL,
    reference_id INT UNSIGNED NOT NULL,
    notes TEXT NOT NULL,
    created_by INT UNSIGNED NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_tx_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_tx_balance_before CHECK (balance_before >= 0),
    CONSTRAINT chk_tx_balance_after CHECK (balance_after >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Tabel Pusat Edukasi Eco-Enzyme
CREATE TABLE education_guides (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    slug VARCHAR(80) NOT NULL UNIQUE,
    category VARCHAR(60) NOT NULL,
    title VARCHAR(180) NOT NULL,
    summary TEXT NOT NULL,
    content TEXT NOT NULL,
    sort_order INT NOT NULL DEFAULT 1,
    is_published TINYINT(1) NOT NULL DEFAULT 1,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Tabel Audit Log Sistem
CREATE TABLE audit_logs (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    actor_id INT UNSIGNED NULL,
    actor_name VARCHAR(120) NOT NULL,
    actor_role VARCHAR(30) NOT NULL,
    action VARCHAR(80) NOT NULL,
    entity_type VARCHAR(60) NOT NULL,
    entity_id VARCHAR(60) NOT NULL,
    details TEXT NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Indeks untuk mempercepat pencarian tiket, batch, dan ledger
CREATE INDEX idx_batches_status ON batches(status);
CREATE INDEX idx_batches_harvest_date ON batches(estimated_harvest_date);
CREATE INDEX idx_inventory_created_at ON inventory_transactions(created_at);
CREATE INDEX idx_audit_logs_created_at ON audit_logs(created_at);
