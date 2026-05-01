<?php
// =============================================
//  GMI Billing API - Main Router
//  Base URL: /api/index.php?module=X&action=Y
// =============================================
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

require_once __DIR__.'/../api/helpers/response.php';

$module = $_GET['module'] ?? '';
$action = $_GET['action'] ?? '';

if (!$module || !$action) {
    resOk([
        'name'    => 'GMI Billing API',
        'version' => '1.0.0',
        'status'  => 'running',
        'time'    => date('Y-m-d H:i:s'),
    ], 'GMI Billing API is running');
}

$allowed = ['auth', 'dashboard', 'pelanggan', 'tagihan', 'misc'];
if (!in_array($module, $allowed)) {
    resError("Module '$module' tidak ditemukan", 404);
}

$file = __DIR__.'/../api/routes/'.$module.'.php';
if (!file_exists($file)) {
    resError("Route file tidak ditemukan", 500);
}

require $file;
