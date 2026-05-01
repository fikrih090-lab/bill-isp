<?php
require_once __DIR__.'/../config/database.php';
require_once __DIR__.'/../helpers/response.php';
require_once __DIR__.'/../middleware/auth.php';

$auth = requireAuth();
$db   = getDB();

// ---- SUMMARY (Beranda) ----
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'summary') {
    // Data Pelanggan
    $stmt = $db->query("SELECT status, COUNT(*) as total FROM pelanggan GROUP BY status");
    $statusRows = $stmt->fetchAll();
    $pelanggan = ['aktif'=>0,'non_aktif'=>0,'menunggu'=>0,'free'=>0,'jatuh_tempo'=>0,'isolir'=>0];
    foreach ($statusRows as $r) {
        $key = strtolower(str_replace('-','_',$r['status']));
        if (isset($pelanggan[$key])) $pelanggan[$key] = (int)$r['total'];
    }
    // Jatuh tempo bulan ini
    $stmt = $db->query("SELECT COUNT(*) FROM pelanggan WHERE status='aktif' AND DAY(tanggal_jatuh_tempo) BETWEEN DAY(NOW()) AND DAY(NOW())+7");
    $pelanggan['jatuh_tempo'] = (int)$stmt->fetchColumn();

    // Pemasukan bulan ini
    $stmt = $db->query("SELECT COALESCE(SUM(jumlah),0) FROM pembayaran WHERE MONTH(tanggal_bayar)=MONTH(NOW()) AND YEAR(tanggal_bayar)=YEAR(NOW())");
    $pemasukanBulanIni = (float)$stmt->fetchColumn();

    $stmt = $db->query("SELECT COALESCE(SUM(jumlah),0) FROM pembayaran WHERE MONTH(tanggal_bayar)=MONTH(NOW()-INTERVAL 1 MONTH) AND YEAR(tanggal_bayar)=YEAR(NOW()-INTERVAL 1 MONTH)");
    $pemasukanBulanLalu = (float)$stmt->fetchColumn();

    $stmt = $db->query("SELECT COALESCE(SUM(jumlah),0) FROM pembayaran WHERE DATE(tanggal_bayar)=CURDATE()");
    $pemasukanHariIni = (float)$stmt->fetchColumn();

    $stmt = $db->query("SELECT COALESCE(SUM(jumlah),0) FROM pembayaran WHERE DATE(tanggal_bayar)=CURDATE()-INTERVAL 1 DAY");
    $pemasukanKemarin = (float)$stmt->fetchColumn();

    // Pengeluaran bulan ini
    $stmt = $db->query("SELECT COALESCE(SUM(jumlah),0) FROM pengeluaran WHERE MONTH(tanggal)=MONTH(NOW()) AND YEAR(tanggal)=YEAR(NOW())");
    $pengeluaranBulanIni = (float)$stmt->fetchColumn();

    $stmt = $db->query("SELECT COALESCE(SUM(jumlah),0) FROM pengeluaran WHERE MONTH(tanggal)=MONTH(NOW()-INTERVAL 1 MONTH)");
    $pengeluaranBulanLalu = (float)$stmt->fetchColumn();

    $stmt = $db->query("SELECT COALESCE(SUM(jumlah),0) FROM pengeluaran WHERE DATE(tanggal)=CURDATE()");
    $pengeluaranHariIni = (float)$stmt->fetchColumn();

    $stmt = $db->query("SELECT COALESCE(SUM(jumlah),0) FROM pengeluaran WHERE DATE(tanggal)=CURDATE()-INTERVAL 1 DAY");
    $pengeluaranKemarin = (float)$stmt->fetchColumn();

    // Menunggu pembayaran (tagihan belum lunas)
    $stmt = $db->query("SELECT COUNT(*) as jumlah_tagihan, COALESCE(SUM(total),0) as total_tagihan FROM tagihan WHERE status='belum_lunas'");
    $menunggu = $stmt->fetch();

    // Tiket
    $stmt = $db->query("SELECT status, COUNT(*) as total FROM tiket GROUP BY status");
    $tiketRows = $stmt->fetchAll();
    $tiket = ['pending'=>0,'proses'=>0,'done'=>0];
    foreach ($tiketRows as $r) {
        if (isset($tiket[$r['status']])) $tiket[$r['status']] = (int)$r['total'];
    }

    // Coverage area
    $stmt = $db->query("SELECT COUNT(*) FROM coverage");
    $coverage = (int)$stmt->fetchColumn();

    resOk([
        'pelanggan'       => $pelanggan,
        'pemasukan'       => [
            'bulan_ini'   => $pemasukanBulanIni,
            'bulan_lalu'  => $pemasukanBulanLalu,
            'hari_ini'    => $pemasukanHariIni,
            'kemarin'     => $pemasukanKemarin,
            'selisih'     => $pemasukanBulanIni - $pengeluaranBulanIni,
        ],
        'pengeluaran'     => [
            'bulan_ini'   => $pengeluaranBulanIni,
            'bulan_lalu'  => $pengeluaranBulanLalu,
            'hari_ini'    => $pengeluaranHariIni,
            'kemarin'     => $pengeluaranKemarin,
        ],
        'menunggu_bayar'  => [
            'jumlah'      => (int)$menunggu['jumlah_tagihan'],
            'total'       => (float)$menunggu['total_tagihan'],
        ],
        'tiket'           => $tiket,
        'coverage'        => $coverage,
    ]);
}

// ---- GRAFIK TAHUNAN ----
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'chart-tahunan') {
    $year = (int)($_GET['year'] ?? date('Y'));
    $stmt = $db->prepare("
        SELECT MONTH(tanggal_bayar) as bulan, COALESCE(SUM(jumlah),0) as total
        FROM pembayaran
        WHERE YEAR(tanggal_bayar)=?
        GROUP BY MONTH(tanggal_bayar)
        ORDER BY bulan
    ");
    $stmt->execute([$year]);
    $rows = $stmt->fetchAll();
    $data = array_fill(1, 12, 0);
    foreach ($rows as $r) $data[(int)$r['bulan']] = (float)$r['total'];

    $stmtPrev = $db->prepare("
        SELECT MONTH(tanggal_bayar) as bulan, COALESCE(SUM(jumlah),0) as total
        FROM pembayaran WHERE YEAR(tanggal_bayar)=? GROUP BY MONTH(tanggal_bayar)
    ");
    $stmtPrev->execute([$year - 1]);
    $prev = $stmtPrev->fetchAll();
    $prevData = array_fill(1, 12, 0);
    foreach ($prev as $r) $prevData[(int)$r['bulan']] = (float)$r['total'];

    resOk(['tahun_ini'=>array_values($data),'tahun_lalu'=>array_values($prevData),'year'=>$year]);
}

// ---- RECENT ACTIVITY ----
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'activity') {
    $stmt = $db->query("SELECT * FROM activity_log ORDER BY created_at DESC LIMIT 10");
    resOk($stmt->fetchAll());
}

resError('Endpoint tidak ditemukan', 404);
