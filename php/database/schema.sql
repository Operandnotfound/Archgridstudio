-- ARCHGRID STUDIO — database schema
-- MySQL 8.0 / MariaDB 10.6+, utf8mb4, InnoDB.
-- Import with phpMyAdmin or: mysql -u USER -p DBNAME < schema.sql

SET NAMES utf8mb4;
SET time_zone = '+05:30';

-- ---------------------------------------------------------------------------
-- Enquiries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS enquiries (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  public_ref      CHAR(12)        NOT NULL,
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  name            VARCHAR(120)    NOT NULL,
  contact_method  ENUM('email','phone','whatsapp') NOT NULL,
  email           VARCHAR(255)    NOT NULL,
  phone           VARCHAR(40)     NULL,
  project_type    ENUM('residential','commercial','renovation','specialist') NOT NULL,
  location        VARCHAR(160)    NOT NULL,
  area            VARCHAR(60)     NULL,
  services        JSON            NULL,
  brief           TEXT            NOT NULL,
  budget_range    VARCHAR(60)     NULL,
  start_window    VARCHAR(60)     NULL,
  callback_time   VARCHAR(60)     NULL,
  source_page     VARCHAR(160)    NULL,
  source          ENUM('form','chatbot') NOT NULL DEFAULT 'form',
  status          ENUM('new','contacted','quoted','won','lost','spam') NOT NULL DEFAULT 'new',
  email_status    ENUM('pending','sent','failed') NOT NULL DEFAULT 'pending',
  email_attempts  TINYINT UNSIGNED NOT NULL DEFAULT 0,
  email_last_error VARCHAR(500)   NULL,
  email_sent_at   DATETIME        NULL,
  admin_notes     TEXT            NULL,
  ip_hash         CHAR(64)        NULL,
  user_agent_hash CHAR(64)        NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_public_ref (public_ref),
  KEY idx_created_at (created_at),
  KEY idx_status (status),
  KEY idx_email (email),
  KEY idx_email_status (email_status, email_attempts)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Consent records (one per enquiry; versioned policy)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS consents (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  enquiry_id       BIGINT UNSIGNED NOT NULL,
  policy_version   VARCHAR(20)     NOT NULL,
  consent_text_hash CHAR(64)      NOT NULL,
  granted_at       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ip_hash          CHAR(64)        NULL,
  PRIMARY KEY (id),
  KEY idx_enquiry (enquiry_id),
  CONSTRAINT fk_consents_enquiry FOREIGN KEY (enquiry_id) REFERENCES enquiries (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Unmatched chatbot questions (no personal data)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS chat_unmatched (
  id                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  normalised_query  VARCHAR(200)    NOT NULL,
  created_at        DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Rate limiting (hashed keys only)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS rate_limits (
  key_hash      CHAR(64)        NOT NULL,
  window_start  DATETIME        NOT NULL,
  count         SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (key_hash, window_start),
  KEY idx_window (window_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Admin users
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admin_users (
  id              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  email           VARCHAR(255)    NOT NULL,
  password_hash   VARCHAR(255)    NOT NULL,
  created_at      DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login_at   DATETIME        NULL,
  failed_attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  locked_until    DATETIME        NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_admin_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Audit log
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_log (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  admin_id   BIGINT UNSIGNED NULL,
  action     VARCHAR(60)     NOT NULL,
  target     VARCHAR(120)    NULL,
  created_at DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_created_at (created_at),
  KEY idx_admin (admin_id),
  CONSTRAINT fk_audit_admin FOREIGN KEY (admin_id) REFERENCES admin_users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------------
-- Retention settings (read by cron/purge.php; overridable in .env)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS settings (
  setting_key   VARCHAR(60)  NOT NULL,
  setting_value VARCHAR(255) NOT NULL,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (setting_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO settings (setting_key, setting_value) VALUES
  ('retention_months', '24'),
  ('chat_unmatched_retention_days', '90'),
  ('policy_version', '1.0.0')
ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);
