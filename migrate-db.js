// สคริปต์สำหรับอัพเดตโครงสร้างฐานข้อมูล (Migration)
const mysql = require("mysql2/promise");
require("dotenv").config();

async function migrateDatabase() {
  console.log("🔧 กำลังเชื่อมต่อกับ MySQL...");
  
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: process.env.DB_PORT || 3308,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "rootpass",
    database: process.env.DB_NAME || "warranty_checker"
  });

  try {
    console.log("🔍 กำลังตรวจสอบโครงสร้างตาราง...\n");
    
    // ตรวจสอบว่ามีคอลัมน์ customer_id ในตาราง printers หรือไม่
    const [columns] = await connection.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'printers' AND COLUMN_NAME = 'customer_id'
    `, [process.env.DB_NAME || "warranty_checker"]);
    
    if (columns.length === 0) {
      console.log("➕ กำลังเพิ่มคอลัมน์ customer_id ในตาราง printers...");
      await connection.query(`
        ALTER TABLE printers 
        ADD COLUMN customer_id BIGINT UNSIGNED NULL AFTER model_id,
        ADD KEY idx_customer (customer_id),
        ADD CONSTRAINT fk_printer_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
      `);
      console.log("✅ เพิ่มคอลัมน์ customer_id เรียบร้อย!\n");
    } else {
      console.log("ℹ️ คอลัมน์ customer_id มีอยู่แล้ว\n");
    }
    
    // ตรวจสอบว่ามีคอลัมน์ sku_bambu ในตาราง printers หรือไม่
    const [skuBambuCol] = await connection.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'printers' AND COLUMN_NAME = 'sku_bambu'
    `, [process.env.DB_NAME || "warranty_checker"]);
    
    if (skuBambuCol.length === 0) {
      console.log("➕ กำลังเพิ่มคอลัมน์ sku_bambu ในตาราง printers...");
      await connection.query(`
        ALTER TABLE printers 
        ADD COLUMN sku_bambu VARCHAR(100) NULL AFTER serial_number
      `);
      console.log("✅ เพิ่มคอลัมน์ sku_bambu เรียบร้อย!\n");
    } else {
      console.log("ℹ️ คอลัมน์ sku_bambu มีอยู่แล้ว\n");
    }
    
    // ตรวจสอบว่ามีคอลัมน์ sku_3d ในตาราง printers หรือไม่
    const [sku3dCol] = await connection.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'printers' AND COLUMN_NAME = 'sku_3d'
    `, [process.env.DB_NAME || "warranty_checker"]);
    
    if (sku3dCol.length === 0) {
      console.log("➕ กำลังเพิ่มคอลัมน์ sku_3d ในตาราง printers...");
      await connection.query(`
        ALTER TABLE printers 
        ADD COLUMN sku_3d VARCHAR(100) NULL AFTER sku_bambu
      `);
      console.log("✅ เพิ่มคอลัมน์ sku_3d เรียบร้อย!\n");
    } else {
      console.log("ℹ️ คอลัมน์ sku_3d มีอยู่แล้ว\n");
    }
    
    // ตรวจสอบว่ามีตาราง users หรือไม่
    const [userTable] = await connection.query(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users'
    `, [process.env.DB_NAME || "warranty_checker"]);
    
    if (userTable.length === 0) {
      console.log("➕ กำลังสร้างตาราง users...");
      await connection.query(`
        CREATE TABLE IF NOT EXISTS users (
          id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
          username VARCHAR(100) NOT NULL,
          password VARCHAR(255) NOT NULL,
          full_name VARCHAR(255) NULL,
          role VARCHAR(20) NOT NULL DEFAULT 'admin',
          is_active TINYINT(1) NOT NULL DEFAULT 1,
          last_login DATETIME NULL,
          created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          UNIQUE KEY uk_username (username)
        ) ENGINE=InnoDB
      `);
      console.log("✅ สร้างตาราง users เรียบร้อย!\n");
    } else {
      console.log("ℹ️ ตาราง users มีอยู่แล้ว\n");
    }
    
    // ตรวจสอบว่ามีตาราง audit_logs หรือไม่
    const [auditTable] = await connection.query(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'audit_logs'
    `, [process.env.DB_NAME || "warranty_checker"]);
    
    if (auditTable.length === 0) {
      console.log("➕ กำลังสร้างตาราง audit_logs...");
      await connection.query(`
        CREATE TABLE IF NOT EXISTS audit_logs (
          id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
          table_name VARCHAR(50) NOT NULL,
          record_id BIGINT UNSIGNED NOT NULL,
          action VARCHAR(20) NOT NULL,
          old_data JSON NULL,
          new_data JSON NULL,
          changed_by VARCHAR(100) NULL,
          changed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          KEY idx_table_record (table_name, record_id),
          KEY idx_changed_at (changed_at)
        ) ENGINE=InnoDB
      `);
      console.log("✅ สร้างตาราง audit_logs เรียบร้อย!\n");
    } else {
      console.log("ℹ️ ตาราง audit_logs มีอยู่แล้ว\n");
    }
    
    console.log("📊 สรุปตารางในฐานข้อมูล:");
    const [tables] = await connection.query(`
      SELECT TABLE_NAME, TABLE_ROWS 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_SCHEMA = ?
      ORDER BY TABLE_NAME
    `, [process.env.DB_NAME || "warranty_checker"]);
    
    tables.forEach(t => {
      console.log(`   - ${t.TABLE_NAME}: ${t.TABLE_ROWS} แถว`);
    });
    
    console.log("\n✅ อัพเดตโครงสร้างฐานข้อมูลเสร็จสิ้น!");
    
  } catch (error) {
    console.error("❌ เกิดข้อผิดพลาด:", error.message);
    throw error;
  } finally {
    await connection.end();
  }
}

// รันฟังก์ชัน
migrateDatabase()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ ไม่สามารถอัพเดตฐานข้อมูลได้:", error);
    process.exit(1);
  });
