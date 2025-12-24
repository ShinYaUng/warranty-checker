USE warranty_checker;

CREATE TABLE IF NOT EXISTS models (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  model_name VARCHAR(255) NOT NULL,
  default_warranty_days INT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_model_name (model_name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS customers (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  customer_code VARCHAR(100) NOT NULL,
  customer_name VARCHAR(255) NOT NULL,
  contact_person VARCHAR(255) NULL,
  phone VARCHAR(50) NULL,
  email VARCHAR(100) NULL,
  address TEXT NULL,
  note TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_customer_code (customer_code)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS printers (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  model_id BIGINT UNSIGNED NOT NULL,
  customer_id BIGINT UNSIGNED NULL,
  serial_number VARCHAR(120) NOT NULL,
  sku_bambu VARCHAR(100) NULL,
  sku_3d VARCHAR(100) NULL,
  sold_at DATE NULL,
  warranty_days_override INT NULL,
  note TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_serial (serial_number),
  KEY idx_model (model_id),
  KEY idx_customer (customer_id),
  KEY idx_sold_at (sold_at),
  CONSTRAINT fk_printer_model FOREIGN KEY (model_id) REFERENCES models(id),
  CONSTRAINT fk_printer_customer FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ตารางสำหรับเก็บประวัติการแก้ไขข้อมูล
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
) ENGINE=InnoDB;

-- ตารางผู้ใช้งาน (admin)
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
) ENGINE=InnoDB;

-- เพิ่มข้อมูลผู้ใช้ admin เริ่มต้น (password: admin123)
INSERT INTO users (username, password, full_name, role) 
VALUES ('admin', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'ผู้ดูแลระบบ', 'admin')
ON DUPLICATE KEY UPDATE username=username;
