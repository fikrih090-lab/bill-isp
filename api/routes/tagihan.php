<?php
require_once __DIR__.'/../config/database.php';
require_once __DIR__.'/../helpers/response.php';
require_once __DIR__.'/../middleware/auth.php';

$auth = requireAuth();
$db   = getDB();
$method = $_SERVER['REQUEST_METHOD'];

// ---- LIST ----
if ($method === 'GET' && $action === 'list') {
    $page   = max(1,(int)($_GET['page']??1));
    $limit  = min(100,max(1,(int)($_GET['limit']??20)));
    $search = trim($_GET['search']??'');
    $status = trim($_GET['status']??'');
    $bulan  = (int)($_GET['bulan']??0);
    $tahun  = (int)($_GET['tahun']??date('Y'));

    $where = '1=1'; $params = [];
    if ($search) {
        $where .= " AND (t.no_tagihan LIKE ? OR p.nama LIKE ? OR p.no_layanan LIKE ?)";
        $params = array_merge($params, ["%$search%","%$search%","%$search%"]);
    }
    if ($status) { $where .= " AND t.status=?"; $params[] = $status; }
    if ($bulan)  { $where .= " AND MONTH(t.tanggal_tagihan)=?"; $params[] = $bulan; }
    if ($tahun)  { $where .= " AND YEAR(t.tanggal_tagihan)=?";  $params[] = $tahun; }

    $offset = ($page-1)*$limit;
    $stmtC = $db->prepare("SELECT COUNT(*) FROM tagihan t LEFT JOIN pelanggan p ON t.pelanggan_id=p.id WHERE $where");
    $stmtC->execute($params);
    $total = (int)$stmtC->fetchColumn();

    $stmtR = $db->prepare("
        SELECT t.*,p.nama,p.no_layanan,p.no_hp FROM tagihan t
        LEFT JOIN pelanggan p ON t.pelanggan_id=p.id
        WHERE $where ORDER BY t.id DESC LIMIT $limit OFFSET $offset
    ");
    $stmtR->execute($params);
    resOk([
        'rows'        => $stmtR->fetchAll(),
        'total'       => $total,
        'per_page'    => $limit,
        'current_page'=> $page,
        'last_page'   => (int)ceil($total/$limit),
    ]);
}

// ---- DETAIL ----
if ($method === 'GET' && $action === 'detail') {
    $id = (int)($_GET['id']??0);
    if (!$id) resError('ID wajib diisi');
    $stmt = $db->prepare("SELECT t.*,p.nama,p.no_layanan,p.no_hp,p.alamat FROM tagihan t LEFT JOIN pelanggan p ON t.pelanggan_id=p.id WHERE t.id=?");
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) resNotFound('Tagihan tidak ditemukan');
    resOk($row);
}

// ---- BUAT TAGIHAN ----
if ($method === 'POST' && $action === 'create') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (empty($body['pelanggan_id'])) resError('Pelanggan wajib dipilih');

    $stmt = $db->prepare("SELECT p.*,l.harga FROM pelanggan p LEFT JOIN layanan l ON p.layanan_id=l.id WHERE p.id=?");
    $stmt->execute([$body['pelanggan_id']]);
    $pel = $stmt->fetch();
    if (!$pel) resNotFound('Pelanggan tidak ditemukan');

    $bulan = $body['bulan'] ?? date('n');
    $tahun = $body['tahun'] ?? date('Y');
    $noTagihan = 'INV-'.date('Ymd').'-'.str_pad(rand(1,9999),4,'0',STR_PAD_LEFT);
    $total = (float)($body['total'] ?? $pel['harga']);

    $stmt = $db->prepare("
        INSERT INTO tagihan (no_tagihan,pelanggan_id,bulan,tahun,total,status,tanggal_tagihan,jatuh_tempo,keterangan,created_by)
        VALUES (?,?,?,?,?,?,?,?,?,?)
    ");
    $stmt->execute([
        $noTagihan, $body['pelanggan_id'], $bulan, $tahun, $total,
        'belum_lunas', date('Y-m-d'),
        $body['jatuh_tempo'] ?? date('Y-m-d', strtotime('+14 days')),
        $body['keterangan'] ?? null, $auth['id'],
    ]);
    resCreated(['id'=>$db->lastInsertId(),'no_tagihan'=>$noTagihan], 'Tagihan berhasil dibuat');
}

