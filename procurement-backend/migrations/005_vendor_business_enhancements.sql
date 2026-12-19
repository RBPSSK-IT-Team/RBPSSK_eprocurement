-- ============================================================================
-- Migration 005: Vendor Document Expiry Tracking & Reopen Withdraw Audit Action
-- Target DB: purchase_enquiry_db (MySQL 8.x / InnoDB / utf8mb4_unicode_ci)
-- Idempotent DDL only.
-- ============================================================================

USE `purchase_enquiry_db`;

-- 1. Add optional expiry_date column to vendor_documents
SET @col_vd_expiry = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_documents' AND COLUMN_NAME = 'expiry_date'
);
SET @sql_vd_expiry = IF(
    @col_vd_expiry = 0,
    'ALTER TABLE `vendor_documents` ADD COLUMN `expiry_date` DATE DEFAULT NULL AFTER `file_size`',
    'SELECT 1'
);
PREPARE stmt FROM @sql_vd_expiry; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_vd_expiry = (
    SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_documents' AND INDEX_NAME = 'idx_vd_expiry'
);
SET @sql_idx_vd_expiry = IF(
    @idx_vd_expiry = 0,
    'ALTER TABLE `vendor_documents` ADD KEY `idx_vd_expiry` (`supplier_id`, `is_active`, `expiry_date`)',
    'SELECT 1'
);
PREPARE stmt FROM @sql_idx_vd_expiry; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 2. Extend vendor_profile_history.action ENUM for REOPEN_REQUEST_WITHDRAWN
SET @vph_action_type = (
    SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'vendor_profile_history' AND COLUMN_NAME = 'action'
    LIMIT 1
);
SET @sql_vph_action = IF(
    @vph_action_type NOT LIKE '%REOPEN_REQUEST_WITHDRAWN%',
    'ALTER TABLE `vendor_profile_history` MODIFY COLUMN `action` ENUM(''ACCOUNT_CREATED'',''DRAFT_SAVED'',''DOCUMENT_UPLOADED'',''DOCUMENT_REPLACED'',''DOCUMENT_DELETED'',''SUBMITTED'',''RESUBMITTED'',''APPROVED'',''REJECTED'',''REOPENED_FOR_UPDATE'',''LEGACY_BACKFILL'',''SELF_REGISTERED'',''EMAIL_VERIFIED'',''CODE_ASSIGNED'',''PASSWORD_RESET'',''REOPEN_REQUESTED'',''REOPEN_REQUEST_REJECTED'',''REOPEN_REQUEST_WITHDRAWN'') COLLATE utf8mb4_unicode_ci NOT NULL',
    'SELECT 1'
);
PREPARE stmt FROM @sql_vph_action; EXECUTE stmt; DEALLOCATE PREPARE stmt;
