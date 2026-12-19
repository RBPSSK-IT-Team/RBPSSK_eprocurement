-- ============================================================================
-- Migration 001: Vendor Registration & Profile Approval
-- Target DB: purchase_enquiry_db (MySQL 8.4)
-- Idempotent DDL + Transactional Legacy Backfill
-- ============================================================================

USE `purchase_enquiry_db`;

-- ----------------------------------------------------------------------------
-- 1. Extend users table for forced first/next login password change
-- ----------------------------------------------------------------------------
SET @col_mcp = (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'users'
      AND COLUMN_NAME = 'must_change_password'
);
SET @sql_mcp = IF(
    @col_mcp = 0,
    'ALTER TABLE `users` ADD COLUMN `must_change_password` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_active`',
    'SELECT 1'
);
PREPARE stmt_mcp FROM @sql_mcp;
EXECUTE stmt_mcp;
DEALLOCATE PREPARE stmt_mcp;

SET @col_pca = (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'users'
      AND COLUMN_NAME = 'password_changed_at'
);
SET @sql_pca = IF(
    @col_pca = 0,
    'ALTER TABLE `users` ADD COLUMN `password_changed_at` DATETIME DEFAULT NULL AFTER `must_change_password`',
    'SELECT 1'
);
PREPARE stmt_pca FROM @sql_pca;
EXECUTE stmt_pca;
DEALLOCATE PREPARE stmt_pca;

