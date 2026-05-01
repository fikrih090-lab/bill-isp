<?php
function res(bool $success, $data = null, string $message = '', int $code = 200): void {
    http_response_code($code);
    echo json_encode([
        'success' => $success,
        'message' => $message,
        'data'    => $data,
    ], JSON_UNESCAPED_UNICODE);
    exit;
}

function resOk($data, string $message = 'OK'): void {
    res(true, $data, $message, 200);
}

function resCreated($data, string $message = 'Created'): void {
    res(true, $data, $message, 201);
}

function resError(string $message, int $code = 400, $data = null): void {
    res(false, $data, $message, $code);
}

function resUnauth(string $message = 'Unauthorized'): void {
    res(false, null, $message, 401);
}

function resNotFound(string $message = 'Not found'): void {
    res(false, null, $message, 404);
}

function paginate(PDO $db, string $table, string $where, array $params, int $page, int $limit, string $orderBy = 'id DESC'): array {
    $offset = ($page - 1) * $limit;
    $countSql = "SELECT COUNT(*) FROM {$table} WHERE {$where}";
    $total = (int)$db->prepare($countSql)->execute($params) ? $db->prepare($countSql) : 0;
    $stmt = $db->prepare($countSql);
    $stmt->execute($params);
    $total = (int)$stmt->fetchColumn();

    $stmt2 = $db->prepare("SELECT * FROM {$table} WHERE {$where} ORDER BY {$orderBy} LIMIT {$limit} OFFSET {$offset}");
    $stmt2->execute($params);
    $rows = $stmt2->fetchAll();

    return [
        'rows'        => $rows,
        'total'       => $total,
        'per_page'    => $limit,
        'current_page'=> $page,
        'last_page'   => (int)ceil($total / $limit),
    ];
}
