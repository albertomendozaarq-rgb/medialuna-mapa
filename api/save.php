<?php
/**
 * api/save.php -- guarda el progreso editorial del mapa (rutas dibujadas en
 * "Caminos", pintura de terreno, símbolos/números colocados con su ficha)
 * del editor WebGL en data/project-state.json, del lado del servidor.
 *
 * Requiere la clave de administrador en el encabezado X-Admin-Token,
 * definida en api/config.php (que NO se sube a git -- ver
 * api/config.example.php). Sin esa clave, cualquiera podría reescribir el
 * mapa de todos los visitantes.
 */

header('Content-Type: application/json; charset=utf-8');

// Sitio de pruebas (carpeta /beta/ con un archivo STAGING en su raíz): si
// todavía no tiene datos propios, LEE los del sitio principal para mostrar
// el mapa real. Nunca escribe en ellos: lo que se guarda en pruebas queda en
// beta/data/. También usa la clave de administrador del sitio principal si
// la carpeta de pruebas no tiene su propio api/config.php.
$IS_STAGING = file_exists(__DIR__ . '/../STAGING');
function ml_read_path($relative) {
    global $IS_STAGING;
    $local = __DIR__ . '/../' . $relative;
    if (file_exists($local) || !$IS_STAGING) return $local;
    $parent = __DIR__ . '/../../' . $relative;
    return file_exists($parent) ? $parent : $local;
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (isset($_GET['modules'])) {
        $manifestPath = ml_read_path('data/modules.json');
        header('Cache-Control: no-store, max-age=0');
        if (!file_exists($manifestPath)) { echo json_encode(['version' => 1, 'modules' => []]); exit; }
        readfile($manifestPath);
        exit;
    }
    if (isset($_GET['thumbnail'])) {
        $id = (string)$_GET['thumbnail'];
        if (!preg_match('/^mod:[a-f0-9]{24}$/', $id)) { http_response_code(400); exit; }
        $file = ml_read_path('data/modules/' . substr($id, 4) . '.webp');
        if (!is_file($file)) { http_response_code(404); exit; }
        header('Content-Type: image/webp');
        header('Cache-Control: public, max-age=3600');
        readfile($file);
        exit;
    }
    if (isset($_GET['module'])) {
        $id = (string)$_GET['module'];
        if (!preg_match('/^mod:[a-z0-9_-]{1,80}$/', $id)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Identificador de módulo inválido']); exit; }
        $file = ml_read_path('data/modules/' . substr($id, 4) . '.glb');
        if (!file_exists($file)) { http_response_code(404); echo json_encode(['ok' => false, 'error' => 'Módulo no encontrado']); exit; }
        header('Content-Type: model/gltf-binary');
        header('Content-Length: ' . filesize($file));
        header('Cache-Control: no-cache, must-revalidate');
        readfile($file);
        exit;
    }
    // Formato v5: cada máscara de suelo es un binario aparte. La revisión va
    // en la URL, así que el navegador puede guardarla en caché sin riesgo.
    if (isset($_GET['mask'])) {
        $k = (string)$_GET['mask'];
        $rev = (string)($_GET['rev'] ?? '');
        if (!in_array($k, ['a', 'b', 'c'], true) || !preg_match('/^[0-9a-f]{8,40}$/', $rev)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Máscara inválida']); exit; }
        $file = ml_read_path('data/masks/' . $rev . '-' . $k . '.mask');
        if (!file_exists($file)) { http_response_code(404); echo json_encode(['ok' => false, 'error' => 'Máscara no encontrada']); exit; }
        header('Content-Type: application/octet-stream');
        header('Content-Length: ' . filesize($file));
        header('Cache-Control: public, max-age=31536000, immutable');
        readfile($file);
        exit;
    }
    $state = __DIR__ . '/../data/project-state.json';
    $seed = __DIR__ . '/../data/project-seed.json';
    $parentState = $IS_STAGING ? __DIR__ . '/../../data/project-state.json' : null;
    $source = file_exists($state) ? $state : ($parentState && file_exists($parentState) ? $parentState : $seed);
    if (!file_exists($source)) { http_response_code(404); echo json_encode(['ok' => false, 'error' => 'Todavía no hay un avance publicado']); exit; }
    header('Cache-Control: no-store, max-age=0');
    header('Vary: Accept-Encoding');
    $raw = file_get_contents($source);
    $acceptsGzip = strpos($_SERVER['HTTP_ACCEPT_ENCODING'] ?? '', 'gzip') !== false;
    if ($raw !== false && $acceptsGzip && function_exists('gzencode')) {
        $compressed = gzencode($raw, 6);
        if ($compressed !== false) {
            header('Content-Encoding: gzip');
            header('Content-Length: ' . strlen($compressed));
            echo $compressed;
            exit;
        }
    }
    if ($raw !== false) echo $raw; else readfile($source);
    exit;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Método no permitido']);
    exit;
}

$configPath = __DIR__ . '/config.php';
if (!file_exists($configPath) && $IS_STAGING && file_exists(__DIR__ . '/../../api/config.php')) $configPath = __DIR__ . '/../../api/config.php';
if (!file_exists($configPath)) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'Falta configurar api/config.php en el servidor']);
    exit;
}
$config = require $configPath;