-- ----------------------------------------------------------------------------
-- 2. Vendor Code Sequence table (VND-0001 format)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `vendor_code_sequences` (
    `seq_key` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL,
    `last_number` INT UNSIGNED NOT NULL DEFAULT 0,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`seq_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Vendor Registration Profiles table (1:1 with suppliers)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `vendor_profiles` (
    `profile_id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `supplier_id` BIGINT UNSIGNED NOT NULL,
    `vendor_code` VARCHAR(50) COLLATE utf8mb4_unicode_ci NOT NULL,
    `approval_status` ENUM('DRAFT','PENDING_APPROVAL','APPROVED','REJECTED','REOPENED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DRAFT',
    `approval_type` ENUM('STANDARD','LEGACY') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'STANDARD',
    `profile_version` INT UNSIGNED NOT NULL DEFAULT 1,

    -- Organization
    `vendor_name` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
    `industry_type` ENUM('PRIVATE','CO_OPERATIVE','PUBLIC_LTD') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `year_of_establishment` SMALLINT UNSIGNED DEFAULT NULL,

    -- Complete Communication Address
    `comm_address` TEXT COLLATE utf8mb4_unicode_ci,
    `comm_at` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `comm_post` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `comm_taluka` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `comm_district` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `comm_state` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `comm_country` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `comm_pincode` VARCHAR(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,

    -- Complete Works Address
    `works_same_as_comm` TINYINT(1) NOT NULL DEFAULT 0,
    `works_address` TEXT COLLATE utf8mb4_unicode_ci,
    `works_at` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `works_post` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `works_taluka` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `works_district` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `works_state` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `works_country` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `works_pincode` VARCHAR(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,

    -- Contact Person & Communication Channels
    `contact_first_name` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `contact_middle_name` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `contact_last_name` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `encrypted_dob` TEXT COLLATE utf8mb4_unicode_ci,
    `landline_1` VARCHAR(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `landline_2` VARCHAR(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `fax` VARCHAR(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `mobile_1` VARCHAR(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `mobile_2` VARCHAR(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `website` VARCHAR(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `email_1` VARCHAR(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `email_2` VARCHAR(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,

    -- Tax & Timings
    `gst_registered` TINYINT(1) DEFAULT NULL,
    `gst_number` VARCHAR(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `gst_not_registered_reason` TEXT COLLATE utf8mb4_unicode_ci,
    `encrypted_pan` TEXT COLLATE utf8mb4_unicode_ci,
    `weekly_off` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `office_working_time` VARCHAR(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,

    -- Complete Bank Details
    `bank_name` VARCHAR(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `bank_branch` VARCHAR(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `bank_account_type` VARCHAR(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `encrypted_bank_account_number` TEXT COLLATE utf8mb4_unicode_ci,
    `bank_ifsc_code` VARCHAR(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `bank_branch_code` VARCHAR(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `bank_swift_code` VARCHAR(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,

    -- Categories & Scope
    `is_material_supplier` TINYINT(1) NOT NULL DEFAULT 0,
    `material_supplier_details` TEXT COLLATE utf8mb4_unicode_ci,
    `is_service_supplier` TINYINT(1) NOT NULL DEFAULT 0,
    `service_supplier_details` TEXT COLLATE utf8mb4_unicode_ci,
    `is_manufacturer` TINYINT(1) NOT NULL DEFAULT 0,
    `manufacturer_details` TEXT COLLATE utf8mb4_unicode_ci,
    `is_authorized_dealer` TINYINT(1) NOT NULL DEFAULT 0,
    `authorized_dealer_details` TEXT COLLATE utf8mb4_unicode_ci,
    `scope_of_supply` TEXT COLLATE utf8mb4_unicode_ci,
    `scope_of_services` TEXT COLLATE utf8mb4_unicode_ci,

    -- Signatory & Electronic Declaration
    `authorized_signatory_name` VARCHAR(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `authorized_signatory_designation` VARCHAR(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `declaration_accepted` TINYINT(1) NOT NULL DEFAULT 0,
    `declaration_accepted_at` DATETIME DEFAULT NULL,

    -- Office Use Details (Original PDF Fields Only)
    `visit_details` TEXT COLLATE utf8mb4_unicode_ci,
    `visit_date` DATE DEFAULT NULL,
    `visiting_officer_name` VARCHAR(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `visiting_officer_signature` VARCHAR(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `admin_remarks` TEXT COLLATE utf8mb4_unicode_ci,
    `approval_date` DATE DEFAULT NULL,
    `office_decision` ENUM('APPROVED','NOT_APPROVED') COLLATE utf8mb4_unicode_ci DEFAULT NULL,

    -- Workflow Metadata
    `submitted_at` DATETIME DEFAULT NULL,
    `submitted_by` BIGINT UNSIGNED DEFAULT NULL,
    `approved_at` DATETIME DEFAULT NULL,
    `approved_by` BIGINT UNSIGNED DEFAULT NULL,
    `rejected_at` DATETIME DEFAULT NULL,
    `rejected_by` BIGINT UNSIGNED DEFAULT NULL,
    `rejection_reason` TEXT COLLATE utf8mb4_unicode_ci,
    `reopened_at` DATETIME DEFAULT NULL,
    `reopened_by` BIGINT UNSIGNED DEFAULT NULL,
    `reopen_reason` TEXT COLLATE utf8mb4_unicode_ci,
    `created_by` BIGINT UNSIGNED DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    PRIMARY KEY (`profile_id`),
    UNIQUE KEY `uq_vp_supplier` (`supplier_id`),
    UNIQUE KEY `uq_vp_vendor_code` (`vendor_code`),
    KEY `idx_vp_status` (`approval_status`),
    KEY `idx_vp_type` (`approval_type`),
    CONSTRAINT `fk_vp_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_vp_submitted_by` FOREIGN KEY (`submitted_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT `fk_vp_approved_by` FOREIGN KEY (`approved_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT `fk_vp_rejected_by` FOREIGN KEY (`rejected_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT `fk_vp_reopened_by` FOREIGN KEY (`reopened_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT `fk_vp_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Vendor Supporting Documents table
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `vendor_documents` (
    `document_id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `profile_id` BIGINT UNSIGNED NOT NULL,
    `supplier_id` BIGINT UNSIGNED NOT NULL,
    `document_type` ENUM(
        'PAN_CARD',
        'GST_CERTIFICATE',
        'CANCELLED_CHEQUE',
        'AUTHORIZED_DEALER_CERTIFICATE',
        'INCORPORATION_CERTIFICATE',
        'ADDRESS_PROOF',
        'MSME_CERTIFICATE',
        'OTHER'
    ) COLLATE utf8mb4_unicode_ci NOT NULL,
    `original_file_name` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
    `stored_file_name` VARCHAR(255) COLLATE utf8mb4_unicode_ci NOT NULL,
    `storage_path` VARCHAR(500) COLLATE utf8mb4_unicode_ci NOT NULL,
    `mime_type` VARCHAR(100) COLLATE utf8mb4_unicode_ci NOT NULL,
    `file_size` BIGINT UNSIGNED NOT NULL,
    `is_active` TINYINT(1) NOT NULL DEFAULT 1,
    `replaced_by_document_id` BIGINT UNSIGNED DEFAULT NULL,
    `uploaded_by` BIGINT UNSIGNED NOT NULL,
    `uploaded_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (`document_id`),
    KEY `idx_vd_profile` (`profile_id`),
    KEY `idx_vd_supplier` (`supplier_id`),
    KEY `idx_vd_type_active` (`supplier_id`, `document_type`, `is_active`),
    CONSTRAINT `fk_vd_profile` FOREIGN KEY (`profile_id`) REFERENCES `vendor_profiles` (`profile_id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_vd_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_vd_uploaded_by` FOREIGN KEY (`uploaded_by`) REFERENCES `users` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Vendor Profile History table (Complete Audit & Encrypted Snapshots)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `vendor_profile_history` (
    `history_id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `profile_id` BIGINT UNSIGNED NOT NULL,
    `supplier_id` BIGINT UNSIGNED NOT NULL,
    `profile_version` INT UNSIGNED NOT NULL,
    `action` ENUM(
        'ACCOUNT_CREATED',
        'DRAFT_SAVED',
        'DOCUMENT_UPLOADED',
        'DOCUMENT_REPLACED',
        'DOCUMENT_DELETED',
        'SUBMITTED',
        'RESUBMITTED',
        'APPROVED',
        'REJECTED',
        'REOPENED_FOR_UPDATE',
        'LEGACY_BACKFILL'
    ) COLLATE utf8mb4_unicode_ci NOT NULL,
    `from_status` VARCHAR(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
    `to_status` VARCHAR(30) COLLATE utf8mb4_unicode_ci NOT NULL,
    `reason` TEXT COLLATE utf8mb4_unicode_ci,
    `profile_snapshot` JSON NOT NULL,
    `acted_by` BIGINT UNSIGNED DEFAULT NULL,
    `acted_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (`history_id`),
    KEY `idx_vph_profile` (`profile_id`),
    KEY `idx_vph_supplier` (`supplier_id`),
    KEY `idx_vph_acted_at` (`acted_at`),
    CONSTRAINT `fk_vph_profile` FOREIGN KEY (`profile_id`) REFERENCES `vendor_profiles` (`profile_id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_vph_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_vph_acted_by` FOREIGN KEY (`acted_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Transactional Seed & Legacy Vendor Backfill
-- ----------------------------------------------------------------------------
START TRANSACTION;

INSERT INTO `vendor_code_sequences` (`seq_key`, `last_number`)
SELECT
    'VND',
    COALESCE(
        MAX(CAST(SUBSTRING(`supplier_code`, 5) AS UNSIGNED)),
        0
    )
FROM `suppliers`
WHERE `supplier_code` REGEXP '^VND-[0-9]+$'
ON DUPLICATE KEY UPDATE
    `last_number` = GREATEST(`last_number`, VALUES(`last_number`));

-- Force password change on next login for existing SUPPLIER accounts
-- without altering existing usernames or password hashes (only if not already rotated).
UPDATE `users` u
LEFT JOIN `vendor_profiles` vp ON vp.`supplier_id` = u.`supplier_id`
SET u.`must_change_password` = 1
WHERE u.`role` = 'SUPPLIER'
  AND u.`password_changed_at` IS NULL
  AND vp.`profile_id` IS NULL;

-- Backfill existing suppliers as APPROVED (LEGACY), preserving IDs & relationships.
INSERT INTO `vendor_profiles` (
    `supplier_id`,
    `vendor_code`,
    `approval_status`,
    `approval_type`,
    `profile_version`,
    `vendor_name`,
    `comm_address`,
    `comm_district`,
    `comm_state`,
    `comm_pincode`,
    `contact_first_name`,
    `mobile_1`,
    `email_1`,
    `gst_registered`,
    `gst_number`,
    `office_decision`,
    `approval_date`,
    `approved_at`
)
SELECT
    s.`supplier_id`,
    s.`supplier_code`,
    'APPROVED',
    'LEGACY',
    1,
    s.`supplier_name`,
    s.`address`,
    s.`city`,
    s.`state`,
    s.`pincode`,
    s.`contact_person`,
    s.`phone`,
    s.`email`,
    CASE WHEN s.`gst_number` IS NOT NULL AND TRIM(s.`gst_number`) <> '' THEN 1 ELSE NULL END,
    s.`gst_number`,
    'APPROVED',
    DATE(s.`created_at`),
    s.`created_at`
FROM `suppliers` s
LEFT JOIN `vendor_profiles` vp ON vp.`supplier_id` = s.`supplier_id`
WHERE vp.`profile_id` IS NULL;

-- Record initial LEGACY_BACKFILL history rows for newly backfilled profiles
INSERT INTO `vendor_profile_history` (
    `profile_id`,
    `supplier_id`,
    `profile_version`,
    `action`,
    `from_status`,
    `to_status`,
    `reason`,
    `profile_snapshot`,
    `acted_by`
)
SELECT
    vp.`profile_id`,
    vp.`supplier_id`,
    vp.`profile_version`,
    'LEGACY_BACKFILL',
    NULL,
    'APPROVED',
    'Legacy supplier backfilled as APPROVED (LEGACY)',
    JSON_OBJECT(
        'vendor_code', vp.`vendor_code`,
        'vendor_name', vp.`vendor_name`,
        'approval_status', vp.`approval_status`,
        'approval_type', vp.`approval_type`,
        'comm_address', vp.`comm_address`,
        'comm_district', vp.`comm_district`,
        'comm_state', vp.`comm_state`,
        'comm_pincode', vp.`comm_pincode`,
        'contact_first_name', vp.`contact_first_name`,
        'mobile_1', vp.`mobile_1`,
        'email_1', vp.`email_1`,
        'gst_number', vp.`gst_number`
    ),
    NULL
FROM `vendor_profiles` vp
LEFT JOIN `vendor_profile_history` vph
    ON vph.`profile_id` = vp.`profile_id` AND vph.`action` = 'LEGACY_BACKFILL'
WHERE vp.`approval_type` = 'LEGACY'
  AND vph.`history_id` IS NULL;

COMMIT;
