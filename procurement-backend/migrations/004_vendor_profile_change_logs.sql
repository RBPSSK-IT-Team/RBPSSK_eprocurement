-- ============================================================================
-- Migration 004: Structured Field & Document Change Logs Table
-- Target DB: purchase_enquiry_db (MySQL 8.x / InnoDB / utf8mb4_unicode_ci)
-- Idempotent DDL only. Records exact per-field & per-document changes with
-- timestamps so auditors/DBAs can directly query what changed and when.
-- ============================================================================

USE `purchase_enquiry_db`;

CREATE TABLE IF NOT EXISTS `vendor_profile_change_logs` (
    `change_id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `history_id` BIGINT UNSIGNED DEFAULT NULL,
    `profile_id` BIGINT UNSIGNED NOT NULL,
    `supplier_id` BIGINT UNSIGNED NOT NULL,
    `profile_version` INT UNSIGNED NOT NULL,
    `change_source` ENUM(
        'DRAFT_SAVED',
        'SUBMITTED',
        'RESUBMITTED',
        'DOCUMENT_UPLOADED',
        'DOCUMENT_REPLACED',
        'DOCUMENT_DELETED'
    ) COLLATE utf8mb4_unicode_ci NOT NULL,
    `change_category` ENUM('FIELD', 'DOCUMENT') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'FIELD',
    `field_name` VARCHAR(100) COLLATE utf8mb4_unicode_ci NOT NULL,
    `field_label` VARCHAR(150) COLLATE utf8mb4_unicode_ci NOT NULL,
    `previous_value` TEXT COLLATE utf8mb4_unicode_ci,
    `new_value` TEXT COLLATE utf8mb4_unicode_ci,
    `changed_by` BIGINT UNSIGNED DEFAULT NULL,
    `changed_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

    PRIMARY KEY (`change_id`),
    KEY `idx_vpcl_supplier_time` (`supplier_id`, `changed_at`),
    KEY `idx_vpcl_history` (`history_id`),
    KEY `idx_vpcl_field` (`field_name`),
    CONSTRAINT `fk_vpcl_history` FOREIGN KEY (`history_id`) REFERENCES `vendor_profile_history` (`history_id`) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT `fk_vpcl_profile` FOREIGN KEY (`profile_id`) REFERENCES `vendor_profiles` (`profile_id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_vpcl_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT `fk_vpcl_changed_by` FOREIGN KEY (`changed_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
