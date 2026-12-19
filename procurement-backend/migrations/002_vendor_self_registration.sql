-- ============================================================================
-- Migration 002: Vendor Self-Registration, Email OTP & Duplicate Protection
-- Target DB: purchase_enquiry_db (MySQL 8.x / InnoDB / utf8mb4_unicode_ci)
-- Idempotent DDL only. Backfill is handled by 002_backfill_vendor_self_registration.js
-- Notes:
--   - Preserves all existing supplier_id, user_id, profile_id, SUP-*, VND-* codes.
--   - Zero silent GST data modification: aborts with SIGNAL SQLSTATE '45000' if
--     uncleaned blank/untrimmed/duplicate GST values would block uq_vp_gst_number.
--   - pan_hash uses a NON-UNIQUE index (idx_vp_pan_hash); PAN uniqueness is
--     enforced at the application layer (ALLOW_ADMIN_MULTI_BRANCH_PAN=false).
-- ============================================================================

USE `purchase_enquiry_db`;

-- Helper procedure for conditional SIGNAL SQLSTATE '45000' (preparable via CALL)
DROP PROCEDURE IF EXISTS `sp_abort_002_migration`;
CREATE PROCEDURE `sp_abort_002_migration`(IN err_msg VARCHAR(255))
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = err_msg;