$sentToken = $_SERVER['HTTP_X_ADMIN_TOKEN'] ?? '';
$realToken = (string)($config['admin_token'] ?? '');
if ($realToken === '' || $realToken === 'CAMBIA-ESTA-CLAVE-POR-UNA-LARGA-Y-UNICA' || !hash_equals($realToken, (string)$sentToken)) {
    http_response_code(401);
    echo json_encode(['ok' => false, 'error' => 'Clave de administrador incorrecta o no configurada']);
    exit;
}

if (isset($_GET['auth'])) {
    echo json_encode(['ok' => true]);
    exit;
}

// Publica un GLB de forma independiente al JSON del mapa. Así una copia del
// objeto sólo guarda su id y cualquier dispositivo puede descargar la malla.
if (isset($_GET['module'])) {
    if (!isset($_FILES['glb'], $_FILES['meta'])) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'Faltan el GLB o su ficha']);
        exit;
    }
    if ($_FILES['glb']['error'] !== UPLOAD_ERR_OK || $_FILES['meta']['error'] !== UPLOAD_ERR_OK) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'El servidor rechazó la carga; revisa upload_max_filesize y post_max_size']);
        exit;
    }
    $size = (int)$_FILES['glb']['size'];
    if ($size < 20 || $size > 80 * 1024 * 1024) {
        http_response_code(413);
        echo json_encode(['ok' => false, 'error' => 'El GLB debe pesar entre 20 bytes y 80 MB']);
        exit;
    }
    $meta = json_decode((string)file_get_contents($_FILES['meta']['tmp_name']), true);
    $categories = ['decor', 'buildings', 'animals', 'people', 'vehicles', 'ranch', 'plants'];
    if (!is_array($meta) || !preg_match('/^mod:[a-z0-9_-]{1,80}$/', (string)($meta['id'] ?? '')) ||
        !is_string($meta['name'] ?? null) || trim($meta['name']) === '' || strlen($meta['name']) > 80 ||
        !in_array($meta['category'] ?? '', $categories, true) || !is_numeric($meta['height'] ?? null) ||
        $meta['height'] < .05 || $meta['height'] > 100 || !is_numeric($meta['yaw'] ?? 0)) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'Ficha de módulo inválida']);
        exit;
    }
    foreach (['folder', 'layer'] as $field) {
        if (isset($meta[$field]) && (!is_string($meta[$field]) || strlen($meta[$field]) > 120 || preg_match('/[\x00-\x1F\x7F]/', $meta[$field]))) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Carpeta o capa inválida']);
            exit;
        }
    }
    $tmp = $_FILES['glb']['tmp_name'];
    $header = file_get_contents($tmp, false, null, 0, 12);
    if ($header === false || strlen($header) !== 12 || substr($header, 0, 4) !== "glTF" || unpack('V', substr($header, 4, 4))[1] !== 2 || unpack('V', substr($header, 8, 4))[1] !== $size) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'El archivo no es un GLB 2 válido']);
        exit;
    }
    $hash = hash_file('sha256', $tmp);
    $expectedId = 'mod:' . substr($hash, 0, 24);
    if (!hash_equals($expectedId, $meta['id'])) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'El identificador no coincide con el contenido del GLB']);
        exit;
    }
    $dataDir = realpath(__DIR__ . '/../data');
    if ($dataDir === false) { http_response_code(500); echo json_encode(['ok' => false, 'error' => 'No existe la carpeta data/']); exit; }
    $moduleDir = $dataDir . '/modules';
    if (!is_dir($moduleDir) && !mkdir($moduleDir, 0755, true)) { http_response_code(500); echo json_encode(['ok' => false, 'error' => 'No se pudo crear la biblioteca de módulos']); exit; }
    $target = $moduleDir . '/' . substr($meta['id'], 4) . '.glb';
    if (!file_exists($target) && !move_uploaded_file($tmp, $target)) { http_response_code(500); echo json_encode(['ok' => false, 'error' => 'No se pudo guardar el GLB en el servidor']); exit; }
    $hasThumbnail = false;
    $thumb = $_FILES['thumbnail'] ?? null;
    if ($thumb && $thumb['error'] === UPLOAD_ERR_OK && $thumb['size'] <= 256 * 1024) {
        $image = @getimagesize($thumb['tmp_name']);
        if ($image && $image[0] === 320 && $image[1] === 200 && $image[2] === IMAGETYPE_WEBP) {
            $thumbPath = $moduleDir . '/' . substr($meta['id'], 4) . '.webp';
            $hasThumbnail = is_file($thumbPath) || move_uploaded_file($thumb['tmp_name'], $thumbPath);
        }
    }
    $manifestPath = $dataDir . '/modules.json';
    $lock = fopen($manifestPath . '.lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) {
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => 'No se pudo bloquear el catálogo de módulos']);
        exit;
    }
    $manifest = ['version' => 1, 'modules' => []];
    $manifestSource = file_exists($manifestPath) ? $manifestPath : ml_read_path('data/modules.json');
    if (file_exists($manifestSource)) {
        $existing = json_decode((string)file_get_contents($manifestSource), true);
        if (is_array($existing) && isset($existing['modules']) && is_array($existing['modules'])) $manifest = $existing;
    }
    $record = ['id' => $meta['id'], 'name' => trim($meta['name']), 'category' => $meta['category'], 'height' => (float)$meta['height'], 'yaw' => (float)($meta['yaw'] ?? 0), 'bytes' => $size];
    foreach (['folder', 'layer'] as $field) {
        if (!empty($meta[$field])) $record[$field] = trim($meta[$field]);
    }
    if ($hasThumbnail) $record['thumbnail'] = true;
    $updated = false;
    foreach ($manifest['modules'] as $i => $module) {
        if (($module['id'] ?? '') !== $record['id']) continue;
        $record = array_replace($module, $record);
        $manifest['modules'][$i] = $record;
        $updated = true;
        break;
    }
    if (!$updated) $manifest['modules'][] = $record;
    $manifestTmp = $manifestPath . '.tmp';
    if (file_put_contents($manifestTmp, json_encode($manifest, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT)) === false || !rename($manifestTmp, $manifestPath)) {
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => 'El GLB llegó, pero no se pudo actualizar su catálogo']);
        exit;
    }
    flock($lock, LOCK_UN);
    fclose($lock);
    echo json_encode(['ok' => true, 'id' => $record['id'], 'bytes' => $size, 'thumbnail' => $record['thumbnail'] ?? false, 'updatedAt' => date('c')]);
    exit;
}

