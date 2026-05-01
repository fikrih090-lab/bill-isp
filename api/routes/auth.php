<?php
require_once __DIR__.'/../config/database.php';
require_once __DIR__.'/../helpers/response.php';
require_once __DIR__.'/../middleware/auth.php';

// ---- LOGIN ----
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'login') {
    $body = json_decode(file_get_contents('php://input'), true);
    $username = trim($body['username'] ?? '');
    $password = $body['password'] ?? '';

    if (!$username || !$password) {
        resError('Username dan password wajib diisi');
    }

    $db = getDB();
    $stmt = $db->prepare("SELECT * FROM users WHERE username = ? AND is_active = 1 LIMIT 1");
    $stmt->execute([$username]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password'])) {
        resError('Username atau password salah', 401);
    }

    // Update last login
    $db->prepare("UPDATE users SET last_login=NOW() WHERE id=?")->execute([$user['id']]);

    $token = generateToken([
        'id'       => $user['id'],
        'username' => $user['username'],
        'role'     => $user['role'],
        'name'     => $user['name'],
    ]);

    resOk([
        'token' => $token,
        'user'  => [
            'id'       => $user['id'],
            'name'     => $user['name'],
            'username' => $user['username'],
            'role'     => $user['role'],
            'avatar'   => $user['avatar'],
        ]
    ], 'Login berhasil');
}

// ---- LOGOUT ----
if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'logout') {
    resOk(null, 'Logout berhasil');
}

// ---- ME (profile) ----
if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'me') {
    $auth = requireAuth();
    $db = getDB();
    $stmt = $db->prepare("SELECT id,name,username,email,role,avatar,last_login FROM users WHERE id=?");
    $stmt->execute([$auth['id']]);
    $user = $stmt->fetch();
    if (!$user) resNotFound('User tidak ditemukan');
    resOk($user);
}

// ---- CHANGE PASSWORD ----
if ($_SERVER['REQUEST_METHOD'] === 'PUT' && $action === 'change-password') {
    $auth = requireAuth();
    $body = json_decode(file_get_contents('php://input'), true);
    $old = $body['old_password'] ?? '';
    $new = $body['new_password'] ?? '';
    if (!$old || !$new) resError('Password lama dan baru wajib diisi');
    if (strlen($new) < 6) resError('Password minimal 6 karakter');

    $db = getDB();
    $stmt = $db->prepare("SELECT password FROM users WHERE id=?");
    $stmt->execute([$auth['id']]);
    $user = $stmt->fetch();
    if (!password_verify($old, $user['password'])) resError('Password lama tidak sesuai');

    $db->prepare("UPDATE users SET password=? WHERE id=?")->execute([password_hash($new, PASSWORD_DEFAULT), $auth['id']]);
    resOk(null, 'Password berhasil diubah');
}

resError('Endpoint tidak ditemukan', 404);
