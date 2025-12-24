import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { RowDataPacket } from 'mysql2';

dotenv.config();

async function checkDatabase(): Promise<void> {
  console.log('🔍 กำลังเชื่อมต่อกับฐานข้อมูล...\n');
  
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3308'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'rootpass',
    database: process.env.DB_NAME || 'warranty_checker'
  });

  try {
    // 1. สรุปจำนวนข้อมูล
    console.log('📊 สรุปจำนวนข้อมูลในฐานข้อมูล');
    console.log('='.repeat(60));
    
    const [models] = await connection.query<RowDataPacket[]>('SELECT COUNT(*) as count FROM models');
    const [customers] = await connection.query<RowDataPacket[]>('SELECT COUNT(*) as count FROM customers');
    const [printers] = await connection.query<RowDataPacket[]>('SELECT COUNT(*) as count FROM printers');
    
    console.log(`   โมเดล (models):        ${models[0].count} รายการ`);
    console.log(`   ลูกค้า (customers):     ${customers[0].count} รายการ`);
    console.log(`   เครื่องพิมพ์ (printers): ${printers[0].count} รายการ\n`);

    // 2. แสดงโมเดลทั้งหมด
    console.log('📱 รายการโมเดลทั้งหมด');
    console.log('='.repeat(60));
    const [modelList] = await connection.query<RowDataPacket[]>(`
      SELECT model_name, default_warranty_days, DATE_FORMAT(created_at, '%d/%m/%Y') as created
      FROM models 
      ORDER BY model_name
    `);
    
    if (modelList.length > 0) {
      modelList.forEach(m => {
        console.log(`   - ${m.model_name} (รับประกัน ${m.default_warranty_days} วัน)`);
      });
    } else {
      console.log('   ไม่มีข้อมูล');
    }
    console.log();

    // 3. แสดงลูกค้าทั้งหมด
    console.log('👥 รายการลูกค้าทั้งหมด');
    console.log('='.repeat(60));
    const [customerList] = await connection.query<RowDataPacket[]>(`
      SELECT customer_code, customer_name, contact_person, phone
      FROM customers 
      ORDER BY customer_code
    `);
    
    if (customerList.length > 0) {
      customerList.forEach(c => {
        console.log(`   [${c.customer_code}] ${c.customer_name}`);
        if (c.contact_person) console.log(`      ติดต่อ: ${c.contact_person} ${c.phone || ''}`);
      });
    } else {
      console.log('   ไม่มีข้อมูล');
    }
    console.log();

    // 4. สรุปเครื่องพิมพ์แต่ละลูกค้า
    console.log('📦 สรุปเครื่องพิมพ์ของแต่ละลูกค้า');
    console.log('='.repeat(60));
    const [customerPrinters] = await connection.query<RowDataPacket[]>(`
      SELECT 
        c.customer_code,
        c.customer_name,
        COUNT(p.id) AS printer_count
      FROM customers c
      LEFT JOIN printers p ON p.customer_id = c.id
      GROUP BY c.id, c.customer_code, c.customer_name
      HAVING COUNT(p.id) > 0
      ORDER BY COUNT(p.id) DESC, c.customer_code
    `);
    
    if (customerPrinters.length > 0) {
      customerPrinters.forEach(cp => {
        console.log(`   [${cp.customer_code}] ${cp.customer_name}: ${cp.printer_count} เครื่อง`);
      });
    } else {
      console.log('   ยังไม่มีการระบุลูกค้าสำหรับเครื่องพิมพ์');
    }
    console.log();

    // 5. ตรวจสอบเครื่องที่ใกล้หมดอายุ
    console.log('⚠️  เครื่องที่การรับประกันใกล้หมดอายุ (30 วัน)');
    console.log('='.repeat(60));
    const [nearExpiry] = await connection.query<RowDataPacket[]>(`
      SELECT 
        p.serial_number,
        m.model_name,
        c.customer_name,
        DATE_FORMAT(p.sold_at, '%d/%m/%Y') AS sold_date,
        DATEDIFF(
          DATE_ADD(p.sold_at, INTERVAL COALESCE(p.warranty_days_override, m.default_warranty_days) DAY),
          CURDATE()
        ) AS days_left
      FROM printers p
      JOIN models m ON m.id = p.model_id
      LEFT JOIN customers c ON c.id = p.customer_id
      WHERE p.sold_at IS NOT NULL
      AND DATEDIFF(
        DATE_ADD(p.sold_at, INTERVAL COALESCE(p.warranty_days_override, m.default_warranty_days) DAY),
        CURDATE()
      ) <= 30
      ORDER BY days_left ASC
    `);
    
    if (nearExpiry.length > 0) {
      nearExpiry.forEach(e => {
        const status = e.days_left < 0 ? '❌ หมดอายุแล้ว' : `⏰ เหลืออีก ${e.days_left} วัน`;
        console.log(`   ${e.serial_number} (${e.model_name})`);
        console.log(`      ลูกค้า: ${e.customer_name || 'ไม่ระบุ'}`);
        console.log(`      ขายเมื่อ: ${e.sold_date} - ${status}`);
        console.log();
      });
    } else {
      console.log('   ไม่มีเครื่องที่ใกล้หมดอายุ ✅\n');
    }

    // 6. ตรวจสอบความสมบูรณ์ของข้อมูล
    console.log('🔧 ตรวจสอบความสมบูรณ์ของข้อมูล');
    console.log('='.repeat(60));
    
    const [noCustomer] = await connection.query<RowDataPacket[]>(`
      SELECT COUNT(*) as count FROM printers WHERE customer_id IS NULL
    `);
    console.log(`   เครื่องที่ยังไม่ระบุลูกค้า: ${noCustomer[0].count} เครื่อง`);
    
    const [noSoldDate] = await connection.query<RowDataPacket[]>(`
      SELECT COUNT(*) as count FROM printers WHERE sold_at IS NULL
    `);
    console.log(`   เครื่องที่ยังไม่มีวันที่ขาย: ${noSoldDate[0].count} เครื่อง`);
    
    const [customWarranty] = await connection.query<RowDataPacket[]>(`
      SELECT COUNT(*) as count FROM printers WHERE warranty_days_override IS NOT NULL
    `);
    console.log(`   เครื่องที่มีการรับประกันพิเศษ: ${customWarranty[0].count} เครื่อง\n`);

    // 7. สรุปเครื่องแต่ละรุ่น
    console.log('📈 สรุปจำนวนเครื่องแต่ละรุ่น');
    console.log('='.repeat(60));
    const [modelStats] = await connection.query<RowDataPacket[]>(`
      SELECT 
        m.model_name,
        COUNT(p.id) AS total,
        SUM(CASE WHEN p.sold_at IS NULL THEN 1 ELSE 0 END) AS not_sold,
        SUM(CASE WHEN p.sold_at IS NOT NULL THEN 1 ELSE 0 END) AS sold
      FROM models m
      LEFT JOIN printers p ON p.model_id = m.id
      GROUP BY m.id, m.model_name
      HAVING COUNT(p.id) > 0
      ORDER BY COUNT(p.id) DESC, m.model_name
    `);
    
    if (modelStats.length > 0) {
      modelStats.forEach(ms => {
        console.log(`   ${ms.model_name}`);
        console.log(`      รวม: ${ms.total} เครื่อง (ขายแล้ว ${ms.sold}, ยังไม่ขาย ${ms.not_sold})`);
      });
    } else {
      console.log('   ยังไม่มีเครื่องพิมพ์ในระบบ');
    }
    console.log();

    console.log('✅ ตรวจสอบฐานข้อมูลเสร็จสิ้น\n');
    
  } catch (error: any) {
    console.error('❌ เกิดข้อผิดพลาด:', error.message);
    throw error;
  } finally {
    await connection.end();
  }
}

checkDatabase()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error('❌ ไม่สามารถตรวจสอบฐานข้อมูลได้:', error);
    process.exit(1);
  });
