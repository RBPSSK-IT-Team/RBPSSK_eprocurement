CREATE DATABASE  IF NOT EXISTS `purchase_enquiry_db` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;
USE `purchase_enquiry_db`;
-- MySQL dump 10.13  Distrib 8.4.11, for Win64 (x86_64)
--
-- Host: localhost    Database: purchase_enquiry_db
-- ------------------------------------------------------
-- Server version	8.4.11

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `chairman_final_rates`
--

DROP TABLE IF EXISTS `chairman_final_rates`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chairman_final_rates` (
  `final_rate_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `meeting_id` bigint unsigned NOT NULL,
  `enquiry_id` bigint unsigned NOT NULL,
  `supplier_id` bigint unsigned NOT NULL,
  `enquiry_item_id` bigint unsigned NOT NULL,
  `final_rate` decimal(18,6) NOT NULL,
  `final_quantity` decimal(18,3) NOT NULL,
  `final_amount` decimal(65,3) GENERATED ALWAYS AS ((`final_rate` * `final_quantity`)) STORED,
  `difference_amount` decimal(65,3) DEFAULT NULL,
  `discount_level` enum('RATE_WISE','ITEM_AMOUNT_WISE','TOTAL_AMOUNT_WISE') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `item_discount_type` enum('FIXED','PERCENTAGE') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `item_discount_value` decimal(18,3) DEFAULT NULL,
  `created_by` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`final_rate_id`),
  UNIQUE KEY `uq_chairman_final_rate` (`meeting_id`,`enquiry_id`,`supplier_id`,`enquiry_item_id`),
  KEY `idx_cfr_meeting` (`meeting_id`),
  KEY `idx_cfr_enquiry` (`enquiry_id`),
  KEY `idx_cfr_supplier` (`supplier_id`),
  KEY `idx_cfr_item` (`enquiry_item_id`),
  KEY `fk_cfr_created_by` (`created_by`),
  CONSTRAINT `fk_cfr_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_cfr_enquiry` FOREIGN KEY (`enquiry_id`) REFERENCES `purchase_enquiries` (`enquiry_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_cfr_item` FOREIGN KEY (`enquiry_item_id`) REFERENCES `enquiry_items` (`enquiry_item_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_cfr_meeting` FOREIGN KEY (`meeting_id`) REFERENCES `purchase_meetings` (`meeting_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_cfr_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `chairman_final_rates`
--

LOCK TABLES `chairman_final_rates` WRITE;
/*!40000 ALTER TABLE `chairman_final_rates` DISABLE KEYS */;
/*!40000 ALTER TABLE `chairman_final_rates` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `chairman_supplier_discounts`
--

DROP TABLE IF EXISTS `chairman_supplier_discounts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chairman_supplier_discounts` (
  `discount_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `meeting_id` bigint unsigned NOT NULL,
  `enquiry_id` bigint unsigned NOT NULL,
  `supplier_id` bigint unsigned NOT NULL,
  `discount_level` enum('RATE_WISE','ITEM_AMOUNT_WISE','TOTAL_AMOUNT_WISE') COLLATE utf8mb4_unicode_ci NOT NULL,
  `discount_type` enum('FIXED','PERCENTAGE') COLLATE utf8mb4_unicode_ci NOT NULL,
  `discount_value` decimal(18,3) NOT NULL DEFAULT '0.000',
  `gross_total` decimal(18,3) DEFAULT NULL,
  `discount_amount` decimal(18,3) DEFAULT NULL,
  `net_total` decimal(18,3) DEFAULT NULL,
  `created_by` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`discount_id`),
  UNIQUE KEY `uq_supplier_discount` (`meeting_id`,`enquiry_id`,`supplier_id`),
  CONSTRAINT `chk_discount_percentage` CHECK (((`discount_type` <> _utf8mb4'PERCENTAGE') or (`discount_value` <= 100))),
  CONSTRAINT `chk_discount_value` CHECK ((`discount_value` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `chairman_supplier_discounts`
--

LOCK TABLES `chairman_supplier_discounts` WRITE;
/*!40000 ALTER TABLE `chairman_supplier_discounts` DISABLE KEYS */;
/*!40000 ALTER TABLE `chairman_supplier_discounts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `chairman_supplier_terms`
--

DROP TABLE IF EXISTS `chairman_supplier_terms`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `chairman_supplier_terms` (
  `id` int NOT NULL AUTO_INCREMENT,
  `meeting_id` int NOT NULL,
  `enquiry_id` int NOT NULL,
  `supplier_id` int NOT NULL,
  `terms_conditions` json NOT NULL,
  `created_by` int NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_chairman_supplier_terms` (`meeting_id`,`enquiry_id`,`supplier_id`),
  KEY `idx_cst_meeting` (`meeting_id`),
  KEY `idx_cst_enquiry` (`enquiry_id`),
  KEY `idx_cst_supplier` (`supplier_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `chairman_supplier_terms`
--

LOCK TABLES `chairman_supplier_terms` WRITE;
/*!40000 ALTER TABLE `chairman_supplier_terms` DISABLE KEYS */;
/*!40000 ALTER TABLE `chairman_supplier_terms` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `decryption_audit_logs`
--

DROP TABLE IF EXISTS `decryption_audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `decryption_audit_logs` (
  `log_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `response_id` bigint unsigned NOT NULL,
  `action` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DECRYPT',
  `ip_address` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_agent` text COLLATE utf8mb4_unicode_ci,
  `decrypted_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`log_id`),
  KEY `idx_decryption_logs_user` (`user_id`),
  KEY `idx_decryption_logs_response` (`response_id`),
  KEY `idx_decryption_logs_date` (`decrypted_at`),
  CONSTRAINT `fk_decryption_logs_response` FOREIGN KEY (`response_id`) REFERENCES `supplier_responses` (`response_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_decryption_logs_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `decryption_audit_logs`
--

LOCK TABLES `decryption_audit_logs` WRITE;
/*!40000 ALTER TABLE `decryption_audit_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `decryption_audit_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `enquiry_items`
--

DROP TABLE IF EXISTS `enquiry_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `enquiry_items` (
  `enquiry_item_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `enquiry_id` bigint unsigned NOT NULL,
  `serial_number` int NOT NULL,
  `item_code` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `item_name` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `unit` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `enquiry_quantity` decimal(18,3) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`enquiry_item_id`),
  UNIQUE KEY `uq_enquiry_item_serial` (`enquiry_id`,`serial_number`),
  KEY `idx_enquiry_items_enquiry` (`enquiry_id`),
  CONSTRAINT `fk_enquiry_items_enquiry` FOREIGN KEY (`enquiry_id`) REFERENCES `purchase_enquiries` (`enquiry_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `enquiry_items`
--

LOCK TABLES `enquiry_items` WRITE;
/*!40000 ALTER TABLE `enquiry_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `enquiry_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `enquiry_suppliers`
--

DROP TABLE IF EXISTS `enquiry_suppliers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `enquiry_suppliers` (
  `enquiry_supplier_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `enquiry_id` bigint unsigned NOT NULL,
  `supplier_id` bigint unsigned NOT NULL,
  `shared_at` datetime DEFAULT NULL,
  `response_status` enum('PENDING','DRAFT','SUBMITTED','LOCKED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `submitted_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`enquiry_supplier_id`),
  UNIQUE KEY `uq_enquiry_supplier` (`enquiry_id`,`supplier_id`),
  KEY `idx_enquiry_suppliers_enquiry` (`enquiry_id`),
  KEY `idx_enquiry_suppliers_supplier` (`supplier_id`),
  CONSTRAINT `fk_enquiry_suppliers_enquiry` FOREIGN KEY (`enquiry_id`) REFERENCES `purchase_enquiries` (`enquiry_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_enquiry_suppliers_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `enquiry_suppliers`
--

LOCK TABLES `enquiry_suppliers` WRITE;
/*!40000 ALTER TABLE `enquiry_suppliers` DISABLE KEYS */;
/*!40000 ALTER TABLE `enquiry_suppliers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `meeting_enquiries`
--

DROP TABLE IF EXISTS `meeting_enquiries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `meeting_enquiries` (
  `meeting_enquiry_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `meeting_id` bigint unsigned NOT NULL,
  `enquiry_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`meeting_enquiry_id`),
  UNIQUE KEY `uq_meeting_enquiry` (`meeting_id`,`enquiry_id`),
  KEY `idx_meeting_enquiries_meeting` (`meeting_id`),
  KEY `idx_meeting_enquiries_enquiry` (`enquiry_id`),
  CONSTRAINT `fk_meeting_enquiries_enquiry` FOREIGN KEY (`enquiry_id`) REFERENCES `purchase_enquiries` (`enquiry_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_meeting_enquiries_meeting` FOREIGN KEY (`meeting_id`) REFERENCES `purchase_meetings` (`meeting_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `meeting_enquiries`
--

LOCK TABLES `meeting_enquiries` WRITE;
/*!40000 ALTER TABLE `meeting_enquiries` DISABLE KEYS */;
/*!40000 ALTER TABLE `meeting_enquiries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `meeting_work_enquiries`
--

DROP TABLE IF EXISTS `meeting_work_enquiries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `meeting_work_enquiries` (
  `meeting_work_enquiry_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `meeting_id` bigint unsigned NOT NULL,
  `work_enquiry_id` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`meeting_work_enquiry_id`),
  UNIQUE KEY `uq_meeting_work_enquiry` (`meeting_id`,`work_enquiry_id`),
  KEY `idx_mwe_meeting` (`meeting_id`),
  KEY `idx_mwe_enquiry` (`work_enquiry_id`),
  CONSTRAINT `fk_mwe_enquiry` FOREIGN KEY (`work_enquiry_id`) REFERENCES `work_enquiries` (`work_enquiry_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_mwe_meeting` FOREIGN KEY (`meeting_id`) REFERENCES `purchase_meetings` (`meeting_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `meeting_work_enquiries`
--

LOCK TABLES `meeting_work_enquiries` WRITE;
/*!40000 ALTER TABLE `meeting_work_enquiries` DISABLE KEYS */;
/*!40000 ALTER TABLE `meeting_work_enquiries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pending_vendor_registrations`
--

DROP TABLE IF EXISTS `pending_vendor_registrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pending_vendor_registrations` (
  `pending_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `vendor_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `contact_first_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `contact_middle_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `contact_last_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `normalized_email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `normalized_mobile` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `captcha_verified` tinyint(1) NOT NULL DEFAULT '0',
  `ip_address` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_agent` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `expires_at` datetime NOT NULL,
  `consumed_at` datetime DEFAULT NULL,
  `created_supplier_id` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`pending_id`),
  KEY `idx_pvr_email_active` (`normalized_email`,`consumed_at`,`expires_at`),
  KEY `idx_pvr_mobile_active` (`normalized_mobile`,`consumed_at`,`expires_at`),
  KEY `idx_pvr_expires` (`expires_at`),
  KEY `fk_pvr_created_supplier` (`created_supplier_id`),
  CONSTRAINT `fk_pvr_created_supplier` FOREIGN KEY (`created_supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pending_vendor_registrations`
--

LOCK TABLES `pending_vendor_registrations` WRITE;
/*!40000 ALTER TABLE `pending_vendor_registrations` DISABLE KEYS */;
INSERT INTO `pending_vendor_registrations` VALUES (3,'Rockerz pvt ltd','Mayur',NULL,'Gadave','mayurgadave21@gmail.com','7720872353','$2b$12$sDuN8RctqUzPMTcNO8TM4OQht4MhtEU.IGtmrVjh0LAca3onbvO0K',1,'::1','Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36 Edg/159.0.0.0','2026-12-18 13:16:20','2026-12-18 12:47:06',5,'2026-12-18 07:16:20','2026-12-18 07:17:06');
/*!40000 ALTER TABLE `pending_vendor_registrations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `purchase_enquiries`
--

DROP TABLE IF EXISTS `purchase_enquiries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchase_enquiries` (
  `enquiry_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `enquiry_number` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `division` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `enquiry_date` date DEFAULT NULL,
  `valid_up_to` date DEFAULT NULL,
  `pdf_file_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pdf_storage_path` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pdf_uploaded_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `status` enum('DRAFT','PROCESSING','PENDING_REVIEW','READY_TO_SHARE','SHARED','RESPONSE_IN_PROGRESS','RESPONSE_CLOSED','UNDER_REVIEW','COMPLETED','CANCELLED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PROCESSING',
  `created_by` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`enquiry_id`),
  UNIQUE KEY `enquiry_number` (`enquiry_number`),
  KEY `idx_enquiries_status` (`status`),
  KEY `idx_enquiries_created_by` (`created_by`),
  CONSTRAINT `fk_enquiry_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `purchase_enquiries`
--

LOCK TABLES `purchase_enquiries` WRITE;
/*!40000 ALTER TABLE `purchase_enquiries` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchase_enquiries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `purchase_meetings`
--

DROP TABLE IF EXISTS `purchase_meetings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `purchase_meetings` (
  `meeting_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `meeting_number` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `meeting_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `meeting_date` date NOT NULL,
  `created_by` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`meeting_id`),
  UNIQUE KEY `uq_meeting_number` (`meeting_number`),
  KEY `idx_meeting_date` (`meeting_date`),
  KEY `idx_meeting_created_by` (`created_by`),
  CONSTRAINT `fk_meeting_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `purchase_meetings`
--

LOCK TABLES `purchase_meetings` WRITE;
/*!40000 ALTER TABLE `purchase_meetings` DISABLE KEYS */;
/*!40000 ALTER TABLE `purchase_meetings` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `supplier_response_items`
--

DROP TABLE IF EXISTS `supplier_response_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `supplier_response_items` (
  `response_item_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `response_id` bigint unsigned NOT NULL,
  `enquiry_item_id` bigint unsigned NOT NULL,
  `encrypted_response_quantity` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `encrypted_rate` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `remarks` text COLLATE utf8mb4_unicode_ci,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`response_item_id`),
  UNIQUE KEY `uq_response_enquiry_item` (`response_id`,`enquiry_item_id`),
  KEY `fk_response_items_enquiry_item` (`enquiry_item_id`),
  KEY `idx_response_items_response` (`response_id`),
  CONSTRAINT `fk_response_items_enquiry_item` FOREIGN KEY (`enquiry_item_id`) REFERENCES `enquiry_items` (`enquiry_item_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_response_items_response` FOREIGN KEY (`response_id`) REFERENCES `supplier_responses` (`response_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `supplier_response_items`
--

LOCK TABLES `supplier_response_items` WRITE;
/*!40000 ALTER TABLE `supplier_response_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `supplier_response_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `supplier_responses`
--

DROP TABLE IF EXISTS `supplier_responses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `supplier_responses` (
  `response_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `enquiry_supplier_id` bigint unsigned NOT NULL,
  `status` enum('DRAFT','SUBMITTED','LOCKED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DRAFT',
  `submitted_at` datetime DEFAULT NULL,
  `locked_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`response_id`),
  UNIQUE KEY `uq_supplier_response` (`enquiry_supplier_id`),
  KEY `idx_supplier_responses_status` (`status`),
  CONSTRAINT `fk_supplier_responses_enquiry_supplier` FOREIGN KEY (`enquiry_supplier_id`) REFERENCES `enquiry_suppliers` (`enquiry_supplier_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `supplier_responses`
--

LOCK TABLES `supplier_responses` WRITE;
/*!40000 ALTER TABLE `supplier_responses` DISABLE KEYS */;
/*!40000 ALTER TABLE `supplier_responses` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `suppliers`
--

DROP TABLE IF EXISTS `suppliers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `suppliers` (
  `supplier_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `supplier_code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `supplier_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `address` text COLLATE utf8mb4_unicode_ci,
  `city` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `state` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `pincode` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `contact_person` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `gst_number` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`supplier_id`),
  UNIQUE KEY `supplier_code` (`supplier_code`)
) ENGINE=InnoDB AUTO_INCREMENT=20 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `suppliers`
--

LOCK TABLES `suppliers` WRITE;
/*!40000 ALTER TABLE `suppliers` DISABLE KEYS */;
INSERT INTO `suppliers` VALUES (5,'VND-00001','Rockerz pvt ltd','House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\nISLAMPUR, Islampur, Islampur, Walwa','Sangli','Maharashtra','415313','Mayur Manoj Gadave','7720872353','mayurgadave21@gmail.com','27ABCDE1234F1Z5',1,'2026-12-18 07:17:06','2026-12-18 10:18:19');
/*!40000 ALTER TABLE `suppliers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `user_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `username` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` enum('PURCHASE_ADMIN','SUPPLIER','PURCHASE_COMMITTEE_CHAIRMAN') COLLATE utf8mb4_unicode_ci NOT NULL,
  `supplier_id` bigint unsigned DEFAULT NULL,
  `full_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `normalized_email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mobile` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `normalized_mobile` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `email_verified` tinyint(1) NOT NULL DEFAULT '0',
  `mobile_verified` tinyint(1) NOT NULL DEFAULT '0',
  `must_change_password` tinyint(1) NOT NULL DEFAULT '0',
  `password_changed_at` datetime DEFAULT NULL,
  `last_login_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `username` (`username`),
  UNIQUE KEY `uq_users_normalized_email` (`normalized_email`),
  UNIQUE KEY `uq_users_normalized_mobile` (`normalized_mobile`),
  KEY `idx_users_role` (`role`),
  KEY `idx_users_supplier` (`supplier_id`),
  CONSTRAINT `fk_users_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=22 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'admin','$2b$12$slmIyU9PWVpAjaj8apFjwO7d0CFD8CXZvtb7Mn5DqXPgUDT036SPG','PURCHASE_ADMIN',NULL,'Purchase Admin','purchase.admin@rpssk.com','purchase.admin@rpssk.com',NULL,NULL,1,1,0,0,NULL,'2026-12-19 10:15:01','2026-09-22 05:08:48','2026-12-19 04:45:01'),(2,'c','$2b$12$KHRrmFzN0qJ4V8YP5e5PWOP2tMR5mb0cpKYEE17WgCaZ3yvySJgEO','PURCHASE_COMMITTEE_CHAIRMAN',NULL,'Purchase Committee Chairman','chairman@rpssk.com','chairman@rpssk.com',NULL,NULL,1,1,0,0,NULL,'2026-12-18 10:02:42','2026-09-22 05:08:49','2026-12-18 07:05:17'),(7,'VND-00001','$2b$12$sDuN8RctqUzPMTcNO8TM4OQht4MhtEU.IGtmrVjh0LAca3onbvO0K','SUPPLIER',5,'Rockerz pvt ltd','mayurgadave21@gmail.com','mayurgadave21@gmail.com','7720872353','7720872353',1,1,0,0,NULL,'2026-12-19 09:48:15','2026-12-18 07:17:06','2026-12-19 04:18:15');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `vendor_code_sequences`
--

DROP TABLE IF EXISTS `vendor_code_sequences`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `vendor_code_sequences` (
  `seq_key` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `last_number` int unsigned NOT NULL DEFAULT '0',
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`seq_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `vendor_code_sequences`
--

LOCK TABLES `vendor_code_sequences` WRITE;
/*!40000 ALTER TABLE `vendor_code_sequences` DISABLE KEYS */;
INSERT INTO `vendor_code_sequences` VALUES ('REG',1,'2026-12-18 10:42:27'),('VND',1,'2026-12-18 10:42:27');
/*!40000 ALTER TABLE `vendor_code_sequences` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `vendor_documents`
--

DROP TABLE IF EXISTS `vendor_documents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `vendor_documents` (
  `document_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `profile_id` bigint unsigned NOT NULL,
  `supplier_id` bigint unsigned NOT NULL,
  `document_type` enum('PAN_CARD','GST_CERTIFICATE','CANCELLED_CHEQUE','AUTHORIZED_DEALER_CERTIFICATE','INCORPORATION_CERTIFICATE','ADDRESS_PROOF','MSME_CERTIFICATE','OTHER') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `original_file_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `stored_file_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `storage_path` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `mime_type` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `file_size` bigint unsigned NOT NULL,
  `expiry_date` date DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `replaced_by_document_id` bigint unsigned DEFAULT NULL,
  `uploaded_by` bigint unsigned NOT NULL,
  `uploaded_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`document_id`),
  KEY `idx_vd_profile` (`profile_id`),
  KEY `idx_vd_supplier` (`supplier_id`),
  KEY `idx_vd_type_active` (`supplier_id`,`document_type`,`is_active`),
  KEY `fk_vd_uploaded_by` (`uploaded_by`),
  KEY `idx_vd_expiry` (`supplier_id`,`is_active`,`expiry_date`),
  CONSTRAINT `fk_vd_profile` FOREIGN KEY (`profile_id`) REFERENCES `vendor_profiles` (`profile_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_vd_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_vd_uploaded_by` FOREIGN KEY (`uploaded_by`) REFERENCES `users` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=50 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `vendor_documents`
--

LOCK TABLES `vendor_documents` WRITE;
/*!40000 ALTER TABLE `vendor_documents` DISABLE KEYS */;
INSERT INTO `vendor_documents` VALUES (9,5,5,'PAN_CARD','Attendance_Detailed_All_Employees_April_2025.pdf','1797581405915_c9dd84b0_Attendance_Detailed_All_Employees_April_2025.pdf','D:\\Projects\\chat_pdf project - Copy\\pdf-backend\\uploads\\vendors\\5\\1797581405915_c9dd84b0_Attendance_Detailed_All_Employees_April_2025.pdf','application/pdf',27251,NULL,1,NULL,7,'2026-12-18 13:40:05'),(10,5,5,'CANCELLED_CHEQUE','HOD-SPECIAL-2024-25-ALL.pdf','1797581418618_524f8c5f_HOD-SPECIAL-2024-25-ALL.pdf','D:\\Projects\\chat_pdf project - Copy\\pdf-backend\\uploads\\vendors\\5\\1797581418618_524f8c5f_HOD-SPECIAL-2024-25-ALL.pdf','application/pdf',2880,NULL,1,NULL,7,'2026-12-18 13:40:18'),(11,5,5,'INCORPORATION_CERTIFICATE','1000777779.jpg','1797581422595_01a5a557_1000777779.jpg','D:\\Projects\\chat_pdf project - Copy\\pdf-backend\\uploads\\vendors\\5\\1797581422595_01a5a557_1000777779.jpg','image/jpeg',208057,NULL,1,NULL,7,'2026-12-18 13:40:22'),(12,5,5,'GST_CERTIFICATE','Attendance_Detailed_All_Employees_Complete_History.pdf','1797581428586_c1972da2_Attendance_Detailed_All_Employees_Complete_History.pdf','D:\\Projects\\chat_pdf project - Copy\\pdf-backend\\uploads\\vendors\\5\\1797581428586_c1972da2_Attendance_Detailed_All_Employees_Complete_History.pdf','application/pdf',946477,NULL,1,NULL,7,'2026-12-18 13:40:28'),(13,5,5,'AUTHORIZED_DEALER_CERTIFICATE','Attendance_Detailed_All_Employees_Complete_History.pdf','1797581444406_e48cb7a6_Attendance_Detailed_All_Employees_Complete_History.pdf','D:\\Projects\\chat_pdf project - Copy\\pdf-backend\\uploads\\vendors\\5\\1797581444406_e48cb7a6_Attendance_Detailed_All_Employees_Complete_History.pdf','application/pdf',946477,NULL,1,NULL,7,'2026-12-18 13:40:44');
/*!40000 ALTER TABLE `vendor_documents` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `vendor_profile_change_logs`
--

DROP TABLE IF EXISTS `vendor_profile_change_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `vendor_profile_change_logs` (
  `change_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `history_id` bigint unsigned DEFAULT NULL,
  `profile_id` bigint unsigned NOT NULL,
  `supplier_id` bigint unsigned NOT NULL,
  `profile_version` int unsigned NOT NULL,
  `change_source` enum('DRAFT_SAVED','SUBMITTED','RESUBMITTED','DOCUMENT_UPLOADED','DOCUMENT_REPLACED','DOCUMENT_DELETED') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `change_category` enum('FIELD','DOCUMENT') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'FIELD',
  `field_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `field_label` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `previous_value` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `new_value` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `changed_by` bigint unsigned DEFAULT NULL,
  `changed_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`change_id`),
  KEY `idx_vpcl_supplier_time` (`supplier_id`,`changed_at`),
  KEY `idx_vpcl_history` (`history_id`),
  KEY `idx_vpcl_field` (`field_name`),
  KEY `fk_vpcl_profile` (`profile_id`),
  KEY `fk_vpcl_changed_by` (`changed_by`),
  CONSTRAINT `fk_vpcl_changed_by` FOREIGN KEY (`changed_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_vpcl_history` FOREIGN KEY (`history_id`) REFERENCES `vendor_profile_history` (`history_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_vpcl_profile` FOREIGN KEY (`profile_id`) REFERENCES `vendor_profiles` (`profile_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_vpcl_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=210 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `vendor_profile_change_logs`
--

LOCK TABLES `vendor_profile_change_logs` WRITE;
/*!40000 ALTER TABLE `vendor_profile_change_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `vendor_profile_change_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `vendor_profile_history`
--

DROP TABLE IF EXISTS `vendor_profile_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `vendor_profile_history` (
  `history_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `profile_id` bigint unsigned NOT NULL,
  `supplier_id` bigint unsigned NOT NULL,
  `profile_version` int unsigned NOT NULL,
  `action` enum('ACCOUNT_CREATED','DRAFT_SAVED','DOCUMENT_UPLOADED','DOCUMENT_REPLACED','DOCUMENT_DELETED','SUBMITTED','RESUBMITTED','APPROVED','REJECTED','REOPENED_FOR_UPDATE','LEGACY_BACKFILL','SELF_REGISTERED','EMAIL_VERIFIED','CODE_ASSIGNED','PASSWORD_RESET','REOPEN_REQUESTED','REOPEN_REQUEST_REJECTED','REOPEN_REQUEST_WITHDRAWN') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `from_status` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `to_status` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `reason` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `profile_snapshot` json NOT NULL,
  `acted_by` bigint unsigned DEFAULT NULL,
  `acted_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`history_id`),
  KEY `idx_vph_profile` (`profile_id`),
  KEY `idx_vph_supplier` (`supplier_id`),
  KEY `idx_vph_acted_at` (`acted_at`),
  KEY `fk_vph_acted_by` (`acted_by`),
  CONSTRAINT `fk_vph_acted_by` FOREIGN KEY (`acted_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_vph_profile` FOREIGN KEY (`profile_id`) REFERENCES `vendor_profiles` (`profile_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_vph_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=202 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `vendor_profile_history`
--

LOCK TABLES `vendor_profile_history` WRITE;
/*!40000 ALTER TABLE `vendor_profile_history` DISABLE KEYS */;
INSERT INTO `vendor_profile_history` VALUES (27,5,5,1,'SELF_REGISTERED',NULL,'DRAFT','Self-registered via verified email OTP (Application ID: REG-00001, IP: ::1)','{\"fax\": null, \"comm_at\": null, \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": null, \"bank_name\": null, \"comm_post\": null, \"documents\": [], \"comm_state\": null, \"gst_number\": null, \"landline_1\": null, \"landline_2\": null, \"visit_date\": null, \"weekly_off\": null, \"works_post\": null, \"bank_branch\": null, \"comm_taluka\": null, \"vendor_code\": null, \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": null, \"comm_address\": null, \"comm_country\": null, \"comm_pincode\": null, \"works_taluka\": null, \"admin_remarks\": null, \"approval_date\": null, \"approval_type\": \"STANDARD\", \"comm_district\": null, \"encrypted_dob\": null, \"encrypted_pan\": null, \"industry_type\": null, \"visit_details\": null, \"works_address\": null, \"works_country\": null, \"works_pincode\": null, \"bank_ifsc_code\": null, \"gst_registered\": null, \"works_district\": null, \"approval_status\": \"DRAFT\", \"bank_swift_code\": null, \"is_manufacturer\": 0, \"office_decision\": null, \"profile_version\": 1, \"scope_of_supply\": null, \"bank_branch_code\": null, \"bank_account_type\": null, \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": null, \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 0, \"contact_middle_name\": null, \"is_service_supplier\": 0, \"office_working_time\": null, \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 0, \"manufacturer_details\": null, \"visiting_officer_name\": null, \"year_of_establishment\": null, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": null, \"gst_not_registered_reason\": null, \"material_supplier_details\": null, \"visiting_officer_signature\": null, \"encrypted_bank_account_number\": null, \"authorized_signatory_designation\": null}',7,'2026-12-18 12:47:06'),(28,5,5,1,'EMAIL_VERIFIED','DRAFT','DRAFT','Primary email verified: mayurgadave21@gmail.com','{\"fax\": null, \"comm_at\": null, \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": null, \"bank_name\": null, \"comm_post\": null, \"documents\": [], \"comm_state\": null, \"gst_number\": null, \"landline_1\": null, \"landline_2\": null, \"visit_date\": null, \"weekly_off\": null, \"works_post\": null, \"bank_branch\": null, \"comm_taluka\": null, \"vendor_code\": null, \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": null, \"comm_address\": null, \"comm_country\": null, \"comm_pincode\": null, \"works_taluka\": null, \"admin_remarks\": null, \"approval_date\": null, \"approval_type\": \"STANDARD\", \"comm_district\": null, \"encrypted_dob\": null, \"encrypted_pan\": null, \"industry_type\": null, \"visit_details\": null, \"works_address\": null, \"works_country\": null, \"works_pincode\": null, \"bank_ifsc_code\": null, \"gst_registered\": null, \"works_district\": null, \"approval_status\": \"DRAFT\", \"bank_swift_code\": null, \"is_manufacturer\": 0, \"office_decision\": null, \"profile_version\": 1, \"scope_of_supply\": null, \"bank_branch_code\": null, \"bank_account_type\": null, \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": null, \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 0, \"contact_middle_name\": null, \"is_service_supplier\": 0, \"office_working_time\": null, \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 0, \"manufacturer_details\": null, \"visiting_officer_name\": null, \"year_of_establishment\": null, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": null, \"gst_not_registered_reason\": null, \"material_supplier_details\": null, \"visiting_officer_signature\": null, \"encrypted_bank_account_number\": null, \"authorized_signatory_designation\": null}',7,'2026-12-18 12:47:06'),(29,5,5,1,'DRAFT_SAVED','DRAFT','DRAFT','Vendor saved profile draft','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": null, \"comm_post\": \"Islampur\", \"documents\": [], \"comm_state\": \"Maharashtra\", \"gst_number\": null, \"landline_1\": null, \"landline_2\": null, \"visit_date\": null, \"weekly_off\": null, \"works_post\": \"Islampur\", \"bank_branch\": null, \"comm_taluka\": \"Walwa\", \"vendor_code\": null, \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": null, \"approval_date\": null, \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": null, \"encrypted_pan\": null, \"industry_type\": \"PRIVATE\", \"visit_details\": null, \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": null, \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"DRAFT\", \"bank_swift_code\": null, \"is_manufacturer\": 0, \"office_decision\": null, \"profile_version\": 1, \"scope_of_supply\": null, \"bank_branch_code\": null, \"bank_account_type\": \"CURRENT\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": null, \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": null, \"is_service_supplier\": 0, \"office_working_time\": null, \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 0, \"manufacturer_details\": null, \"visiting_officer_name\": null, \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": null, \"gst_not_registered_reason\": null, \"material_supplier_details\": null, \"visiting_officer_signature\": null, \"encrypted_bank_account_number\": null, \"authorized_signatory_designation\": null}',7,'2026-12-18 13:38:31'),(30,5,5,1,'DRAFT_SAVED','DRAFT','DRAFT','Vendor saved profile draft','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": null, \"comm_post\": \"Islampur\", \"documents\": [], \"comm_state\": \"Maharashtra\", \"gst_number\": null, \"landline_1\": null, \"landline_2\": null, \"visit_date\": null, \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": null, \"comm_taluka\": \"Walwa\", \"vendor_code\": null, \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": null, \"approval_date\": null, \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"a085445a87339af024d749f5:2bbec0f3fd40ebf4c099aa4e1d5a929c:c9a8bfee792e5d317c49\", \"encrypted_pan\": null, \"industry_type\": \"PRIVATE\", \"visit_details\": null, \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": null, \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"DRAFT\", \"bank_swift_code\": null, \"is_manufacturer\": 0, \"office_decision\": null, \"profile_version\": 1, \"scope_of_supply\": null, \"bank_branch_code\": null, \"bank_account_type\": \"CURRENT\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": null, \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 0, \"manufacturer_details\": null, \"visiting_officer_name\": null, \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": null, \"gst_not_registered_reason\": null, \"material_supplier_details\": null, \"visiting_officer_signature\": null, \"encrypted_bank_account_number\": null, \"authorized_signatory_designation\": null}',7,'2026-12-18 13:39:19'),(31,5,5,1,'DRAFT_SAVED','DRAFT','DRAFT','Vendor saved profile draft','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": null, \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": null, \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": null, \"approval_date\": null, \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"dc270b42a421584c6b66c0ba:1f146c5e4471036ae55ea740a1e9ad03:7c86a405310f1fb4c13d\", \"encrypted_pan\": \"0d76e28f2d50e75787cd26c8:c68841b1d754ed8e9b1a9b2c1c4f109a:bf15a37de87849254596\", \"industry_type\": \"PRIVATE\", \"visit_details\": null, \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"DRAFT\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": null, \"profile_version\": 1, \"scope_of_supply\": null, \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": null, \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 0, \"manufacturer_details\": null, \"visiting_officer_name\": null, \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": null, \"gst_not_registered_reason\": null, \"material_supplier_details\": null, \"visiting_officer_signature\": null, \"encrypted_bank_account_number\": \"112d82f48ce910442a1890a9:2ff8baffe7571021beaaf26aa7339e49:1b0cbbec7b0d55126d\", \"authorized_signatory_designation\": null}',7,'2026-12-18 13:39:51'),(32,5,5,1,'DOCUMENT_UPLOADED','DRAFT','DRAFT','PAN_CARD: Attendance_Detailed_All_Employees_April_2025.pdf','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": null, \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": null, \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": null, \"approval_date\": null, \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"dc270b42a421584c6b66c0ba:1f146c5e4471036ae55ea740a1e9ad03:7c86a405310f1fb4c13d\", \"encrypted_pan\": \"0d76e28f2d50e75787cd26c8:c68841b1d754ed8e9b1a9b2c1c4f109a:bf15a37de87849254596\", \"industry_type\": \"PRIVATE\", \"visit_details\": null, \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"DRAFT\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": null, \"profile_version\": 1, \"scope_of_supply\": null, \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": null, \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 0, \"manufacturer_details\": null, \"visiting_officer_name\": null, \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": null, \"gst_not_registered_reason\": null, \"material_supplier_details\": null, \"visiting_officer_signature\": null, \"encrypted_bank_account_number\": \"112d82f48ce910442a1890a9:2ff8baffe7571021beaaf26aa7339e49:1b0cbbec7b0d55126d\", \"authorized_signatory_designation\": null}',7,'2026-12-18 13:40:05'),(33,5,5,1,'DOCUMENT_UPLOADED','DRAFT','DRAFT','CANCELLED_CHEQUE: HOD-SPECIAL-2024-25-ALL.pdf','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": null, \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": null, \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": null, \"approval_date\": null, \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"dc270b42a421584c6b66c0ba:1f146c5e4471036ae55ea740a1e9ad03:7c86a405310f1fb4c13d\", \"encrypted_pan\": \"0d76e28f2d50e75787cd26c8:c68841b1d754ed8e9b1a9b2c1c4f109a:bf15a37de87849254596\", \"industry_type\": \"PRIVATE\", \"visit_details\": null, \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"DRAFT\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": null, \"profile_version\": 1, \"scope_of_supply\": null, \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": null, \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 0, \"manufacturer_details\": null, \"visiting_officer_name\": null, \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": null, \"gst_not_registered_reason\": null, \"material_supplier_details\": null, \"visiting_officer_signature\": null, \"encrypted_bank_account_number\": \"112d82f48ce910442a1890a9:2ff8baffe7571021beaaf26aa7339e49:1b0cbbec7b0d55126d\", \"authorized_signatory_designation\": null}',7,'2026-12-18 13:40:18'),(34,5,5,1,'DOCUMENT_UPLOADED','DRAFT','DRAFT','INCORPORATION_CERTIFICATE: 1000777779.jpg','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": null, \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": null, \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": null, \"approval_date\": null, \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"dc270b42a421584c6b66c0ba:1f146c5e4471036ae55ea740a1e9ad03:7c86a405310f1fb4c13d\", \"encrypted_pan\": \"0d76e28f2d50e75787cd26c8:c68841b1d754ed8e9b1a9b2c1c4f109a:bf15a37de87849254596\", \"industry_type\": \"PRIVATE\", \"visit_details\": null, \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"DRAFT\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": null, \"profile_version\": 1, \"scope_of_supply\": null, \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": null, \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 0, \"manufacturer_details\": null, \"visiting_officer_name\": null, \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": null, \"gst_not_registered_reason\": null, \"material_supplier_details\": null, \"visiting_officer_signature\": null, \"encrypted_bank_account_number\": \"112d82f48ce910442a1890a9:2ff8baffe7571021beaaf26aa7339e49:1b0cbbec7b0d55126d\", \"authorized_signatory_designation\": null}',7,'2026-12-18 13:40:22'),(35,5,5,1,'DOCUMENT_UPLOADED','DRAFT','DRAFT','GST_CERTIFICATE: Attendance_Detailed_All_Employees_Complete_History.pdf','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": null, \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": null, \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": null, \"approval_date\": null, \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"dc270b42a421584c6b66c0ba:1f146c5e4471036ae55ea740a1e9ad03:7c86a405310f1fb4c13d\", \"encrypted_pan\": \"0d76e28f2d50e75787cd26c8:c68841b1d754ed8e9b1a9b2c1c4f109a:bf15a37de87849254596\", \"industry_type\": \"PRIVATE\", \"visit_details\": null, \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"DRAFT\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": null, \"profile_version\": 1, \"scope_of_supply\": null, \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": null, \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 0, \"manufacturer_details\": null, \"visiting_officer_name\": null, \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": null, \"gst_not_registered_reason\": null, \"material_supplier_details\": null, \"visiting_officer_signature\": null, \"encrypted_bank_account_number\": \"112d82f48ce910442a1890a9:2ff8baffe7571021beaaf26aa7339e49:1b0cbbec7b0d55126d\", \"authorized_signatory_designation\": null}',7,'2026-12-18 13:40:28'),(36,5,5,1,'DRAFT_SAVED','DRAFT','DRAFT','Vendor saved profile draft','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": null, \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": null, \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": null, \"approval_date\": null, \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"57dc9efeb4be994d821b4a45:f37d8a9f39f12147987928af36f8f832:c5dd93ad76c30cd890a4\", \"encrypted_pan\": \"5adc58a410e85841b17f50bd:cff9fffbf1deed8d71e62df44335d925:926fd23f8a01589b72ab\", \"industry_type\": \"PRIVATE\", \"visit_details\": null, \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"DRAFT\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": null, \"profile_version\": 1, \"scope_of_supply\": null, \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": null, \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": null, \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": null, \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": null, \"encrypted_bank_account_number\": \"d69bc5b8cdbdf9e49511b2f6:b52fc8b2a46e08e09f6cbc72e0a11427:a6496f5ec9e0b97efd\", \"authorized_signatory_designation\": null}',7,'2026-12-18 13:40:29'),(37,5,5,1,'DOCUMENT_UPLOADED','DRAFT','DRAFT','AUTHORIZED_DEALER_CERTIFICATE: Attendance_Detailed_All_Employees_Complete_History.pdf','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": null, \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": null, \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": null, \"approval_date\": null, \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"57dc9efeb4be994d821b4a45:f37d8a9f39f12147987928af36f8f832:c5dd93ad76c30cd890a4\", \"encrypted_pan\": \"5adc58a410e85841b17f50bd:cff9fffbf1deed8d71e62df44335d925:926fd23f8a01589b72ab\", \"industry_type\": \"PRIVATE\", \"visit_details\": null, \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"DRAFT\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": null, \"profile_version\": 1, \"scope_of_supply\": null, \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": null, \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": null, \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": null, \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": null, \"encrypted_bank_account_number\": \"d69bc5b8cdbdf9e49511b2f6:b52fc8b2a46e08e09f6cbc72e0a11427:a6496f5ec9e0b97efd\", \"authorized_signatory_designation\": null}',7,'2026-12-18 13:40:44'),(38,5,5,1,'DRAFT_SAVED','DRAFT','DRAFT','Vendor saved profile draft','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": null, \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": null, \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": null, \"approval_date\": null, \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"9be035c2cdbb7e03e422e7d3:b58ffa869ff17095f8e5382f8e839951:fe6c6b51b724d3efc702\", \"encrypted_pan\": \"d9417acb7cf34ade7090d3ea:3f0b5b5edef97d33791af84f715f0304:b47d3b747bf49d89a859\", \"industry_type\": \"PRIVATE\", \"visit_details\": null, \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"DRAFT\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": null, \"profile_version\": 1, \"scope_of_supply\": null, \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": null, \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": null, \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": null, \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": null, \"encrypted_bank_account_number\": \"ceeee01d0552e63524c4d61d:7cf92946b0d7fcb2db9c3977cbb5f4d1:b7189246893fcbc4b6\", \"authorized_signatory_designation\": null}',7,'2026-12-18 13:40:48'),(39,5,5,1,'DRAFT_SAVED','DRAFT','DRAFT','Vendor saved profile draft','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": null, \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": null, \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": null, \"approval_date\": null, \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"e6f65fe50bd4b86e111ebf49:8b89596bc0c5b5217d2b82cf6959cfe7:8c7ef56fffe706a63700\", \"encrypted_pan\": \"1722575e4b21bb152070202c:715eca1d3e16f94dd459dd0e4525cddc:bf13bc061665cc88bade\", \"industry_type\": \"PRIVATE\", \"visit_details\": null, \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"DRAFT\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": null, \"profile_version\": 1, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": null, \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": null, \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": null, \"encrypted_bank_account_number\": \"5db80276eee900e4446937ef:2332dd894436529e5960c1809887f21c:0c231c759cfbdd82a3\", \"authorized_signatory_designation\": null}',7,'2026-12-18 13:41:12'),(40,5,5,1,'SUBMITTED','DRAFT','PENDING_APPROVAL','Vendor submitted profile for approval','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": null, \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": null, \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": null, \"approval_date\": null, \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"65d200c5db46bf976e9af482:e992c03a467649a1db5a401e07e43978:025f1e99f67429ad0582\", \"encrypted_pan\": \"7ab0a8600bd81150fd791bb9:9a0881c6ab450cef8c3b49fa849a22ec:c80954acb4ac99d89d05\", \"industry_type\": \"PRIVATE\", \"visit_details\": null, \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"PENDING_APPROVAL\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": null, \"profile_version\": 1, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 1, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": null, \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": null, \"encrypted_bank_account_number\": \"31033b17e1b1ee1f9c6694de:8e077cfcd3fac3986b8144f946c999f5:5f0bdd091d4d73b124\", \"authorized_signatory_designation\": \"owner\"}',7,'2026-12-18 13:41:22'),(41,5,5,1,'CODE_ASSIGNED','PENDING_APPROVAL','APPROVED','Permanent Vendor Code VND-00001 assigned (Application ID: REG-00001)','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": \"2026-12-23\", \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": \"VND-00001\", \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": \"hgukgjg\", \"approval_date\": \"2026-12-18\", \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"65d200c5db46bf976e9af482:e992c03a467649a1db5a401e07e43978:025f1e99f67429ad0582\", \"encrypted_pan\": \"7ab0a8600bd81150fd791bb9:9a0881c6ab450cef8c3b49fa849a22ec:c80954acb4ac99d89d05\", \"industry_type\": \"PRIVATE\", \"visit_details\": \"gdhc hgfhgf\", \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"APPROVED\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": \"APPROVED\", \"profile_version\": 1, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 1, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": \"kvhg jffyjfjfv\", \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": \"c ghvjcvjhfv\", \"encrypted_bank_account_number\": \"31033b17e1b1ee1f9c6694de:8e077cfcd3fac3986b8144f946c999f5:5f0bdd091d4d73b124\", \"authorized_signatory_designation\": \"owner\"}',1,'2026-12-18 13:51:54'),(42,5,5,1,'APPROVED','PENDING_APPROVAL','APPROVED','hgukgjg','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": \"2026-12-23\", \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": \"VND-00001\", \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": \"hgukgjg\", \"approval_date\": \"2026-12-18\", \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"65d200c5db46bf976e9af482:e992c03a467649a1db5a401e07e43978:025f1e99f67429ad0582\", \"encrypted_pan\": \"7ab0a8600bd81150fd791bb9:9a0881c6ab450cef8c3b49fa849a22ec:c80954acb4ac99d89d05\", \"industry_type\": \"PRIVATE\", \"visit_details\": \"gdhc hgfhgf\", \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"APPROVED\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": \"APPROVED\", \"profile_version\": 1, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 1, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": \"kvhg jffyjfjfv\", \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": \"c ghvjcvjhfv\", \"encrypted_bank_account_number\": \"31033b17e1b1ee1f9c6694de:8e077cfcd3fac3986b8144f946c999f5:5f0bdd091d4d73b124\", \"authorized_signatory_designation\": \"owner\"}',1,'2026-12-18 13:51:54'),(43,5,5,2,'REOPENED_FOR_UPDATE','APPROVED','REOPENED','ghfhgfhfyjyfyjgkjgkjgkjg','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": \"2026-12-23\", \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": \"VND-00001\", \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": \"hgukgjg\", \"approval_date\": \"2026-12-18\", \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"65d200c5db46bf976e9af482:e992c03a467649a1db5a401e07e43978:025f1e99f67429ad0582\", \"encrypted_pan\": \"7ab0a8600bd81150fd791bb9:9a0881c6ab450cef8c3b49fa849a22ec:c80954acb4ac99d89d05\", \"industry_type\": \"PRIVATE\", \"visit_details\": \"gdhc hgfhgf\", \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"REOPENED\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": \"APPROVED\", \"profile_version\": 2, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": \"kvhg jffyjfjfv\", \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": \"c ghvjcvjhfv\", \"encrypted_bank_account_number\": \"31033b17e1b1ee1f9c6694de:8e077cfcd3fac3986b8144f946c999f5:5f0bdd091d4d73b124\", \"authorized_signatory_designation\": \"owner\"}',1,'2026-12-18 13:52:32'),(44,5,5,2,'DRAFT_SAVED','REOPENED','REOPENED','Vendor saved profile draft','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": \"2026-12-23\", \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": \"VND-00001\", \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": \"hgukgjg\", \"approval_date\": \"2026-12-18\", \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"ac375ebb80793f9888b0f463:41f1ad5a620fedb69873672359a8a388:215e64787c4570623d57\", \"encrypted_pan\": \"2c731a0a28b35062c018cdd6:23d952e4acd0e3af4880c5125ae30fa7:d43091d573790fbefc6a\", \"industry_type\": \"PRIVATE\", \"visit_details\": \"gdhc hgfhgf\", \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"REOPENED\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": \"APPROVED\", \"profile_version\": 2, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": \"kvhg jffyjfjfv\", \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": \"c ghvjcvjhfv\", \"encrypted_bank_account_number\": \"d5293cfd773cbea4abe8e062:4e51e67ee752993ddcf03611864977c1:609bfe3eacfe7d237d\", \"authorized_signatory_designation\": \"owner\"}',7,'2026-12-18 13:53:09'),(45,5,5,2,'RESUBMITTED','REOPENED','PENDING_APPROVAL','Vendor resubmitted profile for approval','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": \"2026-12-23\", \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": \"VND-00001\", \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": \"hgukgjg\", \"approval_date\": \"2026-12-18\", \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"aa1890e82f0ce7ef0548654d:f2088584d9a4f60506dccac78d7512d5:945580dafbfd6ab05063\", \"encrypted_pan\": \"7cae4a9b7121e7ba41461770:2497b43279d7f3716ad7d8249d355a9d:8484aade6419a32e2baa\", \"industry_type\": \"PRIVATE\", \"visit_details\": \"gdhc hgfhgf\", \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"PENDING_APPROVAL\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": \"APPROVED\", \"profile_version\": 2, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 1, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": \"kvhg jffyjfjfv\", \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": \"c ghvjcvjhfv\", \"encrypted_bank_account_number\": \"52d17b7a9974b7fb049c0ee7:5fc2b0ac9ea78de9d7791efd7f176afa:21b236a303997ff6c9\", \"authorized_signatory_designation\": \"owner\"}',7,'2026-12-18 13:53:24'),(46,5,5,2,'APPROVED','PENDING_APPROVAL','APPROVED','hgukgjg','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": \"2026-12-23\", \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": \"VND-00001\", \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": \"hgukgjg\", \"approval_date\": \"2026-12-18\", \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"aa1890e82f0ce7ef0548654d:f2088584d9a4f60506dccac78d7512d5:945580dafbfd6ab05063\", \"encrypted_pan\": \"7cae4a9b7121e7ba41461770:2497b43279d7f3716ad7d8249d355a9d:8484aade6419a32e2baa\", \"industry_type\": \"PRIVATE\", \"visit_details\": \"gdhc hgfhgf\", \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"APPROVED\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": \"APPROVED\", \"profile_version\": 2, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 1, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": \"kvhg jffyjfjfv\", \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": \"c ghvjcvjhfv\", \"encrypted_bank_account_number\": \"52d17b7a9974b7fb049c0ee7:5fc2b0ac9ea78de9d7791efd7f176afa:21b236a303997ff6c9\", \"authorized_signatory_designation\": \"owner\"}',1,'2026-12-18 13:57:03'),(65,5,5,2,'REOPEN_REQUESTED','APPROVED','APPROVED','i want to update my mobile number','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": \"2026-12-23\", \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": \"VND-00001\", \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": \"hgukgjg\", \"approval_date\": \"2026-12-18\", \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"aa1890e82f0ce7ef0548654d:f2088584d9a4f60506dccac78d7512d5:945580dafbfd6ab05063\", \"encrypted_pan\": \"7cae4a9b7121e7ba41461770:2497b43279d7f3716ad7d8249d355a9d:8484aade6419a32e2baa\", \"industry_type\": \"PRIVATE\", \"visit_details\": \"gdhc hgfhgf\", \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"APPROVED\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": \"APPROVED\", \"profile_version\": 2, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 1, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": \"kvhg jffyjfjfv\", \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": \"c ghvjcvjhfv\", \"encrypted_bank_account_number\": \"52d17b7a9974b7fb049c0ee7:5fc2b0ac9ea78de9d7791efd7f176afa:21b236a303997ff6c9\", \"authorized_signatory_designation\": \"owner\"}',7,'2026-12-18 15:37:17'),(66,5,5,3,'REOPENED_FOR_UPDATE','APPROVED','REOPENED','zxczxc','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": \"2026-12-23\", \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": \"VND-00001\", \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415312\", \"works_taluka\": \"Walwa\", \"admin_remarks\": \"hgukgjg\", \"approval_date\": \"2026-12-18\", \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"aa1890e82f0ce7ef0548654d:f2088584d9a4f60506dccac78d7512d5:945580dafbfd6ab05063\", \"encrypted_pan\": \"7cae4a9b7121e7ba41461770:2497b43279d7f3716ad7d8249d355a9d:8484aade6419a32e2baa\", \"industry_type\": \"PRIVATE\", \"visit_details\": \"gdhc hgfhgf\", \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415312\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"REOPENED\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": \"APPROVED\", \"profile_version\": 3, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": \"kvhg jffyjfjfv\", \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": \"c ghvjcvjhfv\", \"encrypted_bank_account_number\": \"52d17b7a9974b7fb049c0ee7:5fc2b0ac9ea78de9d7791efd7f176afa:21b236a303997ff6c9\", \"authorized_signatory_designation\": \"owner\"}',1,'2026-12-18 15:38:06'),(67,5,5,3,'DRAFT_SAVED','REOPENED','REOPENED','Vendor saved profile draft','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": \"2026-12-23\", \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": \"VND-00001\", \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415313\", \"works_taluka\": \"Walwa\", \"admin_remarks\": \"hgukgjg\", \"approval_date\": \"2026-12-18\", \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"81455e4b0cdfa2152d88e427:68b03c8c951300b512d95a14db44a00f:c4f769eac7e1294cd8ca\", \"encrypted_pan\": \"557b28e779e51d78ab0ce8b1:c99d592aa68fa5b8cbe85c961610b3f2:de33269d1224afbd8939\", \"industry_type\": \"PRIVATE\", \"visit_details\": \"gdhc hgfhgf\", \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415313\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"REOPENED\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": \"APPROVED\", \"profile_version\": 3, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": \"kvhg jffyjfjfv\", \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": \"c ghvjcvjhfv\", \"encrypted_bank_account_number\": \"71a942a1721b28789f3b1da6:ad42f9dc1229f1b52edfca9acc753627:62227622448bc77999\", \"authorized_signatory_designation\": \"owner\"}',7,'2026-12-18 15:38:38'),(68,5,5,3,'RESUBMITTED','REOPENED','PENDING_APPROVAL','Vendor resubmitted profile for approval','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": \"2026-12-23\", \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": \"VND-00001\", \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415313\", \"works_taluka\": \"Walwa\", \"admin_remarks\": \"hgukgjg\", \"approval_date\": \"2026-12-18\", \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"1b0d4f2c786e622d995665de:6401d8277e1920772d12f36ed20c6a34:cb615dab274309d2fad7\", \"encrypted_pan\": \"0c2682df0dc2aaae211099e7:5577b6ac95a432c0dffbf1ee8096d58e:eb28efe1630f2314f9d5\", \"industry_type\": \"PRIVATE\", \"visit_details\": \"gdhc hgfhgf\", \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415313\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"PENDING_APPROVAL\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": \"APPROVED\", \"profile_version\": 3, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 1, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": \"kvhg jffyjfjfv\", \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": \"c ghvjcvjhfv\", \"encrypted_bank_account_number\": \"c4affc8cc71327bf3e2140f9:265a272387fb6bf486c9bfa8e8ac0ed1:b95f83234231d41824\", \"authorized_signatory_designation\": \"owner\"}',7,'2026-12-18 15:38:46'),(69,5,5,3,'APPROVED','PENDING_APPROVAL','APPROVED','hgukgjg','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": \"2026-12-23\", \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": \"VND-00001\", \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415313\", \"works_taluka\": \"Walwa\", \"admin_remarks\": \"hgukgjg\", \"approval_date\": \"2026-12-18\", \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"1b0d4f2c786e622d995665de:6401d8277e1920772d12f36ed20c6a34:cb615dab274309d2fad7\", \"encrypted_pan\": \"0c2682df0dc2aaae211099e7:5577b6ac95a432c0dffbf1ee8096d58e:eb28efe1630f2314f9d5\", \"industry_type\": \"PRIVATE\", \"visit_details\": \"gdhc hgfhgf\", \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415313\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"APPROVED\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": \"APPROVED\", \"profile_version\": 3, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 1, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": \"kvhg jffyjfjfv\", \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": \"c ghvjcvjhfv\", \"encrypted_bank_account_number\": \"c4affc8cc71327bf3e2140f9:265a272387fb6bf486c9bfa8e8ac0ed1:b95f83234231d41824\", \"authorized_signatory_designation\": \"owner\"}',1,'2026-12-18 15:39:34'),(70,5,5,3,'REOPEN_REQUESTED','APPROVED','APPROVED','fdffdgxcv','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": \"2026-12-23\", \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": \"VND-00001\", \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415313\", \"works_taluka\": \"Walwa\", \"admin_remarks\": \"hgukgjg\", \"approval_date\": \"2026-12-18\", \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"1b0d4f2c786e622d995665de:6401d8277e1920772d12f36ed20c6a34:cb615dab274309d2fad7\", \"encrypted_pan\": \"0c2682df0dc2aaae211099e7:5577b6ac95a432c0dffbf1ee8096d58e:eb28efe1630f2314f9d5\", \"industry_type\": \"PRIVATE\", \"visit_details\": \"gdhc hgfhgf\", \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415313\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"APPROVED\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": \"APPROVED\", \"profile_version\": 3, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 1, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": \"kvhg jffyjfjfv\", \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": \"c ghvjcvjhfv\", \"encrypted_bank_account_number\": \"c4affc8cc71327bf3e2140f9:265a272387fb6bf486c9bfa8e8ac0ed1:b95f83234231d41824\", \"authorized_signatory_designation\": \"owner\"}',7,'2026-12-18 15:43:41'),(91,5,5,4,'REOPENED_FOR_UPDATE','APPROVED','REOPENED','fdffdgxcv','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": \"2026-12-23\", \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": \"VND-00001\", \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415313\", \"works_taluka\": \"Walwa\", \"admin_remarks\": \"hgukgjg\", \"approval_date\": \"2026-12-18\", \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"1b0d4f2c786e622d995665de:6401d8277e1920772d12f36ed20c6a34:cb615dab274309d2fad7\", \"encrypted_pan\": \"0c2682df0dc2aaae211099e7:5577b6ac95a432c0dffbf1ee8096d58e:eb28efe1630f2314f9d5\", \"industry_type\": \"PRIVATE\", \"visit_details\": \"gdhc hgfhgf\", \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415313\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"REOPENED\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": \"APPROVED\", \"profile_version\": 4, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 0, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": \"kvhg jffyjfjfv\", \"year_of_establishment\": 2016, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": \"c ghvjcvjhfv\", \"encrypted_bank_account_number\": \"c4affc8cc71327bf3e2140f9:265a272387fb6bf486c9bfa8e8ac0ed1:b95f83234231d41824\", \"authorized_signatory_designation\": \"owner\"}',1,'2026-12-18 15:46:37'),(92,5,5,4,'RESUBMITTED','REOPENED','PENDING_APPROVAL','Vendor resubmitted profile for approval','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": \"2026-12-23\", \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": \"VND-00001\", \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415313\", \"works_taluka\": \"Walwa\", \"admin_remarks\": \"hgukgjg\", \"approval_date\": \"2026-12-18\", \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"288559eb66232c49587449de:374e9b884437d12f371dd515c349691c:8487b90a51425a433b7c\", \"encrypted_pan\": \"5d58006c08dc5b579a0fa611:12c214cd6fc25d5676027c2615f3385a:b73b832408e484b47f49\", \"industry_type\": \"CO_OPERATIVE\", \"visit_details\": \"gdhc hgfhgf\", \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415313\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"PENDING_APPROVAL\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": \"APPROVED\", \"profile_version\": 4, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 1, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": \"kvhg jffyjfjfv\", \"year_of_establishment\": 2020, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": \"c ghvjcvjhfv\", \"encrypted_bank_account_number\": \"a48e43010e74c8240d205e49:1cd48bf27a868717f7e1d1535a321164:4f37c1ff6952805573\", \"authorized_signatory_designation\": \"owner\"}',7,'2026-12-18 15:47:17'),(93,5,5,4,'APPROVED','PENDING_APPROVAL','APPROVED','dcx','{\"fax\": null, \"comm_at\": \"Islampur\", \"email_1\": \"mayurgadave21@gmail.com\", \"email_2\": null, \"website\": null, \"mobile_1\": \"7720872353\", \"mobile_2\": null, \"works_at\": \"Islampur\", \"bank_name\": \"Bank Of India\", \"comm_post\": \"Islampur\", \"documents\": [{\"document_id\": 9, \"document_type\": \"PAN_CARD\", \"original_file_name\": \"Attendance_Detailed_All_Employees_April_2025.pdf\"}, {\"document_id\": 12, \"document_type\": \"GST_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 10, \"document_type\": \"CANCELLED_CHEQUE\", \"original_file_name\": \"HOD-SPECIAL-2024-25-ALL.pdf\"}, {\"document_id\": 13, \"document_type\": \"AUTHORIZED_DEALER_CERTIFICATE\", \"original_file_name\": \"Attendance_Detailed_All_Employees_Complete_History.pdf\"}, {\"document_id\": 11, \"document_type\": \"INCORPORATION_CERTIFICATE\", \"original_file_name\": \"1000777779.jpg\"}], \"comm_state\": \"Maharashtra\", \"gst_number\": \"27ABCDE1234F1Z5\", \"landline_1\": null, \"landline_2\": null, \"visit_date\": \"2026-12-23\", \"weekly_off\": \"Sunday\", \"works_post\": \"Islampur\", \"bank_branch\": \"Islampur\", \"comm_taluka\": \"Walwa\", \"vendor_code\": \"VND-00001\", \"vendor_name\": \"Rockerz pvt ltd\", \"works_state\": \"Maharashtra\", \"comm_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"comm_country\": \"India\", \"comm_pincode\": \"415313\", \"works_taluka\": \"Walwa\", \"admin_remarks\": \"dcx\", \"approval_date\": \"2026-12-18\", \"approval_type\": \"STANDARD\", \"comm_district\": \"Sangli\", \"encrypted_dob\": \"288559eb66232c49587449de:374e9b884437d12f371dd515c349691c:8487b90a51425a433b7c\", \"encrypted_pan\": \"5d58006c08dc5b579a0fa611:12c214cd6fc25d5676027c2615f3385a:b73b832408e484b47f49\", \"industry_type\": \"CO_OPERATIVE\", \"visit_details\": \"gdhc hgfhgf\", \"works_address\": \"House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\\nISLAMPUR\", \"works_country\": \"India\", \"works_pincode\": \"415313\", \"bank_ifsc_code\": \"123456\", \"gst_registered\": 1, \"works_district\": \"Sangli\", \"approval_status\": \"APPROVED\", \"bank_swift_code\": \"1234\", \"is_manufacturer\": 0, \"office_decision\": \"APPROVED\", \"profile_version\": 4, \"scope_of_supply\": \"ryhfgdhcfh\", \"bank_branch_code\": \"1234\", \"bank_account_type\": \"SAVINGS\", \"contact_last_name\": \"Gadave\", \"registration_code\": \"REG-00001\", \"scope_of_services\": \"jfdfhfdhdthdt\", \"contact_first_name\": \"Mayur\", \"works_same_as_comm\": 1, \"contact_middle_name\": \"Manoj\", \"is_service_supplier\": 0, \"office_working_time\": \"9:00 - 5:00\", \"registration_source\": \"SELF_REGISTERED\", \"declaration_accepted\": 1, \"is_authorized_dealer\": 0, \"is_material_supplier\": 1, \"manufacturer_details\": null, \"visiting_officer_name\": \"kvhg jffyjfjfv\", \"year_of_establishment\": 2020, \"service_supplier_details\": null, \"authorized_dealer_details\": null, \"authorized_signatory_name\": \"sham\", \"gst_not_registered_reason\": null, \"material_supplier_details\": \"Iron mateerial\", \"visiting_officer_signature\": \"c ghvjcvjhfv\", \"encrypted_bank_account_number\": \"a48e43010e74c8240d205e49:1cd48bf27a868717f7e1d1535a321164:4f37c1ff6952805573\", \"authorized_signatory_designation\": \"owner\"}',1,'2026-12-18 15:48:19');
/*!40000 ALTER TABLE `vendor_profile_history` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `vendor_profiles`
--

DROP TABLE IF EXISTS `vendor_profiles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `vendor_profiles` (
  `profile_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `supplier_id` bigint unsigned NOT NULL,
  `registration_code` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `vendor_code` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `approval_status` enum('DRAFT','PENDING_APPROVAL','APPROVED','REJECTED','REOPENED') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DRAFT',
  `approval_type` enum('STANDARD','LEGACY') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'STANDARD',
  `registration_source` enum('ADMIN_INVITED','SELF_REGISTERED','LEGACY') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ADMIN_INVITED',
  `profile_version` int unsigned NOT NULL DEFAULT '1',
  `vendor_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `industry_type` enum('PRIVATE','CO_OPERATIVE','PUBLIC_LTD') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `year_of_establishment` smallint unsigned DEFAULT NULL,
  `comm_address` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `comm_at` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `comm_post` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `comm_taluka` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `comm_district` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `comm_state` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `comm_country` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `comm_pincode` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `works_same_as_comm` tinyint(1) NOT NULL DEFAULT '0',
  `works_address` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `works_at` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `works_post` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `works_taluka` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `works_district` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `works_state` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `works_country` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `works_pincode` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `contact_first_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `contact_middle_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `contact_last_name` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `encrypted_dob` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `landline_1` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `landline_2` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fax` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mobile_1` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `normalized_mobile_1` varchar(20) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mobile_2` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `website` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email_1` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `normalized_email_1` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email_2` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `gst_registered` tinyint(1) DEFAULT NULL,
  `gst_number` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `gst_not_registered_reason` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `encrypted_pan` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `pan_hash` char(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `weekly_off` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `office_working_time` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `bank_name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `bank_branch` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `bank_account_type` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `encrypted_bank_account_number` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `bank_ifsc_code` varchar(30) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `bank_branch_code` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `bank_swift_code` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `is_material_supplier` tinyint(1) NOT NULL DEFAULT '0',
  `material_supplier_details` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `is_service_supplier` tinyint(1) NOT NULL DEFAULT '0',
  `service_supplier_details` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `is_manufacturer` tinyint(1) NOT NULL DEFAULT '0',
  `manufacturer_details` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `is_authorized_dealer` tinyint(1) NOT NULL DEFAULT '0',
  `authorized_dealer_details` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `scope_of_supply` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `scope_of_services` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `authorized_signatory_name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `authorized_signatory_designation` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `declaration_accepted` tinyint(1) NOT NULL DEFAULT '0',
  `declaration_accepted_at` datetime DEFAULT NULL,
  `visit_details` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `visit_date` date DEFAULT NULL,
  `visiting_officer_name` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `visiting_officer_signature` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `admin_remarks` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `approval_date` date DEFAULT NULL,
  `office_decision` enum('APPROVED','NOT_APPROVED') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `submitted_at` datetime DEFAULT NULL,
  `submitted_by` bigint unsigned DEFAULT NULL,
  `approved_at` datetime DEFAULT NULL,
  `approved_by` bigint unsigned DEFAULT NULL,
  `rejected_at` datetime DEFAULT NULL,
  `rejected_by` bigint unsigned DEFAULT NULL,
  `rejection_reason` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `reopened_at` datetime DEFAULT NULL,
  `reopened_by` bigint unsigned DEFAULT NULL,
  `reopen_reason` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `reopen_request_status` enum('NONE','PENDING','APPROVED','REJECTED') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'NONE',
  `reopen_requested_at` datetime DEFAULT NULL,
  `reopen_requested_by` bigint unsigned DEFAULT NULL,
  `reopen_request_reason` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `reopen_request_reviewed_at` datetime DEFAULT NULL,
  `reopen_request_reviewed_by` bigint unsigned DEFAULT NULL,
  `reopen_request_review_note` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `created_by` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`profile_id`),
  UNIQUE KEY `uq_vp_supplier` (`supplier_id`),
  UNIQUE KEY `uq_vp_vendor_code` (`vendor_code`),
  UNIQUE KEY `uq_vp_registration_code` (`registration_code`),
  UNIQUE KEY `uq_vp_norm_email_1` (`normalized_email_1`),
  UNIQUE KEY `uq_vp_norm_mobile_1` (`normalized_mobile_1`),
  UNIQUE KEY `uq_vp_gst_number` (`gst_number`),
  KEY `idx_vp_status` (`approval_status`),
  KEY `idx_vp_type` (`approval_type`),
  KEY `fk_vp_submitted_by` (`submitted_by`),
  KEY `fk_vp_approved_by` (`approved_by`),
  KEY `fk_vp_rejected_by` (`rejected_by`),
  KEY `fk_vp_reopened_by` (`reopened_by`),
  KEY `fk_vp_created_by` (`created_by`),
  KEY `idx_vp_pan_hash` (`pan_hash`),
  KEY `idx_vp_reg_source` (`registration_source`),
  KEY `idx_vp_reopen_req_status` (`reopen_request_status`),
  KEY `fk_vp_reopen_req_by` (`reopen_requested_by`),
  KEY `fk_vp_reopen_rev_by` (`reopen_request_reviewed_by`),
  CONSTRAINT `fk_vp_approved_by` FOREIGN KEY (`approved_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_vp_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_vp_rejected_by` FOREIGN KEY (`rejected_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_vp_reopen_req_by` FOREIGN KEY (`reopen_requested_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_vp_reopen_rev_by` FOREIGN KEY (`reopen_request_reviewed_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_vp_reopened_by` FOREIGN KEY (`reopened_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_vp_submitted_by` FOREIGN KEY (`submitted_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_vp_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=20 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `vendor_profiles`
--

LOCK TABLES `vendor_profiles` WRITE;
/*!40000 ALTER TABLE `vendor_profiles` DISABLE KEYS */;
INSERT INTO `vendor_profiles` VALUES (5,5,'REG-00001','VND-00001','APPROVED','STANDARD','SELF_REGISTERED',4,'Rockerz pvt ltd','CO_OPERATIVE',2020,'House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\nISLAMPUR','Islampur','Islampur','Walwa','Sangli','Maharashtra','India','415313',1,'House No-1677, Opposite Dr. Nerlekar Hospital, Church Road,\nISLAMPUR','Islampur','Islampur','Walwa','Sangli','Maharashtra','India','415313','Mayur','Manoj','Gadave','288559eb66232c49587449de:374e9b884437d12f371dd515c349691c:8487b90a51425a433b7c',NULL,NULL,NULL,'7720872353','7720872353',NULL,NULL,'mayurgadave21@gmail.com','mayurgadave21@gmail.com',NULL,1,'27ABCDE1234F1Z5',NULL,'5d58006c08dc5b579a0fa611:12c214cd6fc25d5676027c2615f3385a:b73b832408e484b47f49','7e97e48e621644b58db0989ea6ab4f97df41fa8e9176c2bb06b85e6e81a76f42','Sunday','9:00 - 5:00','Bank Of India','Islampur','SAVINGS','a48e43010e74c8240d205e49:1cd48bf27a868717f7e1d1535a321164:4f37c1ff6952805573','123456','1234','1234',1,'Iron mateerial',0,NULL,0,NULL,0,NULL,'ryhfgdhcfh','jfdfhfdhdthdt','sham','owner',1,'2026-12-18 15:47:17','gdhc hgfhgf','2026-12-23','kvhg jffyjfjfv','c ghvjcvjhfv','dcx','2026-12-18','APPROVED','2026-12-18 15:47:17',7,'2026-12-18 15:48:19',1,NULL,NULL,NULL,'2026-12-18 15:46:38',1,'fdffdgxcv','NONE','2026-12-18 15:43:42',7,'fdffdgxcv','2026-12-18 15:46:38',1,'fdffdgxcv',7,'2026-12-18 07:17:06','2026-12-18 10:18:19');
/*!40000 ALTER TABLE `vendor_profiles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `verification_otps`
--

DROP TABLE IF EXISTS `verification_otps`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `verification_otps` (
  `otp_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `purpose` enum('VENDOR_REGISTRATION','PASSWORD_RESET','MOBILE_VERIFICATION') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `channel` enum('EMAIL','SMS') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'EMAIL',
  `recipient` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `target_type` enum('PENDING_VENDOR','USER') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `target_id` bigint unsigned NOT NULL,
  `otp_hash` char(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `attempts` tinyint unsigned NOT NULL DEFAULT '0',
  `max_attempts` tinyint unsigned NOT NULL DEFAULT '5',
  `resend_count` tinyint unsigned NOT NULL DEFAULT '0',
  `last_sent_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` datetime NOT NULL,
  `locked_until` datetime DEFAULT NULL,
  `consumed_at` datetime DEFAULT NULL,
  `ip_address` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`otp_id`),
  KEY `idx_vo_lookup` (`purpose`,`channel`,`recipient`,`consumed_at`,`expires_at`),
  KEY `idx_vo_target` (`target_type`,`target_id`,`purpose`),
  KEY `idx_vo_expires` (`expires_at`)
) ENGINE=InnoDB AUTO_INCREMENT=21 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `verification_otps`
--

LOCK TABLES `verification_otps` WRITE;
/*!40000 ALTER TABLE `verification_otps` DISABLE KEYS */;
INSERT INTO `verification_otps` VALUES (5,'VENDOR_REGISTRATION','EMAIL','mayurgadave21@gmail.com','PENDING_VENDOR',3,'db39b497bf26b0a28ab2986e7012410f8a47e126edb45cf2fcebdad6fa9bbd16',0,5,0,'2026-12-18 12:46:20','2026-12-18 12:56:20',NULL,'2026-12-18 12:47:06','::1','2026-12-18 07:16:20','2026-12-18 07:17:06'),(6,'PASSWORD_RESET','EMAIL','mayurgadave21@gmail.com','USER',7,'af3d7d10ff113638ed5606a5ed5aff9e29b9ea2d766d0d4f972ac302be475549',0,5,0,'2026-12-18 14:37:48','2026-12-18 14:47:49',NULL,NULL,'::1','2026-12-18 09:07:48','2026-12-18 09:07:48');
/*!40000 ALTER TABLE `verification_otps` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `work_decryption_audit_logs`
--

DROP TABLE IF EXISTS `work_decryption_audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `work_decryption_audit_logs` (
  `log_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned NOT NULL,
  `work_response_id` bigint unsigned NOT NULL,
  `action` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DECRYPT',
  `ip_address` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_agent` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `decrypted_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`log_id`),
  KEY `idx_wdal_user` (`user_id`),
  KEY `idx_wdal_response` (`work_response_id`),
  KEY `idx_wdal_date` (`decrypted_at`),
  CONSTRAINT `fk_wdal_response` FOREIGN KEY (`work_response_id`) REFERENCES `work_supplier_responses` (`work_response_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_wdal_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `work_decryption_audit_logs`
--

LOCK TABLES `work_decryption_audit_logs` WRITE;
/*!40000 ALTER TABLE `work_decryption_audit_logs` DISABLE KEYS */;
/*!40000 ALTER TABLE `work_decryption_audit_logs` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `work_enquiries`
--

DROP TABLE IF EXISTS `work_enquiries`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `work_enquiries` (
  `work_enquiry_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `enquiry_number` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `division` varchar(150) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `enquiry_date` date DEFAULT NULL,
  `valid_up_to` date DEFAULT NULL,
  `pdf_file_name` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `pdf_storage_path` varchar(500) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `pdf_uploaded_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `status` enum('DRAFT','PROCESSING','PENDING_REVIEW','READY_TO_SHARE','SHARED','RESPONSE_IN_PROGRESS','RESPONSE_CLOSED','UNDER_REVIEW','COMPLETED','CANCELLED') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PROCESSING',
  `created_by` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`work_enquiry_id`),
  UNIQUE KEY `uq_work_enquiry_number` (`enquiry_number`),
  KEY `idx_work_enquiries_status` (`status`),
  KEY `idx_work_enquiries_created_by` (`created_by`),
  CONSTRAINT `fk_we_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `work_enquiries`
--

LOCK TABLES `work_enquiries` WRITE;
/*!40000 ALTER TABLE `work_enquiries` DISABLE KEYS */;
/*!40000 ALTER TABLE `work_enquiries` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `work_enquiry_items`
--

DROP TABLE IF EXISTS `work_enquiry_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `work_enquiry_items` (
  `work_item_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `work_enquiry_id` bigint unsigned NOT NULL,
  `serial_number` int NOT NULL,
  `work_description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `unit` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `quantity` decimal(18,3) NOT NULL DEFAULT '1.000',
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`work_item_id`),
  UNIQUE KEY `uq_work_item_serial` (`work_enquiry_id`,`serial_number`),
  KEY `idx_work_items_enquiry` (`work_enquiry_id`),
  CONSTRAINT `fk_wei_enquiry` FOREIGN KEY (`work_enquiry_id`) REFERENCES `work_enquiries` (`work_enquiry_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `work_enquiry_items`
--

LOCK TABLES `work_enquiry_items` WRITE;
/*!40000 ALTER TABLE `work_enquiry_items` DISABLE KEYS */;
/*!40000 ALTER TABLE `work_enquiry_items` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `work_enquiry_suppliers`
--

DROP TABLE IF EXISTS `work_enquiry_suppliers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `work_enquiry_suppliers` (
  `work_enquiry_supplier_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `work_enquiry_id` bigint unsigned NOT NULL,
  `supplier_id` bigint unsigned NOT NULL,
  `shared_at` datetime DEFAULT NULL,
  `response_status` enum('PENDING','DRAFT','SUBMITTED','LOCKED') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `submitted_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`work_enquiry_supplier_id`),
  UNIQUE KEY `uq_work_enquiry_supplier` (`work_enquiry_id`,`supplier_id`),
  KEY `idx_wes_enquiry` (`work_enquiry_id`),
  KEY `idx_wes_supplier` (`supplier_id`),
  CONSTRAINT `fk_wes_enquiry` FOREIGN KEY (`work_enquiry_id`) REFERENCES `work_enquiries` (`work_enquiry_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_wes_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `work_enquiry_suppliers`
--

LOCK TABLES `work_enquiry_suppliers` WRITE;
/*!40000 ALTER TABLE `work_enquiry_suppliers` DISABLE KEYS */;
/*!40000 ALTER TABLE `work_enquiry_suppliers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `work_final_rates`
--

DROP TABLE IF EXISTS `work_final_rates`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `work_final_rates` (
  `final_rate_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `meeting_id` bigint unsigned NOT NULL,
  `work_enquiry_id` bigint unsigned NOT NULL,
  `supplier_id` bigint unsigned NOT NULL,
  `final_rate` decimal(18,6) NOT NULL,
  `final_quantity` decimal(18,3) NOT NULL DEFAULT '1.000',
  `final_amount` decimal(65,3) GENERATED ALWAYS AS ((`final_rate` * `final_quantity`)) STORED,
  `difference_amount` decimal(65,3) DEFAULT NULL,
  `discount_level` enum('RATE_WISE','ITEM_AMOUNT_WISE','TOTAL_AMOUNT_WISE') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `item_discount_type` enum('FIXED','PERCENTAGE') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `item_discount_value` decimal(18,3) DEFAULT NULL,
  `created_by` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`final_rate_id`),
  UNIQUE KEY `uq_work_final_rate` (`meeting_id`,`work_enquiry_id`,`supplier_id`),
  KEY `idx_wfr_meeting` (`meeting_id`),
  KEY `idx_wfr_enquiry` (`work_enquiry_id`),
  KEY `idx_wfr_supplier` (`supplier_id`),
  KEY `idx_wfr_created_by` (`created_by`),
  CONSTRAINT `fk_wfr_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_wfr_enquiry` FOREIGN KEY (`work_enquiry_id`) REFERENCES `work_enquiries` (`work_enquiry_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_wfr_meeting` FOREIGN KEY (`meeting_id`) REFERENCES `purchase_meetings` (`meeting_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_wfr_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `work_final_rates`
--

LOCK TABLES `work_final_rates` WRITE;
/*!40000 ALTER TABLE `work_final_rates` DISABLE KEYS */;
/*!40000 ALTER TABLE `work_final_rates` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `work_supplier_discounts`
--

DROP TABLE IF EXISTS `work_supplier_discounts`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `work_supplier_discounts` (
  `discount_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `meeting_id` bigint unsigned NOT NULL,
  `work_enquiry_id` bigint unsigned NOT NULL,
  `supplier_id` bigint unsigned NOT NULL,
  `discount_level` enum('RATE_WISE','ITEM_AMOUNT_WISE','TOTAL_AMOUNT_WISE') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `discount_type` enum('FIXED','PERCENTAGE') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `discount_value` decimal(18,3) NOT NULL DEFAULT '0.000',
  `gross_total` decimal(18,3) DEFAULT NULL,
  `discount_amount` decimal(18,3) DEFAULT NULL,
  `net_total` decimal(18,3) DEFAULT NULL,
  `created_by` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`discount_id`),
  UNIQUE KEY `uq_work_supplier_discount` (`meeting_id`,`work_enquiry_id`,`supplier_id`),
  KEY `idx_wsd_enquiry` (`work_enquiry_id`),
  KEY `idx_wsd_supplier` (`supplier_id`),
  KEY `idx_wsd_created_by` (`created_by`),
  CONSTRAINT `fk_wsd_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_wsd_enquiry` FOREIGN KEY (`work_enquiry_id`) REFERENCES `work_enquiries` (`work_enquiry_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_wsd_meeting` FOREIGN KEY (`meeting_id`) REFERENCES `purchase_meetings` (`meeting_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_wsd_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_work_discount_level` CHECK ((`discount_level` = _utf8mb4'TOTAL_AMOUNT_WISE')),
  CONSTRAINT `chk_work_discount_math` CHECK (((`gross_total` is null) or ((`discount_amount` is not null) and (`net_total` is not null) and (`net_total` = (`gross_total` - `discount_amount`))))),
  CONSTRAINT `chk_work_discount_percentage` CHECK (((`discount_type` <> _utf8mb4'PERCENTAGE') or (`discount_value` <= 100))),
  CONSTRAINT `chk_work_discount_value` CHECK ((`discount_value` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `work_supplier_discounts`
--

LOCK TABLES `work_supplier_discounts` WRITE;
/*!40000 ALTER TABLE `work_supplier_discounts` DISABLE KEYS */;
/*!40000 ALTER TABLE `work_supplier_discounts` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `work_supplier_responses`
--

DROP TABLE IF EXISTS `work_supplier_responses`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `work_supplier_responses` (
  `work_response_id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `work_enquiry_supplier_id` bigint unsigned NOT NULL,
  `encrypted_total_amount` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `rate_valid_until` date DEFAULT NULL COMMENT 'Supplier quoted rate is valid up to (inclusive). NOT the enquiry response deadline.',
  `remarks` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci,
  `status` enum('DRAFT','SUBMITTED','LOCKED') CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DRAFT',
  `submitted_at` datetime DEFAULT NULL,
  `locked_at` datetime DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`work_response_id`),
  UNIQUE KEY `uq_work_supplier_response` (`work_enquiry_supplier_id`),
  KEY `idx_work_responses_status` (`status`),
  CONSTRAINT `fk_wsr_assignment` FOREIGN KEY (`work_enquiry_supplier_id`) REFERENCES `work_enquiry_suppliers` (`work_enquiry_supplier_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_work_response_complete` CHECK (((`status` = _utf8mb4'DRAFT') or ((`encrypted_total_amount` is not null) and (`rate_valid_until` is not null))))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `work_supplier_responses`
--

LOCK TABLES `work_supplier_responses` WRITE;
/*!40000 ALTER TABLE `work_supplier_responses` DISABLE KEYS */;
/*!40000 ALTER TABLE `work_supplier_responses` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `work_supplier_terms`
--

DROP TABLE IF EXISTS `work_supplier_terms`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `work_supplier_terms` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `meeting_id` bigint unsigned NOT NULL,
  `work_enquiry_id` bigint unsigned NOT NULL,
  `supplier_id` bigint unsigned NOT NULL,
  `terms_conditions` json NOT NULL,
  `created_by` bigint unsigned NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_work_supplier_terms` (`meeting_id`,`work_enquiry_id`,`supplier_id`),
  KEY `idx_wst_meeting` (`meeting_id`),
  KEY `idx_wst_enquiry` (`work_enquiry_id`),
  KEY `idx_wst_supplier` (`supplier_id`),
  KEY `idx_wst_created_by` (`created_by`),
  CONSTRAINT `fk_wst_created_by` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_wst_enquiry` FOREIGN KEY (`work_enquiry_id`) REFERENCES `work_enquiries` (`work_enquiry_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_wst_meeting` FOREIGN KEY (`meeting_id`) REFERENCES `purchase_meetings` (`meeting_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_wst_supplier` FOREIGN KEY (`supplier_id`) REFERENCES `suppliers` (`supplier_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `work_supplier_terms`
--

LOCK TABLES `work_supplier_terms` WRITE;
/*!40000 ALTER TABLE `work_supplier_terms` DISABLE KEYS */;
/*!40000 ALTER TABLE `work_supplier_terms` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping events for database 'purchase_enquiry_db'
--

--
-- Dumping routines for database 'purchase_enquiry_db'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-19 10:36:51
