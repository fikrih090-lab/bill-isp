<?php
require_once __DIR__.'/../config/database.php';
require_once __DIR__.'/../helpers/response.php';
require_once __DIR__.'/../middleware/auth.php';

$auth = requireAuth();
$db   = getDB();
$method = $_SERVER['REQUEST_METHOD'];

// ---- LIST TIKET ----
if ($method === 'GET' && $action === 'tiket-list') {
    $page   = max(1,(int)($_GET['page']??1));
    $limit  = min(100,max(1,(int)($_GET['limit']??20)));
    $status = trim($_GET['status']??'');
    $where = '1=1'; $params = [];
    if ($status) { $where .= " AND status=?"; $params[] = $status; }

    $offset = ($page-1)*$limit;
    $stmtC = $db->prepare("SELECT COUNT(*) FROM tiket WHERE $where");
    $stmtC->execute($params);
    $total = (int)$stmtC->fetchColumn();

    $stmtR = $db->prepare("SELECT t.*,u.name as petugas_nama FROM tiket t LEFT JOIN users u ON t.assigned_to=u.id WHERE $where ORDER BY t.id DESC LIMIT $limit OFFSET $offset");
    $stmtR->execute($params);
    resOk(['rows'=>$stmtR->fetchAll(),'total'=>$total,'per_page'=>$limit,'current_page'=>$page,'last_page'=>(int)ceil($total/$limit)]);
}

// ---- BUKA TIKET ----
if ($method === 'POST' && $action === 'tiket-create') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (empty($body['judul'])) resError('Judul tiket wajib diisi');
    $stmt = $db->prepare("INSERT INTO tiket (pelanggan_id,judul,deskripsi,prioritas,status,created_by,created_at) VALUES (?,?,?,?,?,?,NOW())");
    $stmt->execute([$body['pelanggan_id']??null,$body['judul'],$body['deskripsi']??null,$body['prioritas']??'normal','pending',$auth['id']]);
    resCreated(['id'=>$db->lastInsertId()], 'Tiket berhasil dibuat');
}

// ---- UPDATE STATUS TIKET ----
if ($method === 'PUT' && $action === 'tiket-status') {
    $id   = (int)($_GET['id']??0);
    $body = json_decode(file_get_contents('php://input'), true);
    $status = $body['status'] ?? '';
    $allowed = ['pending','proses','done','batal'];
    if (!in_array($status, $allowed)) resError('Status tidak valid');
    $db->prepare("UPDATE tiket SET status=?,updated_at=NOW() WHERE id=?")->execute([$status,$id]);
    resOk(null,"Tiket diubah ke status: $status");
}

// ---- LIST LAYANAN ----
if ($method === 'GET' && $action === 'layanan-list') {
    $stmt = $db->query("SELECT * FROM layanan WHERE is_active=1 ORDER BY harga ASC");
    resOk($stmt->fetchAll());
}

// ---- LIST COVERAGE ----
if ($method === 'GET' && $action === 'coverage-list') {
    $stmt = $db->query("SELECT c.*,(SELECT COUNT(*) FROM pelanggan WHERE coverage_id=c.id) as jumlah_pelanggan FROM coverage c ORDER BY nama ASC");
    resOk($stmt->fetchAll());
}

// ---- LAPORAN KEUANGAN ----
if ($method === 'GET' && $action === 'laporan') {
    $bulan = (int)($_GET['bulan']??date('n'));
    $tahun = (int)($_GET['tahun']??date('Y'));

    $stmt = $db->prepare("SELECT COALESCE(SUM(jumlah),0) FROM pembayaran WHERE MONTH(tanggal_bayar)=? AND YEAR(tanggal_bayar)=?");
    $stmt->execute([$bulan,$tahun]);
    $totalPemasukan = (float)$stmt->fetchColumn();

    $stmt2 = $db->prepare("SELECT COALESCE(SUM(jumlah),0) FROM pengeluaran WHERE MONTH(tanggal)=? AND YEAR(tanggal)=?");
    $stmt2->execute([$bulan,$tahun]);
    $totalPengeluaran = (float)$stmt2->fetchColumn();

    $stmt3 = $db->prepare("SELECT COUNT(*) FROM tagihan WHERE MONTH(tanggal_tagihan)=? AND YEAR(tanggal_tagihan)=? AND status='lunas'");
    $stmt3->execute([$bulan,$tahun]);
    $tagihanLunas = (int)$stmt3->fetchColumn();

    $stmt4 = $db->prepare("SELECT COUNT(*) FROM tagihan WHERE MONTH(tanggal_tagihan)=? AND YEAR(tanggal_tagihan)=? AND status='belum_lunas'");
    $stmt4->execute([$bulan,$tahun]);
    $tagihanBelum = (int)$stmt4->fetchColumn();

    resOk([
        'bulan'=>$bulan,'tahun'=>$tahun,
        'total_pemasukan'=>$totalPemasukan,
        'total_pengeluaran'=>$totalPengeluaran,
        'laba_bersih'=>$totalPemasukan-$totalPengeluaran,
        'tagihan_lunas'=>$tagihanLunas,
        'tagihan_belum_lunas'=>$tagihanBelum,
        'persentase_kolektabilitas'=>$tagihanLunas+$tagihanBelum > 0 ? round($tagihanLunas/($tagihanLunas+$tagihanBelum)*100,2) : 0,
    ]);
}

// ---- LIST PENGELUARAN ----
if ($method === 'GET' && $action === 'pengeluaran-list') {
    $bulan = (int)($_GET['bulan']??date('n'));
    $tahun = (int)($_GET['tahun']??date('Y'));
    $stmt  = $db->prepare("SELECT * FROM pengeluaran WHERE MONTH(tanggal)=? AND YEAR(tanggal)=? ORDER BY tanggal DESC");
    $stmt->execute([$bulan,$tahun]);
    resOk($stmt->fetchAll());
}

// ---- TAMBAH PENGELUARAN ----
if ($method === 'POST' && $action === 'pengeluaran-create') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (empty($body['keterangan']) || empty($body['jumlah'])) resError('Keterangan dan jumlah wajib diisi');
    $stmt = $db->prepare("INSERT INTO pengeluaran (keterangan,jumlah,kategori,tanggal,created_by) VALUES (?,?,?,?,?)");
    $stmt->execute([$body['keterangan'],(float)$body['jumlah'],$body['kategori']??'operasional',$body['tanggal']??date('Y-m-d'),$auth['id']]);
    resCreated(['id'=>$db->lastInsertId()], 'Pengeluaran berhasil dicatat');
}

resError('Endpoint tidak ditemukan', 404);
