-- ============================================================================
-- Rollback for Migration 002: Vendor Self-Registration, OTP & Duplicate Protection
-- Target DB: purchase_enquiry_db
-- Pre-Flight Safety Guards (executed BEFORE any DROP, DELETE, or ALTER):
--   - Aborts with SIGNAL SQLSTATE '45000' if any SELF_REGISTERED profiles,
--     NULL vendor_code profiles, active pending registrations, active OTPs,
--     or 002 audit history entries exist.
--   - Preserves all existing SUP-*, VND-*, supplier_id, user_id, and enquiry rows.
-- ============================================================================

USE `purchase_enquiry_db`;

-- Helper procedure for conditional SIGNAL SQLSTATE '45000' (preparable via CALL)
DROP PROCEDURE IF EXISTS `sp_abort_002_rollback`;
CREATE PROCEDURE `sp_abort_002_rollback`(IN err_msg VARCHAR(255))
SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = err_msg;

-- ----------------------------------------------------------------------------
-- 0. Pre-Flight Guards (Read-Only Checks Before Any Destructive DDL/DML)
-- ----------------------------------------------------------------------------
SET @has_pvr_tbl = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pending_vendor_registrations'
);
SET @active_pending_count = 0;
SET @sql_chk_pvr = IF(
    @has_pvr_tbl > 0,
    'SELECT COUNT(*) INTO @active_pending_count FROM `pending_vendor_registrations` WHERE `consumed_at` IS NULL AND `expires_at` > NOW()',
    'SELECT 0 INTO @active_pending_count'
);
PREPARE stmt FROM @sql_chk_pvr; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_vo_tbl = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'verification_otps'
);
SET @active_otp_count = 0;
SET @sql_chk_vo = IF(
    @has_vo_tbl > 0,
    'SELECT COUNT(*) INTO @active_otp_count FROM `verification_otps` WHERE `consumed_at` IS NULL AND `expires_at` > NOW()',
    'SELECT 0 INTO @active_otp_count'
);
PREPARE stmt FROM @sql_chk_vo; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_vp_reg_cols = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles'
      AND COLUMN_NAME IN ('registration_source', 'registration_code')
);
SET @self_reg_count = 0;
SET @sql_chk_vp = IF(
    @has_vp_reg_cols = 2,
    'SELECT COUNT(*) INTO @self_reg_count FROM `vendor_profiles` WHERE `registration_source` = ''SELF_REGISTERED'' OR `registration_code` IS NOT NULL OR `vendor_code` IS NULL',
    'SELECT COUNT(*) INTO @self_reg_count FROM `vendor_profiles` WHERE `vendor_code` IS NULL'
);
PREPARE stmt FROM @sql_chk_vp; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @new_action_count = (
    SELECT COUNT(*) FROM `vendor_profile_history`
    WHERE `action` IN ('SELF_REGISTERED','EMAIL_VERIFIED','CODE_ASSIGNED','PASSWORD_RESET')
);

SET @rb_guard_triggered = IF(
    @self_reg_count > 0 OR @active_pending_count > 0 OR @active_otp_count > 0 OR @new_action_count > 0,
    1,
    0
);
SET @rb_guard_msg = CONCAT(
    'Rollback 002 aborted to protect post-migration data: self_reg_profiles=', @self_reg_count,
    ', active_pending_registrations=', @active_pending_count,
    ', active_otps=', @active_otp_count,
    ', new_audit_actions=', @new_action_count
);
SET @sql_rb_guard = IF(
    @rb_guard_triggered = 1,
    CONCAT('CALL `sp_abort_002_rollback`(', QUOTE(@rb_guard_msg), ')'),
    'SELECT 1'
);
PREPARE stmt FROM @sql_rb_guard; EXECUTE stmt; DEALLOCATE PREPARE stmt;

DROP PROCEDURE IF EXISTS `sp_abort_002_rollback`;

-- ----------------------------------------------------------------------------
-- 1. Drop new temporary registration & OTP tables (safe: guards confirmed 0 active)
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `verification_otps`;
DROP TABLE IF EXISTS `pending_vendor_registrations`;

-- ----------------------------------------------------------------------------
-- 2. Remove REG sequence key (keep VND untouched)
-- ----------------------------------------------------------------------------
DELETE FROM `vendor_code_sequences` WHERE `seq_key` = 'REG';

