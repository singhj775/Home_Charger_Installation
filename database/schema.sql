CREATE DATABASE IF NOT EXISTS vehicle_oem;
USE vehicle_oem;

CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  role ENUM('oem','admin','dealer') NOT NULL,
  dealer_id VARCHAR(20) UNIQUE,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  is_blocked TINYINT(1) DEFAULT 0,
  must_change_password TINYINT(1) DEFAULT 1,
  permissions JSON DEFAULT ('{"view_orders":true,"add_orders":true,"cancel_orders":false}'),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE dealers (
  dealer_id VARCHAR(20) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  mobile VARCHAR(15) NOT NULL,
  alt_mobile VARCHAR(15),
  city VARCHAR(80),
  address TEXT,
  pincode VARCHAR(10),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE vehicle_models (
  id INT AUTO_INCREMENT PRIMARY KEY,
  model_name VARCHAR(120) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- NOTE: charger_number is UNIQUE (cannot be reused, same as chassis_number)
CREATE TABLE orders (
  order_id VARCHAR(25) PRIMARY KEY,
  dealer_id VARCHAR(20) NOT NULL,
  order_date DATE DEFAULT (CURRENT_DATE),
  customer_name VARCHAR(120) NOT NULL,
  customer_mobile VARCHAR(15) NOT NULL,
  alt_mobile VARCHAR(15),
  pincode VARCHAR(10),
  city VARCHAR(80),
  customer_address TEXT,
  chassis_number CHAR(5) NOT NULL UNIQUE,
  charger_number VARCHAR(50) UNIQUE,
  vehicle_model_id INT,
  transaction_status VARCHAR(50) DEFAULT 'Pending',
  service_engineer_name VARCHAR(120),
  service_engineer_contact VARCHAR(15),
  status VARCHAR(50) DEFAULT 'Open',
  completion_date DATE,
  is_cancelled TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_chassis CHECK (chassis_number REGEXP '^[0-9]{5}$'),
  FOREIGN KEY (dealer_id) REFERENCES dealers(dealer_id),
  FOREIGN KEY (vehicle_model_id) REFERENCES vehicle_models(id)
);

CREATE TABLE logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  actor_username VARCHAR(50),
  actor_role VARCHAR(20),
  action VARCHAR(60),
  entity VARCHAR(40),
  entity_id VARCHAR(40),
  details TEXT,
  ip VARCHAR(45),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
