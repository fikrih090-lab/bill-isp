-- =============================================
--  GMI BILLING SYSTEM - Database Schema
--  Database: gmi_billing
-- =============================================

CREATE DATABASE IF NOT EXISTS `gmi_billing`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `gmi_billing`;

-- =================== USERS ===================
CREATE TABLE IF NOT EXISTS `users` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name`        VARCHAR(100) NOT NULL,
  `username`    VARCHAR(50)  NOT NULL UNIQUE,
  `email`       VARCHAR(100)          UNIQUE,
  `password`    VARCHAR(255) NOT NULL,
  `role`        ENUM('superadmin','admin','teknisi','keuangan') DEFAULT 'admin',
  `avatar`      VARCHAR(255),
  `is_active`   TINYINT(1) DEFAULT 1,
  `last_login`  DATETIME,
  `created_at`  DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at`  DATETIME ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- Default user: admin / admin123
INSERT INTO `users` (name, username, email, password, role) VALUES
('Administrator', 'admin', 'admin@gmi.id', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'superadmin'),
('Dini Rahayu',   'dini',  'dini@gmi.id',  '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin');

-- ================= COVERAGE ==================
CREATE TABLE IF NOT EXISTS `coverage` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `nama`        VARCHAR(100) NOT NULL,
  `kecamatan`   VARCHAR(100),
  `kelurahan`   VARCHAR(100),
  `koordinat`   VARCHAR(100),
  `keterangan`  TEXT,
  `created_at`  DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO `coverage` (nama, kecamatan, kelurahan) VALUES
('Cipondoh Utama',  'Cipondoh',  'Cipondoh'),
('Batu Ceper',      'Batu Ceper', 'Kebon Besar'),
('Neglasari',       'Neglasari',  'Neglasari'),
('Karang Tengah',   'Karang Tengah','Karang Tengah'),
('Pinang Griya',    'Pinang',     'Pinang');

-- ================= LAYANAN ===================
CREATE TABLE IF NOT EXISTS `layanan` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `nama_paket`  VARCHAR(100) NOT NULL,
  `kecepatan`   VARCHAR(50)  NOT NULL COMMENT 'e.g. 10 Mbps',
  `harga`       DECIMAL(12,2) NOT NULL,
  `deskripsi`   TEXT,
  `is_active`   TINYINT(1) DEFAULT 1,
  `created_at`  DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO `layanan` (nama_paket, kecepatan, harga) VALUES
('Paket Rumahan 10M',  '10 Mbps',  150000),
('Paket Rumahan 20M',  '20 Mbps',  220000),
('Paket Rumahan 30M',  '30 Mbps',  280000),
('Paket Rumahan 50M',  '50 Mbps',  380000),
('Paket Bisnis 100M',  '100 Mbps', 650000);

