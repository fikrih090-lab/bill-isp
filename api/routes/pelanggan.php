<?php
require_once __DIR__.'/../config/database.php';
require_once __DIR__.'/../helpers/response.php';
require_once __DIR__.'/../middleware/auth.php';

$auth = requireAuth();
$db   = getDB();
$method = $_SERVER['REQUEST_METHOD'];

// ---- LIST ----
if ($method === 'GET' && $action === 'list') {
    $page   = max(1, (int)($_GET['page'] ?? 1));
    $limit  = min(100, max(1, (int)($_GET['limit'] ?? 20)));
    $search = trim($_GET['search'] ?? '');
    $status = trim($_GET['status'] ?? '');

    $where  = '1=1';
    $params = [];
    if ($search) {
        $where .= " AND (nama LIKE ? OR no_layanan LIKE ? OR no_hp LIKE ? OR alamat LIKE ?)";
        $params = array_merge($params, ["%$search%","%$search%","%$search%","%$search%"]);
    }
    if ($status) {
        $where .= " AND status = ?";
        $params[] = $status;
    }

    $result = paginate($db, 'pelanggan', $where, $params, $page, $limit, 'id DESC');
    resOk($result);
}

// ---- DETAIL ----
if ($method === 'GET' && $action === 'detail') {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) resError('ID wajib diisi');
    $stmt = $db->prepare("SELECT p.*, l.nama_paket, l.harga, l.kecepatan FROM pelanggan p LEFT JOIN layanan l ON p.layanan_id=l.id WHERE p.id=?");
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) resNotFound('Pelanggan tidak ditemukan');
    resOk($row);
}

// ---- CREATE ----
if ($method === 'POST' && $action === 'create') {
    $body = json_decode(file_get_contents('php://input'), true);
    $required = ['nama','no_hp','alamat','layanan_id'];
    foreach ($required as $f) {
        if (empty($body[$f])) resError("Field '$f' wajib diisi");
    }

    // Generate no_layanan otomatis
    $stmt = $db->query("SELECT MAX(CAST(SUBSTRING(no_layanan,5) AS UNSIGNED)) as max_no FROM pelanggan WHERE no_layanan LIKE 'LAY-%'");
    $maxNo = (int)$stmt->fetchColumn();
    $noLayanan = 'LAY-'.str_pad($maxNo + 1, 4, '0', STR_PAD_LEFT);

    $stmt = $db->prepare("
        INSERT INTO pelanggan (no_layanan,nama,no_hp,email,alamat,layanan_id,
            tanggal_pasang,tanggal_jatuh_tempo,status,keterangan,created_by)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)
    ");
    $stmt->execute([
        $noLayanan,
        $body['nama'],
        $body['no_hp'],
        $body['email'] ?? null,
        $body['alamat'],
        (int)$body['layanan_id'],
        $body['tanggal_pasang'] ?? date('Y-m-d'),
        $body['tanggal_jatuh_tempo'] ?? date('Y-m-d', strtotime('+1 month')),
        $body['status'] ?? 'menunggu',
        $body['keterangan'] ?? null,
        $auth['id'],
    ]);
    $newId = $db->lastInsertId();

    // Log activity
    logActivity($db, $auth['id'], 'pelanggan_baru', "Pelanggan baru: {$body['nama']} ({$noLayanan})");
    resCreated(['id'=>$newId,'no_layanan'=>$noLayanan], 'Pelanggan berhasil ditambahkan');
}

// ---- UPDATE ----
if ($method === 'PUT' && $action === 'update') {
    $id   = (int)($_GET['id'] ?? 0);
    if (!$id) resError('ID wajib diisi');
    $body = json_decode(file_get_contents('php://input'), true);

    $fields = ['nama','no_hp','email','alamat','layanan_id','tanggal_jatuh_tempo','status','keterangan'];
    $set = []; $params = [];
    foreach ($fields as $f) {
        if (array_key_exists($f, $body)) {
            $set[] = "$f=?";
            $params[] = $body[$f];
        }
    }
    if (empty($set)) resError('Tidak ada data yang diupdate');
    $params[] = $id;
    $db->prepare("UPDATE pelanggan SET ".implode(',',$set).",updated_at=NOW() WHERE id=?")->execute($params);

    logActivity($db, $auth['id'], 'update_pelanggan', "Update pelanggan ID: {$id}");
    resOk(['id'=>$id], 'Pelanggan berhasil diupdate');
}

// ---- DELETE ----
if ($method === 'DELETE' && $action === 'delete') {
    $id = (int)($_GET['id'] ?? 0);
    if (!$id) resError('ID wajib diisi');
    $stmt = $db->prepare("SELECT nama FROM pelanggan WHERE id=?");
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) resNotFound('Pelanggan tidak ditemukan');

    $db->prepare("UPDATE pelanggan SET status='non_aktif',deleted_at=NOW() WHERE id=?")->execute([$id]);
    logActivity($db, $auth['id'], 'hapus_pelanggan', "Hapus pelanggan: {$row['nama']} (ID:{$id})");
    resOk(null, 'Pelanggan berhasil dihapus');
}

// ---- ISOLIR MASAL ----
if ($method === 'POST' && $action === 'isolir-masal') {
    $body = json_decode(file_get_contents('php://input'), true);
    $ids  = $body['ids'] ?? [];
    if (empty($ids)) resError('Pilih pelanggan yang akan diisolir');

    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    $db->prepare("UPDATE pelanggan SET status='isolir',updated_at=NOW() WHERE id IN($placeholders)")->execute($ids);
    logActivity($db, $auth['id'], 'isolir_masal', count($ids)." pelanggan diisolir");
    resOk(['affected'=>count($ids)], count($ids).' pelanggan berhasil diisolir');
}

function logActivity(PDO $db, int $userId, string $type, string $desc): void {
    try {
        $db->prepare("INSERT INTO activity_log (user_id,type,description,created_at) VALUES (?,?,?,NOW())")
           ->execute([$userId, $type, $desc]);
    } catch (Exception $e) {}
}

resError('Endpoint tidak ditemukan', 404);