// El cuerpo viaja como multipart/form-data (campo "payload", un Blob JSON)
// en vez de JSON crudo en el body: el firewall del hosting (ModSecurity)
// aplica un límite muy bajo (~1 MB, SecRequestBodyNoFilesLimit) a peticiones
// sin archivos, pero las máscaras pintadas ya superan eso con facilidad.
// Empaquetar el JSON como un archivo adjunto evita ese límite porque entra
// por la regla de peticiones CON archivos, mucho más permisiva.
// Se mantiene el fallback a php://input por compatibilidad con llamadas
// directas (pruebas, scripts) que sí manden el JSON crudo.
if (isset($_FILES['payload']) && is_uploaded_file($_FILES['payload']['tmp_name'])) {
    $raw = file_get_contents($_FILES['payload']['tmp_name']);
} else {
    $raw = file_get_contents('php://input');
}
if ($raw === false || strlen($raw) === 0) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'Sin datos en la petición']);
    exit;
}
if (strlen($raw) > 30 * 1024 * 1024) {
    http_response_code(413);
    echo json_encode(['ok' => false, 'error' => 'Los datos enviados son demasiado grandes']);
    exit;
}

$data = json_decode($raw, true);
if (!is_array($data)) {
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => 'JSON inválido']);
    exit;
}

