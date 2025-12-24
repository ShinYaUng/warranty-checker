-- สคริปต์สำหรับตรวจสอบข้อมูลในฐานข้อมูล
USE warranty_checker;

-- ================================
-- 1. สรุปจำนวนข้อมูลแต่ละตาราง
-- ================================
SELECT 'รายการข้อมูลในฐานข้อมูล' AS summary;

SELECT 
  'โมเดล (models)' AS table_name,
  COUNT(*) AS total_records
FROM models

UNION ALL

SELECT 
  'ลูกค้า (customers)' AS table_name,
  COUNT(*) AS total_records
FROM customers

UNION ALL

SELECT 
  'เครื่องพิมพ์ (printers)' AS table_name,
  COUNT(*) AS total_records
FROM printers

UNION ALL

SELECT 
  'ผู้ใช้งาน (users)' AS table_name,
  COUNT(*) AS total_records
FROM users

UNION ALL

SELECT 
  'ประวัติการแก้ไข (audit_logs)' AS table_name,
  COUNT(*) AS total_records
FROM audit_logs;

-- ================================
-- 2. แสดงข้อมูลโมเดลทั้งหมด
-- ================================
SELECT 
  id,
  model_name AS 'ชื่อรุ่น',
  default_warranty_days AS 'รับประกัน (วัน)',
  DATE_FORMAT(created_at, '%d/%m/%Y %H:%i') AS 'วันที่สร้าง'
FROM models
ORDER BY model_name;

-- ================================
-- 3. แสดงข้อมูลลูกค้าทั้งหมด
-- ================================
SELECT 
  id,
  customer_code AS 'รหัสลูกค้า',
  customer_name AS 'ชื่อลูกค้า',
  contact_person AS 'ผู้ติดต่อ',
  phone AS 'เบอร์โทร',
  email AS 'อีเมล',
  DATE_FORMAT(created_at, '%d/%m/%Y %H:%i') AS 'วันที่สร้าง'
FROM customers
ORDER BY customer_code;

-- ================================
-- 4. แสดงเครื่องพิมพ์ทั้งหมดพร้อมข้อมูลโมเดลและลูกค้า
-- ================================
SELECT 
  p.id,
  p.serial_number AS 'Serial Number',
  m.model_name AS 'รุ่น',
  c.customer_code AS 'รหัสลูกค้า',
  c.customer_name AS 'ชื่อลูกค้า',
  DATE_FORMAT(p.sold_at, '%d/%m/%Y') AS 'วันที่ขาย',
  COALESCE(p.warranty_days_override, m.default_warranty_days) AS 'รับประกัน (วัน)',
  p.note AS 'หมายเหตุ',
  DATE_FORMAT(p.updated_at, '%d/%m/%Y %H:%i') AS 'อัพเดทล่าสุด'
FROM printers p
JOIN models m ON m.id = p.model_id
LEFT JOIN customers c ON c.id = p.customer_id
ORDER BY p.updated_at DESC;

-- ================================
-- 5. ตรวจสอบเครื่องที่การรับประกันใกล้หมดอายุ (30 วัน)
-- ================================
SELECT 
  p.serial_number AS 'Serial Number',
  m.model_name AS 'รุ่น',
  c.customer_name AS 'ลูกค้า',
  DATE_FORMAT(p.sold_at, '%d/%m/%Y') AS 'วันที่ขาย',
  COALESCE(p.warranty_days_override, m.default_warranty_days) AS 'รับประกัน (วัน)',
  DATE_FORMAT(
    DATE_ADD(p.sold_at, INTERVAL COALESCE(p.warranty_days_override, m.default_warranty_days) DAY),
    '%d/%m/%Y'
  ) AS 'วันหมดอายุ',
  DATEDIFF(
    DATE_ADD(p.sold_at, INTERVAL COALESCE(p.warranty_days_override, m.default_warranty_days) DAY),
    CURDATE()
  ) AS 'เหลืออีก (วัน)',
  CASE
    WHEN DATEDIFF(
      DATE_ADD(p.sold_at, INTERVAL COALESCE(p.warranty_days_override, m.default_warranty_days) DAY),
      CURDATE()
    ) < 0 THEN 'หมดอายุแล้ว'
    WHEN DATEDIFF(
      DATE_ADD(p.sold_at, INTERVAL COALESCE(p.warranty_days_override, m.default_warranty_days) DAY),
      CURDATE()
    ) <= 30 THEN 'ใกล้หมดอายุ'
    ELSE 'ปกติ'
  END AS 'สถานะ'
FROM printers p
JOIN models m ON m.id = p.model_id
LEFT JOIN customers c ON c.id = p.customer_id
WHERE p.sold_at IS NOT NULL
ORDER BY 
  DATEDIFF(
    DATE_ADD(p.sold_at, INTERVAL COALESCE(p.warranty_days_override, m.default_warranty_days) DAY),
    CURDATE()
  ) ASC;

-- ================================
-- 6. สรุปจำนวนเครื่องของแต่ละลูกค้า
-- ================================
SELECT 
  c.customer_code AS 'รหัสลูกค้า',
  c.customer_name AS 'ชื่อลูกค้า',
  COUNT(p.id) AS 'จำนวนเครื่อง',
  GROUP_CONCAT(DISTINCT m.model_name ORDER BY m.model_name SEPARATOR ', ') AS 'รุ่นที่มี'
FROM customers c
LEFT JOIN printers p ON p.customer_id = c.id
LEFT JOIN models m ON m.id = p.model_id
GROUP BY c.id, c.customer_code, c.customer_name
ORDER BY COUNT(p.id) DESC, c.customer_code;

-- ================================
-- 7. สรุปจำนวนเครื่องแต่ละรุ่น
-- ================================
SELECT 
  m.model_name AS 'รุ่น',
  m.default_warranty_days AS 'รับประกัน (วัน)',
  COUNT(p.id) AS 'จำนวนเครื่อง',
  SUM(CASE WHEN p.sold_at IS NULL THEN 1 ELSE 0 END) AS 'ยังไม่ขาย',
  SUM(CASE WHEN p.sold_at IS NOT NULL THEN 1 ELSE 0 END) AS 'ขายแล้ว'
FROM models m
LEFT JOIN printers p ON p.model_id = m.id
GROUP BY m.id, m.model_name, m.default_warranty_days
ORDER BY COUNT(p.id) DESC, m.model_name;

-- ================================
-- 8. ตรวจสอบความสมบูรณ์ของข้อมูล
-- ================================
SELECT 'การตรวจสอบความสมบูรณ์ของข้อมูล' AS check_name;

-- เครื่องที่ไม่มีข้อมูลลูกค้า
SELECT 
  'เครื่องที่ยังไม่ระบุลูกค้า' AS issue,
  COUNT(*) AS count
FROM printers
WHERE customer_id IS NULL;

-- เครื่องที่ยังไม่มีวันที่ขาย
SELECT 
  'เครื่องที่ยังไม่มีวันที่ขาย' AS issue,
  COUNT(*) AS count
FROM printers
WHERE sold_at IS NULL;

-- เครื่องที่มีการรับประกันพิเศษ
SELECT 
  'เครื่องที่มีการรับประกันพิเศษ' AS issue,
  COUNT(*) AS count
FROM printers
WHERE warranty_days_override IS NOT NULL;
