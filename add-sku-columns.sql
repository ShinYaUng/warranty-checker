-- Migration: เพิ่มคอลัมน์ SKU Bambu และ SKU 3D ในตาราง printers
USE warranty_checker;

-- เพิ่มคอลัมน์ถ้ายังไม่มี
ALTER TABLE printers 
ADD COLUMN IF NOT EXISTS sku_bambu VARCHAR(100) NULL AFTER serial_number,
ADD COLUMN IF NOT EXISTS sku_3d VARCHAR(100) NULL AFTER sku_bambu;
