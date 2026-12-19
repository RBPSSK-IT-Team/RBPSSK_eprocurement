-- ============================================================================
-- Migration 003: Vendor-Initiated Profile Reopen Requests
-- Target DB: purchase_enquiry_db (MySQL 8.x / InnoDB / utf8mb4_unicode_ci)
-- Idempotent DDL only. Preserves all existing records, vendor codes, and data.
-- ============================================================================

USE `purchase_enquiry_db`;

-- 1. Add reopen request tracking columns to `vendor_profiles`
SET @col_req_status = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'reopen_request_status'
);
SET @sql_req_status = IF(
    @col_req_status = 0,
    'ALTER TABLE `vendor_profiles` ADD COLUMN `reopen_request_status` ENUM(''NONE'',''PENDING'',''APPROVED'',''REJECTED'') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT ''NONE'' AFTER `reopen_reason`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_req_status; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_req_at = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'reopen_requested_at'
);
SET @sql_req_at = IF(
    @col_req_at = 0,
    'ALTER TABLE `vendor_profiles` ADD COLUMN `reopen_requested_at` DATETIME DEFAULT NULL AFTER `reopen_request_status`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_req_at; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_req_by = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'reopen_requested_by'
);
SET @sql_req_by = IF(
    @col_req_by = 0,
    'ALTER TABLE `vendor_profiles` ADD COLUMN `reopen_requested_by` BIGINT UNSIGNED DEFAULT NULL AFTER `reopen_requested_at`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_req_by; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_req_reason = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'reopen_request_reason'
);
SET @sql_req_reason = IF(
    @col_req_reason = 0,
    'ALTER TABLE `vendor_profiles` ADD COLUMN `reopen_request_reason` TEXT COLLATE utf8mb4_unicode_ci AFTER `reopen_requested_by`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_req_reason; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_rev_at = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'reopen_request_reviewed_at'
);
SET @sql_rev_at = IF(
    @col_rev_at = 0,
    'ALTER TABLE `vendor_profiles` ADD COLUMN `reopen_request_reviewed_at` DATETIME DEFAULT NULL AFTER `reopen_request_reason`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_rev_at; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_rev_by = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'reopen_request_reviewed_by'
);
SET @sql_rev_by = IF(
    @col_rev_by = 0,
    'ALTER TABLE `vendor_profiles` ADD COLUMN `reopen_request_reviewed_by` BIGINT UNSIGNED DEFAULT NULL AFTER `reopen_request_reviewed_at`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_rev_by; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_rev_note = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND COLUMN_NAME = 'reopen_request_review_note'
);
SET @sql_rev_note = IF(
    @col_rev_note = 0,
    'ALTER TABLE `vendor_profiles` ADD COLUMN `reopen_request_review_note` TEXT COLLATE utf8mb4_unicode_ci AFTER `reopen_request_reviewed_by`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_rev_note; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Index for quick Admin filtering of pending reopen requests
SET @idx_req_status = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND INDEX_NAME = 'idx_vp_reopen_req_status'
);
SET @sql_idx_req_status = IF(
    @idx_req_status = 0,
    'ALTER TABLE `vendor_profiles` ADD KEY `idx_vp_reopen_req_status` (`reopen_request_status`)',
    'SELECT 1'
);
PREPARE stmt FROM @sql_idx_req_status; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Foreign keys for requester and reviewer
SET @fk_req_by = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND CONSTRAINT_NAME = 'fk_vp_reopen_req_by'
);
SET @sql_fk_req_by = IF(
    @fk_req_by = 0,
    'ALTER TABLE `vendor_profiles` ADD CONSTRAINT `fk_vp_reopen_req_by` FOREIGN KEY (`reopen_requested_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE',
    'SELECT 1'
);
PREPARE stmt FROM @sql_fk_req_by; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @fk_rev_by = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profiles' AND CONSTRAINT_NAME = 'fk_vp_reopen_rev_by'
);
SET @sql_fk_rev_by = IF(
    @fk_rev_by = 0,
    'ALTER TABLE `vendor_profiles` ADD CONSTRAINT `fk_vp_reopen_rev_by` FOREIGN KEY (`reopen_request_reviewed_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE',
    'SELECT 1'
);
PREPARE stmt FROM @sql_fk_rev_by; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 2. Extend `vendor_profile_history.action` ENUM for reopen request audit trail
SET @vph_action_type = (
    SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profile_history' AND COLUMN_NAME = 'action'
    LIMIT 1
);
SET @sql_vph_action = IF(
    @vph_action_type NOT LIKE '%REOPEN_REQUESTED%',
    'ALTER TABLE `vendor_profile_history` MODIFY COLUMN `action` ENUM(''ACCOUNT_CREATED'',''DRAFT_SAVED'',''DOCUMENT_UPLOADED'',''DOCUMENT_REPLACED'',''DOCUMENT_DELETED'',''SUBMITTED'',''RESUBMITTED'',''APPROVED'',''REJECTED'',''REOPENED_FOR_UPDATE'',''LEGACY_BACKFILL'',''SELF_REGISTERED'',''EMAIL_VERIFIED'',''CODE_ASSIGNED'',''PASSWORD_RESET'',''REOPEN_REQUESTED'',''REOPEN_REQUEST_REJECTED'') COLLATE utf8mb4_unicode_ci NOT NULL',
    'SELECT 1'
);
PREPARE stmt FROM @sql_vph_action; EXECUTE stmt; DEALLOCATE PREPARE stmt;