-- ================= PELANGGAN =================
CREATE TABLE IF NOT EXISTS `pelanggan` (
  `id`                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `no_layanan`          VARCHAR(20) NOT NULL UNIQUE,
  `nama`                VARCHAR(100) NOT NULL,
  `no_hp`               VARCHAR(20)  NOT NULL,
  `email`               VARCHAR(100),
  `alamat`              TEXT         NOT NULL,
  `coverage_id`         INT UNSIGNED,
  `layanan_id`          INT UNSIGNED NOT NULL,
  `tanggal_pasang`      DATE,
  `tanggal_jatuh_tempo` DATE,
  `status`              ENUM('aktif','non_aktif','menunggu','free','isolir') DEFAULT 'menunggu',
  `keterangan`          TEXT,
  `created_by`          INT UNSIGNED,
  `created_at`          DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at`          DATETIME ON UPDATE CURRENT_TIMESTAMP,
  `deleted_at`          DATETIME,
  FOREIGN KEY (coverage_id) REFERENCES coverage(id) ON DELETE SET NULL,
  FOREIGN KEY (layanan_id)  REFERENCES layanan(id),
  INDEX idx_status (status),
  INDEX idx_no_layanan (no_layanan)
) ENGINE=InnoDB;

-- Sample data
INSERT INTO `pelanggan` (no_layanan,nama,no_hp,alamat,coverage_id,layanan_id,tanggal_pasang,tanggal_jatuh_tempo,status) VALUES
('LAY-0001','Budi Santoso',    '08123456789','Jl. Mawar No.1',  1,3,CURDATE()-INTERVAL 6 MONTH,DATE_FORMAT(NOW(),'%Y-%m-20'),'aktif'),
('LAY-0002','Siti Rahayu',     '08234567890','Jl. Melati No.5', 1,2,CURDATE()-INTERVAL 3 MONTH,DATE_FORMAT(NOW(),'%Y-%m-15'),'aktif'),
('LAY-0003','Ahmad Fauzi',     '08345678901','Jl. Kenanga No.3',2,3,CURDATE()-INTERVAL 8 MONTH,DATE_FORMAT(NOW(),'%Y-%m-10'),'isolir'),
('LAY-0004','Dewi Lestari',    '08456789012','Jl. Dahlia No.7', 2,1,CURDATE()-INTERVAL 1 MONTH,DATE_FORMAT(NOW(),'%Y-%m-25'),'menunggu'),
('LAY-0005','Rizky Firmansyah','08567890123','Jl. Anggrek No.9',3,5,CURDATE()-INTERVAL 4 MONTH,DATE_FORMAT(NOW(),'%Y-%m-05'),'aktif'),
('LAY-0006','Nia Kurniawati',  '08678901234','Jl. Tulip No.12', 3,2,CURDATE()-INTERVAL 2 MONTH,DATE_FORMAT(NOW(),'%Y-%m-18'),'free');

-- ================= TAGIHAN ==================
CREATE TABLE IF NOT EXISTS `tagihan` (
  `id`            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `no_tagihan`    VARCHAR(50)   NOT NULL UNIQUE,
  `pelanggan_id`  INT UNSIGNED  NOT NULL,
  `bulan`         TINYINT(2)    NOT NULL,
  `tahun`         SMALLINT(4)   NOT NULL,
  `total`         DECIMAL(12,2) NOT NULL,
  `status`        ENUM('belum_lunas','lunas','lewat_jatuh_tempo','dibatalkan') DEFAULT 'belum_lunas',
  `tanggal_tagihan` DATE,
  `jatuh_tempo`   DATE,
  `tanggal_bayar` DATETIME,
  `metode_bayar`  ENUM('tunai','transfer','qris','virtual_account') DEFAULT NULL,
  `dibayar_oleh`  INT UNSIGNED,
  `keterangan`    TEXT,
  `created_by`    INT UNSIGNED,
  `created_at`    DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (pelanggan_id) REFERENCES pelanggan(id),
  INDEX idx_status (status),
  INDEX idx_bulan_tahun (bulan, tahun)
) ENGINE=InnoDB;

-- ================ PEMBAYARAN ================
CREATE TABLE IF NOT EXISTS `pembayaran` (
  `id`            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `tagihan_id`    INT UNSIGNED  NOT NULL,
  `pelanggan_id`  INT UNSIGNED  NOT NULL,
  `jumlah`        DECIMAL(12,2) NOT NULL,
  `metode`        ENUM('tunai','transfer','qris','virtual_account') DEFAULT 'tunai',
  `tanggal_bayar` DATETIME DEFAULT CURRENT_TIMESTAMP,
  `created_by`    INT UNSIGNED,
  FOREIGN KEY (tagihan_id)   REFERENCES tagihan(id),
  FOREIGN KEY (pelanggan_id) REFERENCES pelanggan(id),
  INDEX idx_tanggal (tanggal_bayar)
) ENGINE=InnoDB;

-- ================ PENGELUARAN ===============
CREATE TABLE IF NOT EXISTS `pengeluaran` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `keterangan`  VARCHAR(255) NOT NULL,
  `jumlah`      DECIMAL(12,2) NOT NULL,
  `kategori`    ENUM('operasional','gaji','peralatan','internet','lainnya') DEFAULT 'operasional',
  `tanggal`     DATE NOT NULL,
  `created_by`  INT UNSIGNED,
  `created_at`  DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ================== TIKET ===================
CREATE TABLE IF NOT EXISTS `tiket` (
  `id`            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `pelanggan_id`  INT UNSIGNED,
  `judul`         VARCHAR(200) NOT NULL,
  `deskripsi`     TEXT,
  `prioritas`     ENUM('rendah','normal','tinggi','urgent') DEFAULT 'normal',
  `status`        ENUM('pending','proses','done','batal') DEFAULT 'pending',
  `assigned_to`   INT UNSIGNED,
  `created_by`    INT UNSIGNED,
  `created_at`    DATETIME DEFAULT CURRENT_TIMESTAMP,
  `updated_at`    DATETIME ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (pelanggan_id) REFERENCES pelanggan(id) ON DELETE SET NULL,
  INDEX idx_status (status)
) ENGINE=InnoDB;

INSERT INTO `tiket` (pelanggan_id, judul, deskripsi, prioritas, status, created_by) VALUES
(1,'Internet lambat','Kecepatan tidak sesuai paket','tinggi','proses',1),
(3,'Minta aktivasi ulang','Pelanggan minta diaktifkan kembali','normal','pending',1),
(5,'Gangguan koneksi malam','Mati dari jam 22.00 - 02.00','urgent','pending',1);

-- =============== ACTIVITY LOG ===============
CREATE TABLE IF NOT EXISTS `activity_log` (
  `id`          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id`     INT UNSIGNED,
  `type`        VARCHAR(50),
  `description` TEXT,
  `ip_address`  VARCHAR(45),
  `created_at`  DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_created (created_at)
) ENGINE=InnoDB;

INSERT INTO `activity_log` (user_id, type, description) VALUES
(2,'login','User dini login ke sistem'),
(2,'pelanggan_baru','Pelanggan baru: Nia Kurniawati (LAY-0006)'),
(1,'generate_tagihan','48 tagihan otomatis dibuat untuk bulan ini'),
(2,'bayar_tagihan','Pembayaran tagihan INV-230491 oleh Budi Santoso');