-- ----------------------------------------------------------------------------
-- 1. Extend `users` for normalized identity & verification status
-- ----------------------------------------------------------------------------
SET @col_u_norm_email = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'normalized_email'
);
SET @sql_u_norm_email = IF(
    @col_u_norm_email = 0,
    'ALTER TABLE `users` ADD COLUMN `normalized_email` VARCHAR(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `email`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_u_norm_email; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_u_mobile = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'mobile'
);
SET @sql_u_mobile = IF(
    @col_u_mobile = 0,
    'ALTER TABLE `users` ADD COLUMN `mobile` VARCHAR(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `normalized_email`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_u_mobile; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_u_norm_mobile = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'normalized_mobile'
);
SET @sql_u_norm_mobile = IF(
    @col_u_norm_mobile = 0,
    'ALTER TABLE `users` ADD COLUMN `normalized_mobile` VARCHAR(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `mobile`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_u_norm_mobile; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_u_email_ver = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'email_verified'
);
SET @sql_u_email_ver = IF(
    @col_u_email_ver = 0,
    'ALTER TABLE `users` ADD COLUMN `email_verified` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_active`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_u_email_ver; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_u_mobile_ver = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'mobile_verified'
);
SET @sql_u_mobile_ver = IF(
    @col_u_mobile_ver = 0,
    'ALTER TABLE `users` ADD COLUMN `mobile_verified` TINYINT(1) NOT NULL DEFAULT 0 AFTER `email_verified`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_u_mobile_ver; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Unique indexes on users normalized_email & normalized_mobile (multiple NULLs allowed)
SET @idx_u_norm_email = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND INDEX_NAME = 'uq_users_normalized_email'
);
SET @sql_idx_u_norm_email = IF(
    @idx_u_norm_email = 0,
    'ALTER TABLE `users` ADD UNIQUE KEY `uq_users_normalized_email` (`normalized_email`)',
    'SELECT 1'
);
PREPARE stmt FROM @sql_idx_u_norm_email; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_u_norm_mobile = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND INDEX_NAME = 'uq_users_normalized_mobile'
);
SET @sql_idx_u_norm_mobile = IF(
    @idx_u_norm_mobile = 0,
    'ALTER TABLE `users` ADD UNIQUE KEY `uq_users_normalized_mobile` (`normalized_mobile`)',
    'SELECT 1'
);
PREPARE stmt FROM @sql_idx_u_norm_mobile; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ----------------------------------------------------------------------------
-- 2. Extend `vendor_profiles` for REG-XXXXX, nullable vendor_code, and hashes
-- ----------------------------------------------------------------------------
SET @vp_vc_nullable = (
    SELECT IS_NULLABLE FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'vendor_code'
    LIMIT 1
);
SET @sql_vp_vc_nullable = IF(
    @vp_vc_nullable = 'NO',
    'ALTER TABLE `vendor_profiles` MODIFY COLUMN `vendor_code` VARCHAR(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL',
    'SELECT 1'
);
PREPARE stmt FROM @sql_vp_vc_nullable; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_vp_reg_code = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'registration_code'
);
SET @sql_vp_reg_code = IF(
    @col_vp_reg_code = 0,
    'ALTER TABLE `vendor_profiles` ADD COLUMN `registration_code` VARCHAR(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `supplier_id`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_vp_reg_code; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_vp_reg_src = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'registration_source'
);
SET @sql_vp_reg_src = IF(
    @col_vp_reg_src = 0,
    'ALTER TABLE `vendor_profiles` ADD COLUMN `registration_source` ENUM(''ADMIN_INVITED'',''SELF_REGISTERED'',''LEGACY'') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT ''ADMIN_INVITED'' AFTER `approval_type`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_vp_reg_src; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_vp_norm_mobile = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'normalized_mobile_1'
);
SET @sql_vp_norm_mobile = IF(
    @col_vp_norm_mobile = 0,
    'ALTER TABLE `vendor_profiles` ADD COLUMN `normalized_mobile_1` VARCHAR(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `mobile_1`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_vp_norm_mobile; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_vp_norm_email = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'normalized_email_1'
);
SET @sql_vp_norm_email = IF(
    @col_vp_norm_email = 0,
    'ALTER TABLE `vendor_profiles` ADD COLUMN `normalized_email_1` VARCHAR(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `email_1`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_vp_norm_email; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_vp_pan_hash = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'pan_hash'
);
SET @sql_vp_pan_hash = IF(
    @col_vp_pan_hash = 0,
    'ALTER TABLE `vendor_profiles` ADD COLUMN `pan_hash` CHAR(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL AFTER `encrypted_pan`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_vp_pan_hash; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Indexes on vendor_profiles
SET @idx_vp_reg_code = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND INDEX_NAME = 'uq_vp_registration_code'
);
SET @sql_idx_vp_reg_code = IF(
    @idx_vp_reg_code = 0,
    'ALTER TABLE `vendor_profiles` ADD UNIQUE KEY `uq_vp_registration_code` (`registration_code`)',
    'SELECT 1'
);
PREPARE stmt FROM @sql_idx_vp_reg_code; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_vp_norm_email = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND INDEX_NAME = 'uq_vp_norm_email_1'
);
SET @sql_idx_vp_norm_email = IF(
    @idx_vp_norm_email = 0,
    'ALTER TABLE `vendor_profiles` ADD UNIQUE KEY `uq_vp_norm_email_1` (`normalized_email_1`)',
    'SELECT 1'
);
PREPARE stmt FROM @sql_idx_vp_norm_email; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_vp_norm_mobile = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND INDEX_NAME = 'uq_vp_norm_mobile_1'
);
SET @sql_idx_vp_norm_mobile = IF(
    @idx_vp_norm_mobile = 0,
    'ALTER TABLE `vendor_profiles` ADD UNIQUE KEY `uq_vp_norm_mobile_1` (`normalized_mobile_1`)',
    'SELECT 1'
);
PREPARE stmt FROM @sql_idx_vp_norm_mobile; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Pre-flight GST safety check before creating uq_vp_gst_number (no silent GST UPDATE)
SET @idx_vp_gst = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND INDEX_NAME = 'uq_vp_gst_number'
);
SET @vp_blank_gst = (
    SELECT COUNT(*) FROM `vendor_profiles`
    WHERE `gst_number` IS NOT NULL AND TRIM(`gst_number`) = ''
);
SET @vp_untrimmed_gst = (
    SELECT COUNT(*) FROM `vendor_profiles`
    WHERE `gst_number` IS NOT NULL AND TRIM(`gst_number`) <> ''
      AND BINARY `gst_number` <> BINARY UPPER(TRIM(`gst_number`))
);
SET @vp_dup_gst = (
    SELECT COUNT(*) FROM (
        SELECT UPPER(TRIM(`gst_number`)) AS norm_gst
        FROM `vendor_profiles`
        WHERE `gst_number` IS NOT NULL AND TRIM(`gst_number`) <> ''
        GROUP BY UPPER(TRIM(`gst_number`))
        HAVING COUNT(*) > 1
    ) AS dup_gst_tbl
);
SET @gst_guard_msg = CONCAT(
    'Aborting uq_vp_gst_number: blank=', @vp_blank_gst,
    ', untrimmed/lowercase=', @vp_untrimmed_gst,
    ', duplicate=', @vp_dup_gst,
    '. Run audit-legacy-duplicates.js and approved cleanup first.'
);
SET @sql_gst_guard = IF(
    @idx_vp_gst = 0 AND (@vp_blank_gst > 0 OR @vp_untrimmed_gst > 0 OR @vp_dup_gst > 0),
    CONCAT('CALL `sp_abort_002_migration`(', QUOTE(@gst_guard_msg), ')'),
    'SELECT 1'
);
PREPARE stmt FROM @sql_gst_guard; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql_idx_vp_gst = IF(
    @idx_vp_gst = 0,
    'ALTER TABLE `vendor_profiles` ADD UNIQUE KEY `uq_vp_gst_number` (`gst_number`)',
    'SELECT 1'
);
PREPARE stmt FROM @sql_idx_vp_gst; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Non-unique index for PAN HMAC-SHA256 hash (application-enforced uniqueness)
SET @idx_vp_pan_hash = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND INDEX_NAME = 'idx_vp_pan_hash'
);
SET @sql_idx_vp_pan_hash = IF(
    @idx_vp_pan_hash = 0,
    'ALTER TABLE `vendor_profiles` ADD KEY `idx_vp_pan_hash` (`pan_hash`)',
    'SELECT 1'
);
PREPARE stmt FROM @sql_idx_vp_pan_hash; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_vp_reg_src = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND INDEX_NAME = 'idx_vp_reg_source'
);
SET @sql_idx_vp_reg_src = IF(
    @idx_vp_reg_src = 0,
    'ALTER TABLE `vendor_profiles` ADD KEY `idx_vp_reg_source` (`registration_source`)',
    'SELECT 1'
);
PREPARE stmt FROM @sql_idx_vp_reg_src; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ----------------------------------------------------------------------------
-- 3. Extend `vendor_profile_history.action` ENUM for self-registration audit
-- ----------------------------------------------------------------------------
SET @vph_action_type = (
    SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profile_history' AND COLUMN_NAME = 'action'
    LIMIT 1
);
SET @sql_vph_action = IF(
    @vph_action_type NOT LIKE '%SELF_REGISTERED%',
    'ALTER TABLE `vendor_profile_history` MODIFY COLUMN `action` ENUM(''ACCOUNT_CREATED'',''DRAFT_SAVED'',''DOCUMENT_UPLOADED'',''DOCUMENT_REPLACED'',''DOCUMENT_DELETED'',''SUBMITTED'',''RESUBMITTED'',''APPROVED'',''REJECTED'',''REOPENED_FOR_UPDATE'',''LEGACY_BACKFILL'',''SELF_REGISTERED'',''EMAIL_VERIFIED'',''CODE_ASSIGNED'',''PASSWORD_RESET'') COLLATE utf8mb4_unicode_ci NOT NULL',
    'SELECT 1'
);
PREPARE stmt FROM @sql_vph_action; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ----------------------------------------------------------------------------
-- 4. Dedicated Temporary Registration Table (never stores plaintext passwords/OTPs)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `pending_vendor_registrations` (
    `pending_id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `vendor_name` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
    `contact_first_name` VARCHAR(100) COLLATE utf8mb4_unicode_ci NOT NULL,
    `contact_middle_name` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `contact_last_name` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `normalized_email` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
    `normalized_mobile` VARCHAR(20) COLLATE utf8mb4_unicode_ci NOT NULL,
    `password_hash` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
    `captcha_verified` TINYINT(1) NOT NULL DEFAULT 0,
    `ip_address` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `user_agent` TEXT COLLATE utf8mb4_unicode_ci,
    `expires_at` DATETIME NOT NULL,
    `consumed_at` DATETIME DEFAULT NULL,
    `created_supplier_id` BIGINT UNSIGNED DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (`pending_id`),
    KEY `idx_pvr_email_active` (`normalized_email`, `consumed_at`, `expires_at`),
    KEY `idx_pvr_mobile_active` (`normalized_mobile`, `consumed_at`, `expires_at`),
    KEY `idx_pvr_expires` (`expires_at`),
    CONSTRAINT `fk_pvr_created_supplier` FOREIGN KEY (`created_supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Channel-Agnostic OTP Table (Email now, SMS ready, Forgot Password)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `verification_otps` (
    `otp_id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `purpose` ENUM('VENDOR_REGISTRATION','PASSWORD_RESET','MOBILE_VERIFICATION') COLLATE utf8mb4_unicode_ci NOT NULL,
    `channel` ENUM('EMAIL','SMS') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'EMAIL',
    `recipient` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
    `target_type` ENUM('PENDING_VENDOR','USER') COLLATE utf8mb4_unicode_ci NOT NULL,
    `target_id` BIGINT UNSIGNED NOT NULL,
    `otp_hash` CHAR(64) COLLATE utf8mb4_unicode_ci NOT NULL,
    `attempts` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `max_attempts` TINYINT UNSIGNED NOT NULL DEFAULT 5,
    `resend_count` TINYINT UNSIGNED NOT NULL DEFAULT 0,
    `last_sent_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `expires_at` DATETIME NOT NULL,
    `locked_until` DATETIME DEFAULT NULL,
    `consumed_at` DATETIME DEFAULT NULL,
    `ip_address` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (`otp_id`),
    KEY `idx_vo_lookup` (`purpose`, `channel`, `recipient`, `consumed_at`, `expires_at`),
    KEY `idx_vo_target` (`target_type`, `target_id`, `purpose`),
    KEY `idx_vo_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Reconcile REG and VND sequence keys across users, suppliers, vendor_profiles
--    (Preserves every existing SUP-*, VND-* code; never reuses existing numbers)
-- ----------------------------------------------------------------------------
INSERT INTO `vendor_code_sequences` (`seq_key`, `last_number`)
SELECT 'REG', COALESCE(MAX(seq_num), 0)
FROM (
    SELECT CAST(SUBSTRING(`registration_code`, 5) AS UNSIGNED) AS seq_num
    FROM `vendor_profiles`
    WHERE `registration_code` REGEXP '^REG-[0-9]+$'
    UNION ALL
    SELECT CAST(SUBSTRING(`supplier_code`, 5) AS UNSIGNED) AS seq_num
    FROM `suppliers`
    WHERE `supplier_code` REGEXP '^REG-[0-9]+$'
    UNION ALL
    SELECT CAST(SUBSTRING(`username`, 5) AS UNSIGNED) AS seq_num
    FROM `users`
    WHERE `username` REGEXP '^REG-[0-9]+$'
) AS reg_nums
ON DUPLICATE KEY UPDATE
    `last_number` = GREATEST(`last_number`, VALUES(`last_number`));

INSERT INTO `vendor_code_sequences` (`seq_key`, `last_number`)
SELECT 'VND', COALESCE(MAX(seq_num), 0)
FROM (
    SELECT CAST(SUBSTRING(`vendor_code`, 5) AS UNSIGNED) AS seq_num
    FROM `vendor_profiles`
    WHERE `vendor_code` REGEXP '^VND-[0-9]+$'
    UNION ALL
    SELECT CAST(SUBSTRING(`supplier_code`, 5) AS UNSIGNED) AS seq_num
    FROM `suppliers`
    WHERE `supplier_code` REGEXP '^VND-[0-9]+$'
    UNION ALL
    SELECT CAST(SUBSTRING(`username`, 5) AS UNSIGNED) AS seq_num
    FROM `users`
    WHERE `username` REGEXP '^VND-[0-9]+$'
) AS vnd_nums
ON DUPLICATE KEY UPDATE
    `last_number` = GREATEST(`last_number`, VALUES(`last_number`));

DROP PROCEDURE IF EXISTS `sp_abort_002_migration`;
