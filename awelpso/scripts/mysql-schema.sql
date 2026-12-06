-- AWEL-PSO MySQL schema (database: ews)
-- Dibuat dari migrasi Supabase. MySQL 8.x.

CREATE TABLE IF NOT EXISTS `students` (
  `id` CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  `nim` VARCHAR(50) NOT NULL UNIQUE,
  `nama` VARCHAR(255) NOT NULL,
  `program_studi` VARCHAR(255) NOT NULL,
  `angkatan` VARCHAR(10) NOT NULL,
  `gender` ENUM('L','P') NOT NULL DEFAULT 'L',
  `risk_level` VARCHAR(20) NOT NULL DEFAULT 'Low Risk',
  `probability` DECIMAL(5,2) NOT NULL DEFAULT 0,
  `last_prediction` DATE NULL,
  `intervention_status` VARCHAR(30) NOT NULL DEFAULT 'Belum Dilakukan',
  `ipk` DECIMAL(3,2) NOT NULL DEFAULT 0,
  `semester` INT NOT NULL DEFAULT 1,
  `dosen_id` CHAR(36) NULL COMMENT 'Dosen wali penanggung jawab (user_profiles.id)',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_students_nim` (`nim`),
  INDEX `idx_students_risk` (`risk_level`),
  INDEX `idx_students_dosen` (`dosen_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `predictions` (
  `id` CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  `student_id` CHAR(36) NOT NULL,
  `tanggal` DATE NOT NULL DEFAULT (CURRENT_DATE),
  `probability` DECIMAL(5,2) NOT NULL DEFAULT 0,
  `risk_level` VARCHAR(20) NOT NULL DEFAULT 'Low Risk',
  `prediction` VARCHAR(50) NOT NULL DEFAULT 'Tidak Dropout',
  `model_version` VARCHAR(50) NOT NULL DEFAULT 'AWEL-PSO-v1.0',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_pred_student` (`student_id`),
  INDEX `idx_pred_tanggal` (`tanggal`),
  CONSTRAINT `fk_pred_student` FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `interventions` (
  `id` CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  `student_id` CHAR(36) NOT NULL,
  `jenis` VARCHAR(255) NOT NULL,
  `tanggal` DATE NOT NULL DEFAULT (CURRENT_DATE),
  `status` VARCHAR(30) NOT NULL DEFAULT 'Belum Dilakukan',
  `dosen` VARCHAR(255) NOT NULL,
  `catatan` TEXT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_intv_student` (`student_id`),
  CONSTRAINT `fk_intv_student` FOREIGN KEY (`student_id`) REFERENCES `students`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `user_profiles` (
  `id` CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  `email` VARCHAR(255) NOT NULL UNIQUE,
  `full_name` VARCHAR(255) NOT NULL DEFAULT '',
  `password_hash` VARCHAR(255) NOT NULL DEFAULT '',
  `role` VARCHAR(30) NOT NULL DEFAULT 'Dosen Wali',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `student_nim` VARCHAR(50) NULL COMMENT 'NIM mahasiswa tertaut (untuk role Mahasiswa)',
  `program_studi` VARCHAR(255) NULL COMMENT 'Nama program studi tertaut (untuk role Program Studi)',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_user_email` (`email`),
  INDEX `idx_user_role` (`role`),
  INDEX `idx_user_nim` (`student_nim`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `ref_prodi` (
  `code` INT PRIMARY KEY,
  `name` VARCHAR(255) NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `ref_intervention_types` (
  `id` CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  `nama` VARCHAR(255) NOT NULL UNIQUE,
  `deskripsi` TEXT NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `ref_recommendations` (
  `id` CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  `risk_level` VARCHAR(20) NOT NULL UNIQUE,
  `title` VARCHAR(255) NOT NULL DEFAULT '',
  `actions` JSON NOT NULL,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `app_settings` (
  `key` VARCHAR(100) PRIMARY KEY,
  `value` JSON NOT NULL,
  `description` VARCHAR(255) NOT NULL DEFAULT '',
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS `audit_log` (
  `id` CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  `user_id` CHAR(36) NULL,
  `email` VARCHAR(255) NOT NULL DEFAULT '',
  `role` VARCHAR(30) NOT NULL DEFAULT '',
  `action` VARCHAR(50) NOT NULL COMMENT 'login | view_profile | predict | train | activate_model',
  `student_id` CHAR(36) NULL,
  `nim` VARCHAR(50) NULL,
  `detail` VARCHAR(500) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_audit_user` (`user_id`),
  INDEX `idx_audit_action` (`action`),
  INDEX `idx_audit_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