-- ----------------------------------------------------------------------------
-- 3. Revert vendor_profiles indexes & columns
-- ----------------------------------------------------------------------------
SET @idx_vp_reg_src = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND INDEX_NAME = 'idx_vp_reg_source'
);
SET @sql = IF(@idx_vp_reg_src > 0, 'ALTER TABLE `vendor_profiles` DROP INDEX `idx_vp_reg_source`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_vp_pan_hash = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND INDEX_NAME = 'idx_vp_pan_hash'
);
SET @sql = IF(@idx_vp_pan_hash > 0, 'ALTER TABLE `vendor_profiles` DROP INDEX `idx_vp_pan_hash`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_vp_gst = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND INDEX_NAME = 'uq_vp_gst_number'
);
SET @sql = IF(@idx_vp_gst > 0, 'ALTER TABLE `vendor_profiles` DROP INDEX `uq_vp_gst_number`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_vp_norm_mobile = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND INDEX_NAME = 'uq_vp_norm_mobile_1'
);
SET @sql = IF(@idx_vp_norm_mobile > 0, 'ALTER TABLE `vendor_profiles` DROP INDEX `uq_vp_norm_mobile_1`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_vp_norm_email = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND INDEX_NAME = 'uq_vp_norm_email_1'
);
SET @sql = IF(@idx_vp_norm_email > 0, 'ALTER TABLE `vendor_profiles` DROP INDEX `uq_vp_norm_email_1`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_vp_reg_code = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND INDEX_NAME = 'uq_vp_registration_code'
);
SET @sql = IF(@idx_vp_reg_code > 0, 'ALTER TABLE `vendor_profiles` DROP INDEX `uq_vp_registration_code`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_vp_pan_hash = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'pan_hash'
);
SET @sql = IF(@col_vp_pan_hash > 0, 'ALTER TABLE `vendor_profiles` DROP COLUMN `pan_hash`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_vp_norm_email = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'normalized_email_1'
);
SET @sql = IF(@col_vp_norm_email > 0, 'ALTER TABLE `vendor_profiles` DROP COLUMN `normalized_email_1`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_vp_norm_mobile = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'normalized_mobile_1'
);
SET @sql = IF(@col_vp_norm_mobile > 0, 'ALTER TABLE `vendor_profiles` DROP COLUMN `normalized_mobile_1`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_vp_reg_src = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'registration_source'
);
SET @sql = IF(@col_vp_reg_src > 0, 'ALTER TABLE `vendor_profiles` DROP COLUMN `registration_source`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_vp_reg_code = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'registration_code'
);
SET @sql = IF(@col_vp_reg_code > 0, 'ALTER TABLE `vendor_profiles` DROP COLUMN `registration_code`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @vp_vc_nullable = (
    SELECT IS_NULLABLE FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'vendor_code'
    LIMIT 1
);
SET @null_vc_count = (SELECT COUNT(*) FROM `vendor_profiles` WHERE `vendor_code` IS NULL);
SET @sql = IF(
    @vp_vc_nullable = 'YES' AND @null_vc_count = 0,
    'ALTER TABLE `vendor_profiles` MODIFY COLUMN `vendor_code` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL',
    'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ----------------------------------------------------------------------------
-- 4. Revert users indexes & columns
-- ----------------------------------------------------------------------------
SET @idx_u_norm_mobile = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND INDEX_NAME = 'uq_users_normalized_mobile'
);
SET @sql = IF(@idx_u_norm_mobile > 0, 'ALTER TABLE `users` DROP INDEX `uq_users_normalized_mobile`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_u_norm_email = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND INDEX_NAME = 'uq_users_normalized_email'
);
SET @sql = IF(@idx_u_norm_email > 0, 'ALTER TABLE `users` DROP INDEX `uq_users_normalized_email`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'mobile_verified');
SET @sql = IF(@col > 0, 'ALTER TABLE `users` DROP COLUMN `mobile_verified`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'email_verified');
SET @sql = IF(@col > 0, 'ALTER TABLE `users` DROP COLUMN `email_verified`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'normalized_mobile');
SET @sql = IF(@col > 0, 'ALTER TABLE `users` DROP COLUMN `normalized_mobile`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'mobile');
SET @sql = IF(@col > 0, 'ALTER TABLE `users` DROP COLUMN `mobile`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col = (SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'normalized_email');
SET @sql = IF(@col > 0, 'ALTER TABLE `users` DROP COLUMN `normalized_email`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ----------------------------------------------------------------------------
-- 5. Revert vendor_profile_history.action ENUM
-- ----------------------------------------------------------------------------
SET @vph_action_type = (
    SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profile_history' AND COLUMN_NAME = 'action'
    LIMIT 1
);
SET @sql = IF(
    @vph_action_type LIKE '%SELF_REGISTERED%' AND @new_action_count = 0,
    'ALTER TABLE `vendor_profile_history` MODIFY COLUMN `action` ENUM(''ACCOUNT_CREATED'',''DRAFT_SAVED'',''DOCUMENT_UPLOADED'',''DOCUMENT_REPLACED'',''DOCUMENT_DELETED'',''SUBMITTED'',''RESUBMITTED'',''APPROVED'',''REJECTED'',''REOPENED_FOR_UPDATE'',''LEGACY_BACKFILL'') COLLATE utf8mb4_unicode_ci NOT NULL',
    'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
