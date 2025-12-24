// สคริปต์สำหรับสร้างฐานข้อมูลและเพิ่มข้อมูลตัวอย่าง
const mysql = require("mysql2/promise");
const fs = require("fs");
const path = require("path");
require("dotenv").config();

async function initDatabase() {
  console.log("🔧 กำลังเชื่อมต่อกับ MySQL...");
  
  // เชื่อมต่อโดยไม่ระบุ database ก่อน
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: process.env.DB_PORT || 3308,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "rootpass",
    multipleStatements: true
  });

  try {
    // สร้าง database ถ้ายังไม่มี
    console.log("📦 กำลังสร้างฐานข้อมูล warranty_checker...");
    await connection.query(`CREATE DATABASE IF NOT EXISTS warranty_checker CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
    await connection.query(`USE warranty_checker`);
    
    // อ่านและรันไฟล์ schema.sql
    console.log("📋 กำลังสร้างตาราง...");
    const schemaSQL = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
    await connection.query(schemaSQL);
    
    console.log("✅ สร้างฐานข้อมูลและตารางเรียบร้อย!");
    
    // ตรวจสอบว่ามีข้อมูลอยู่แล้วหรือไม่
    const [models] = await connection.query("SELECT COUNT(*) as count FROM models");
    
    if (models[0].count === 0) {
      console.log("📝 กำลังเพิ่มข้อมูลตัวอย่าง...");
      
      // เพิ่มโมเดลตัวอย่าง
      await connection.query(`
        INSERT INTO models (model_name, default_warranty_days) VALUES
        ('LaserJet Pro M404dn', 365),
        ('LaserJet Pro MFP M428fdw', 365),
        ('Color LaserJet Pro M454dw', 365),
        ('OfficeJet Pro 9010', 365),
        ('PageWide Pro 750dw', 730)
      `);
      
      // เพิ่มลูกค้าตัวอย่าง
      await connection.query(`
        INSERT INTO customers (customer_code, customer_name, contact_person, phone, email, address) VALUES
        ('CUST001', 'บริษัท เทคโนโลยี จำกัด', 'คุณสมชาย ใจดี', '02-123-4567', 'contact@techno.co.th', '123 ถนนสุขุมวิท กรุงเทพฯ'),
        ('CUST002', 'บริษัท ดิจิทัล โซลูชั่น จำกัด', 'คุณสมหญิง รักงาน', '02-234-5678', 'info@digital.co.th', '456 ถนนพระราม 4 กรุงเทพฯ'),
        ('CUST003', 'ห้างหุ้นส่วน สำนักงานใหญ่', 'คุณประยุทธ มั่นคง', '02-345-6789', 'office@partner.co.th', '789 ถนนศรีนครินทร์ กรุงเทพฯ')
      `);
      
      // เพิ่มเครื่องพิมพ์ตัวอย่าง
      const today = new Date();
      const past30Days = new Date(today);
      past30Days.setDate(past30Days.getDate() - 30);
      const past90Days = new Date(today);
      past90Days.setDate(past90Days.getDate() - 90);
      
      await connection.query(`
        INSERT INTO printers (model_id, customer_id, serial_number, sold_at, warranty_days_override, note) VALUES
        (1, 1, 'SN20240001', ?, NULL, 'เครื่องทดสอบ 1'),
        (2, 1, 'SN20240002', ?, NULL, 'เครื่องสำนักงานใหญ่'),
        (3, 2, 'SN20240003', ?, NULL, 'เครื่องแผนกการตลาด'),
        (4, 2, 'SN20240004', ?, 730, 'รับประกันพิเศษ 2 ปี'),
        (5, 3, 'SN20240005', ?, NULL, 'เครื่องแผนกบัญชี')
      `, [
        past90Days.toISOString().split('T')[0],
        past90Days.toISOString().split('T')[0],
        past30Days.toISOString().split('T')[0],
        past30Days.toISOString().split('T')[0],
        today.toISOString().split('T')[0]
      ]);
      
      console.log("✅ เพิ่มข้อมูลตัวอย่างเรียบร้อย!");
    } else {
      console.log("ℹ️ มีข้อมูลอยู่แล้ว ข้ามการเพิ่มข้อมูลตัวอย่าง");
    }
    
    console.log("\n📊 สรุปข้อมูลในฐานข้อมูล:");
    const [modelCount] = await connection.query("SELECT COUNT(*) as count FROM models");
    const [customerCount] = await connection.query("SELECT COUNT(*) as count FROM customers");
    const [printerCount] = await connection.query("SELECT COUNT(*) as count FROM printers");
    
    console.log(`   - โมเดล: ${modelCount[0].count} รายการ`);
    console.log(`   - ลูกค้า: ${customerCount[0].count} รายการ`);
    console.log(`   - เครื่องพิมพ์: ${printerCount[0].count} รายการ`);
    console.log("\n🎉 เสร็จสิ้น! สามารถเริ่มใช้งานระบบได้แล้ว");
    
  } catch (error) {
    console.error("❌ เกิดข้อผิดพลาด:", error.message);
    throw error;
  } finally {
    await connection.end();
  }
}

// รันฟังก์ชัน
initDatabase()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ ไม่สามารถสร้างฐานข้อมูลได้:", error);
    process.exit(1);
  });