// ---- GENERATE MASAL ----
if ($method === 'POST' && $action === 'generate-masal') {
    $body  = json_decode(file_get_contents('php://input'), true);
    $bulan = (int)($body['bulan'] ?? date('n'));
    $tahun = (int)($body['tahun'] ?? date('Y'));

    $stmt = $db->query("SELECT p.*,l.harga FROM pelanggan p LEFT JOIN layanan l ON p.layanan_id=l.id WHERE p.status='aktif'");
    $pelangganList = $stmt->fetchAll();

    $count = 0;
    foreach ($pelangganList as $p) {
        // Cek apakah tagihan bulan ini sudah ada
        $cek = $db->prepare("SELECT id FROM tagihan WHERE pelanggan_id=? AND bulan=? AND tahun=?");
        $cek->execute([$p['id'], $bulan, $tahun]);
        if ($cek->fetch()) continue;

        $noTagihan = 'INV-'.str_pad($tahun,4,'0').str_pad($bulan,2,'0').'-'.str_pad($p['id'],4,'0');
        $db->prepare("INSERT INTO tagihan (no_tagihan,pelanggan_id,bulan,tahun,total,status,tanggal_tagihan,jatuh_tempo,created_by) VALUES (?,?,?,?,?,?,?,?,?)")
           ->execute([$noTagihan,$p['id'],$bulan,$tahun,(float)$p['harga'],'belum_lunas',date('Y-m-d'),date("$tahun-$bulan-".($p['tanggal_jatuh_tempo'] ? date('d',strtotime($p['tanggal_jatuh_tempo'])) : '20')),$auth['id']]);
        $count++;
    }
    resOk(['generated'=>$count], "$count tagihan berhasil dibuat");
}

// ---- BAYAR / LUNAS ----
if ($method === 'POST' && $action === 'bayar') {
    $body = json_decode(file_get_contents('php://input'), true);
    $id   = (int)($body['tagihan_id'] ?? 0);
    if (!$id) resError('ID tagihan wajib diisi');

    $stmt = $db->prepare("SELECT * FROM tagihan WHERE id=?");
    $stmt->execute([$id]);
    $tagihan = $stmt->fetch();
    if (!$tagihan) resNotFound('Tagihan tidak ditemukan');
    if ($tagihan['status'] === 'lunas') resError('Tagihan sudah lunas');

    $db->prepare("UPDATE tagihan SET status='lunas',tanggal_bayar=NOW(),metode_bayar=?,dibayar_oleh=? WHERE id=?")
       ->execute([$body['metode'] ?? 'tunai', $auth['id'], $id]);

    // Catat ke tabel pembayaran
    $db->prepare("INSERT INTO pembayaran (tagihan_id,pelanggan_id,jumlah,metode,tanggal_bayar,created_by) VALUES (?,?,?,?,NOW(),?)")
       ->execute([$id, $tagihan['pelanggan_id'], $tagihan['total'], $body['metode']??'tunai', $auth['id']]);

    resOk(null, 'Pembayaran berhasil dicatat');
}

// ---- DELETE ----
if ($method === 'DELETE' && $action === 'delete') {
    $id = (int)($_GET['id']??0);
    if (!$id) resError('ID wajib diisi');
    $stmt = $db->prepare("SELECT status FROM tagihan WHERE id=?");
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) resNotFound('Tagihan tidak ditemukan');
    if ($row['status'] === 'lunas') resError('Tagihan yang sudah lunas tidak bisa dihapus');
    $db->prepare("DELETE FROM tagihan WHERE id=?")->execute([$id]);
    resOk(null, 'Tagihan berhasil dihapus');
}

resError('Endpoint tidak ditemukan', 404);