// ---------------------------------------------------------------------
// Formato v5: el JSON llega sin máscaras y cada máscara no vacía llega como
// archivo binario (mask_a, mask_b, mask_c), comprimido con gzip o sin
// comprimir. Se guardan en data/masks/<revisión>-<k>.mask y el JSON sólo
// guarda la referencia. Se conservan las máscaras del respaldo anterior.
// ---------------------------------------------------------------------
if (($data['version'] ?? null) === 5) {
    $MASK_BYTES = 1024 * 1024 * 4; // RES 1024 × RGBA
    foreach (['masks', 'objects', 'camera', 'target', 'nextId'] as $key) {
        if (!array_key_exists($key, $data)) { http_response_code(400); echo json_encode(['ok' => false, 'error' => "Falta el campo '$key'"]); exit; }
    }
    if (!is_array($data['masks'])) { http_response_code(400); echo json_encode(['ok' => false, 'error' => 'Referencia de máscaras inválida']); exit; }
    $dataDir = realpath(__DIR__ . '/../data');
    if ($dataDir === false) { http_response_code(500); echo json_encode(['ok' => false, 'error' => 'No existe la carpeta data/ en el servidor']); exit; }
    $maskDir = $dataDir . '/masks';
    if (!is_dir($maskDir) && !mkdir($maskDir, 0755, true)) { http_response_code(500); echo json_encode(['ok' => false, 'error' => 'No se pudo crear data/masks/']); exit; }
    $rev = date('YmdHis') . bin2hex(random_bytes(4));
    $refs = ['rev' => $rev];
    $written = [];
    foreach (['a', 'b', 'c'] as $k) {
        $spec = $data['masks'][$k] ?? null;
        if ($spec === null) { $refs[$k] = null; continue; }
        $encoding = is_array($spec) ? ($spec['encoding'] ?? '') : '';
        $upload = $_FILES['mask_' . $k] ?? null;
        if (!in_array($encoding, ['gzip', 'raw'], true) || !$upload || $upload['error'] !== UPLOAD_ERR_OK || !is_uploaded_file($upload['tmp_name'])) {
            foreach ($written as $f) @unlink($f);
            http_response_code(400); echo json_encode(['ok' => false, 'error' => "Falta o es inválida la máscara $k"]); exit;
        }
        $bin = file_get_contents($upload['tmp_name']);
        $plain = $encoding === 'gzip' ? @gzdecode($bin, $MASK_BYTES + 1) : $bin;
        if ($plain === false || strlen($plain) !== $MASK_BYTES) {
            foreach ($written as $f) @unlink($f);
            http_response_code(400); echo json_encode(['ok' => false, 'error' => "La máscara $k no tiene el tamaño esperado"]); exit;
        }
        $target = $maskDir . '/' . $rev . '-' . $k . '.mask';
        if (!move_uploaded_file($upload['tmp_name'], $target)) {
            foreach ($written as $f) @unlink($f);
            http_response_code(500); echo json_encode(['ok' => false, 'error' => 'No se pudo guardar una máscara (revisa permisos de data/)']); exit;
        }
        $written[] = $target;
        $refs[$k] = ['encoding' => $encoding, 'length' => $MASK_BYTES, 'bytes' => strlen($bin)];
    }
    $data['masks'] = $refs;
    unset($data['a'], $data['b'], $data['c']);
    $statePath = $dataDir . '/project-state.json';
    $backupPath = $dataDir . '/project-state.backup.json';
    if (file_exists($statePath)) @copy($statePath, $backupPath);
    $data['updatedAt'] = date('c');
    $tmpPath = $statePath . '.tmp';
    if (file_put_contents($tmpPath, json_encode($data, JSON_UNESCAPED_UNICODE)) === false || !rename($tmpPath, $statePath)) {
        foreach ($written as $f) @unlink($f);
        http_response_code(500); echo json_encode(['ok' => false, 'error' => 'No se pudo escribir en el servidor (revisa permisos de data/)']); exit;
    }
    // Limpieza: se conservan las máscaras del estado actual y del respaldo.
    $keep = [$rev => true];
    $backup = file_exists($backupPath) ? json_decode((string)file_get_contents($backupPath), true) : null;
    if (is_array($backup) && isset($backup['masks']['rev'])) $keep[(string)$backup['masks']['rev']] = true;
    foreach (glob($maskDir . '/*.mask') ?: [] as $f) {
        $fileRev = explode('-', basename($f))[0];
        if (!isset($keep[$fileRev])) @unlink($f);
    }
    echo json_encode(['ok' => true, 'updatedAt' => $data['updatedAt'], 'format' => 5, 'rev' => $rev]);
    exit;
}

foreach (['version', 'a', 'b', 'c', 'objects', 'camera', 'target', 'nextId'] as $key) {
    if (!array_key_exists($key, $data)) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => "Falta el campo '$key'"]);
        exit;
    }
}

$dataDir = realpath(__DIR__ . '/../data');
if ($dataDir === false) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'No existe la carpeta data/ en el servidor']);
    exit;
}

$statePath = $dataDir . '/project-state.json';
$backupPath = $dataDir . '/project-state.backup.json';

// Respaldo de la versión anterior antes de sobrescribir -- permite volver
// atrás a mano (renombrando state.backup.json a state.json) si algo sale mal.
if (file_exists($statePath)) {
    @copy($statePath, $backupPath);
}

$data['updatedAt'] = date('c');

$tmpPath = $statePath . '.tmp';
$written = file_put_contents($tmpPath, json_encode($data, JSON_UNESCAPED_UNICODE));
if ($written === false) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'No se pudo escribir en el servidor (revisa permisos de data/)']);
    exit;
}
rename($tmpPath, $statePath); // escritura atómica -- nunca deja el archivo a medio escribir

echo json_encode(['ok' => true, 'updatedAt' => $data['updatedAt']]);
