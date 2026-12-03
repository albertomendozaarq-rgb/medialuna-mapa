<?php
/**
 * Media Luna World Data · borrador y publicado
 * --------------------------------------------------------------------------
 * El editor guarda un BORRADOR; el visualizador del cliente sólo lee lo
 * PUBLICADO. Publicar copia el borrador y deja una copia fechada en el
 * historial, para poder regresar a cualquier versión.
 *
 *   GET  world.php?doc=published        objetos publicados (visualizador)
 *   GET  world.php?doc=draft            borrador (editor)
 *   GET  world.php?history=1            versiones publicadas
 *   POST world.php  action=save         guarda el borrador        (clave)
 *   POST world.php  action=publish      publica el borrador       (clave)
 *   POST world.php  action=restore      historial → borrador      (clave)
 *
 * Si todavía no hay borrador ni publicado, responde 404 y el cliente usa
 * world/medialuna/objects.json del repositorio (la exportación inicial).
 * Misma clave de administrador que api/save.php (api/config.php).
 */
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$IS_STAGING = file_exists(__DIR__ . '/../STAGING');
$DIR = __DIR__ . '/../data/world';
function fail($code, $msg) { http_response_code($code); echo json_encode(['ok' => false, 'error' => $msg]); exit; }
function doc_path($name) {
    global $DIR;
    return $DIR . '/' . ($name === 'draft' ? 'draft.json' : 'published.json');
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (isset($_GET['history'])) {
        $items = [];
        foreach (glob($DIR . '/history/published-*.json') ?: [] as $f) {
            $items[] = ['version' => substr(basename($f, '.json'), 10), 'bytes' => filesize($f)];
        }
        rsort($items);
        echo json_encode(['ok' => true, 'versions' => $items]);
        exit;
    }
    $doc = ($_GET['doc'] ?? 'published') === 'draft' ? 'draft' : 'published';
    $file = doc_path($doc);
    // El borrador cae al publicado si aún no existe.
    if (!file_exists($file) && $doc === 'draft') $file = doc_path('published');
    if (!file_exists($file)) fail(404, 'Sin datos en el servidor todavía');
    readfile($file);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'Método no permitido');

$configPath = __DIR__ . '/config.php';
if (!file_exists($configPath) && $IS_STAGING && file_exists(__DIR__ . '/../../api/config.php')) $configPath = __DIR__ . '/../../api/config.php';
if (!file_exists($configPath)) fail(500, 'Falta configurar api/config.php en el servidor');
$config = require $configPath;
$sent = (string)($_SERVER['HTTP_X_ADMIN_TOKEN'] ?? '');
$real = (string)($config['admin_token'] ?? '');
if ($real === '' || $real === 'CAMBIA-ESTA-CLAVE-POR-UNA-LARGA-Y-UNICA' || !hash_equals($real, $sent)) fail(401, 'Clave de administrador incorrecta');

if (!is_dir($DIR . '/history') && !mkdir($DIR . '/history', 0755, true)) fail(500, 'No se pudo crear data/world/');
$action = $_POST['action'] ?? '';

function write_atomic($path, $data) {
    $tmp = $path . '.tmp';
    if (file_put_contents($tmp, $data) === false || !rename($tmp, $path)) fail(500, 'No se pudo escribir en el servidor (permisos de data/)');
}

if ($action === 'save') {
    // El cuerpo viaja como archivo (Blob) para no chocar con el límite de
    // ModSecurity en peticiones sin archivo (ver api/save.php).
    if (!isset($_FILES['payload']) || !is_uploaded_file($_FILES['payload']['tmp_name'])) fail(400, 'Falta el contenido');
    $raw = file_get_contents($_FILES['payload']['tmp_name']);
    if (strlen($raw) > 20 * 1024 * 1024) fail(413, 'Demasiado grande');
    $data = json_decode($raw, true);
    if (!is_array($data) || ($data['format'] ?? '') !== 'medialuna-world-objects' || !isset($data['objects']) || !is_array($data['objects'])) fail(400, 'Formato inválido');
    foreach ($data['objects'] as $i => $o) {
        if (!is_array($o) || !is_string($o['id'] ?? null) || !is_string($o['type'] ?? null) || !is_array($o['position'] ?? null) || count($o['position']) !== 3) fail(400, "Objeto $i inválido");
    }
    $data['savedAt'] = date('c');
    write_atomic(doc_path('draft'), json_encode($data, JSON_UNESCAPED_UNICODE));
    echo json_encode(['ok' => true, 'savedAt' => $data['savedAt'], 'objects' => count($data['objects'])]);
    exit;
}

if ($action === 'publish') {
    $draft = doc_path('draft');
    if (!file_exists($draft)) fail(400, 'No hay borrador para publicar');
    $data = json_decode(file_get_contents($draft), true);
    $data['publishedAt'] = date('c');
    $json = json_encode($data, JSON_UNESCAPED_UNICODE);
    $stamp = date('Ymd-His');
    write_atomic($DIR . "/history/published-$stamp.json", $json);
    write_atomic(doc_path('published'), $json);
    // Se conservan las últimas 60 versiones publicadas.
    $all = glob($DIR . '/history/published-*.json') ?: [];
    sort($all);
    foreach (array_slice($all, 0, max(0, count($all) - 60)) as $old) @unlink($old);
    echo json_encode(['ok' => true, 'publishedAt' => $data['publishedAt'], 'version' => $stamp]);
    exit;
}

if ($action === 'restore') {
    $v = (string)($_POST['version'] ?? '');
    if (!preg_match('/^\d{8}-\d{6}$/', $v)) fail(400, 'Versión inválida');
    $src = $DIR . "/history/published-$v.json";
    if (!file_exists($src)) fail(404, 'Versión no encontrada');
    write_atomic(doc_path('draft'), file_get_contents($src));
    echo json_encode(['ok' => true, 'restored' => $v]);
    exit;
}
fail(400, 'Acción desconocida');
