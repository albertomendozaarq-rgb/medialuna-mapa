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
 *   GET  world.php?masks=draft|published   dónde están las máscaras de suelo
 *   GET  world.php?mask=draft&ch=a         máscara a|b|c|d (RGBA 1024², gzip)
 *   POST world.php  action=save_masks   archivos a, b, c, d opcional (gzip)   (clave)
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

function mask_path($doc, $ch) {
    global $DIR;
    return $DIR . '/masks/' . ($doc === 'draft' ? 'draft' : 'published') . "-$ch.rgba.gz";
}
function mask_doc($doc) {
    // El borrador cae al publicado; si no hay ninguno, null (el cliente usa el repositorio).
    if (file_exists(mask_path($doc, 'a'))) return $doc;
    if ($doc === 'draft' && file_exists(mask_path('published', 'a'))) return 'published';
    return null;
}
const MASK_BYTES = 1024 * 1024 * 4;

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    if (isset($_GET['mascot']) || isset($_GET['story_photo'])) {
        $storyPhoto = isset($_GET['story_photo']);
        $asset = $_GET[$storyPhoto ? 'story_photo' : 'mascot'];
        if (!is_string($asset) || !preg_match('/^[a-f0-9]{64}\.(gif|webp|png|jpg)$/', $asset)) fail(400, 'Imagen inválida');
        $file = $DIR . ($storyPhoto ? '/story-photos/' : '/mascots/') . $asset;
        if (!is_file($file)) fail(404, 'Imagen no encontrada');
        $extension = pathinfo($asset, PATHINFO_EXTENSION);
        header('Content-Type: image/' . ($extension === 'jpg' ? 'jpeg' : $extension));
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: public, max-age=31536000, immutable');
        readfile($file);
        exit;
    }

    if (isset($_GET['masks'])) {
        $doc = mask_doc($_GET['masks'] === 'draft' ? 'draft' : 'published');
        if (!$doc) fail(404, 'Sin máscaras en el servidor todavía');
        $t = filemtime(mask_path($doc, 'a'));
        $out = ['ok' => true, 'doc' => $doc];
        foreach (['a', 'b', 'c'] as $ch) $out[$ch] = "world.php?mask=$doc&ch=$ch&t=$t";
        if (is_file(mask_path($doc, 'd'))) $out['d'] = "world.php?mask=$doc&ch=d&t=" . filemtime(mask_path($doc, 'd'));
        echo json_encode($out);
        exit;
    }
    if (isset($_GET['mask'])) {
        $ch = $_GET['ch'] ?? '';
        if (!in_array($ch, ['a', 'b', 'c', 'd'], true)) fail(400, 'Canal inválido');
        $f = mask_path($_GET['mask'] === 'draft' ? 'draft' : 'published', $ch);
        if (!file_exists($f)) fail(404, 'No existe');
        header('Content-Type: application/octet-stream');
        header('Content-Length: ' . filesize($f));
        readfile($f);
        exit;
    }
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

if ($action === 'upload_mascot' || $action === 'upload_story_photo') {
    $image = $_FILES['image'] ?? null;
    if (!$image || $image['error'] !== UPLOAD_ERR_OK || $image['size'] > 8 * 1024 * 1024) fail(400, 'Carga una imagen de hasta 8 MiB');
    $tmp = $image['tmp_name'];
    $info = @getimagesize($tmp);
    $formats = [IMAGETYPE_GIF => 'gif', IMAGETYPE_WEBP => 'webp', IMAGETYPE_PNG => 'png', IMAGETYPE_JPEG => 'jpg'];
    if (!$info || !isset($formats[$info[2]]) || $info[0] > 4096 || $info[1] > 4096) fail(400, 'Formato o dimensiones de imagen inválidos');
    $asset = hash_file('sha256', $tmp) . '.' . $formats[$info[2]];
    $folder = $DIR . ($action === 'upload_story_photo' ? '/story-photos' : '/mascots');
    if (!is_dir($folder) && !mkdir($folder, 0755, true) && !is_dir($folder)) fail(500, 'No se pudo crear la galería');
    $file = $folder . '/' . $asset;
    if (!is_file($file) && !move_uploaded_file($tmp, $file)) fail(500, 'No se pudo guardar la imagen');
    echo json_encode(['ok' => true, 'asset' => $asset]);
    exit;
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

if ($action === 'save_masks') {
    if (!is_dir($DIR . '/masks') && !mkdir($DIR . '/masks', 0755, true)) fail(500, 'No se pudo crear data/world/masks/');
    $ok = [];
    foreach (['a', 'b', 'c', 'd'] as $ch) {
        if ($ch === 'd' && !isset($_FILES[$ch])) continue;
        if (!isset($_FILES[$ch]) || !is_uploaded_file($_FILES[$ch]['tmp_name'])) fail(400, "Falta la máscara $ch");
        $gz = file_get_contents($_FILES[$ch]['tmp_name']);
        if (strlen($gz) > 8 * 1024 * 1024) fail(413, 'Máscara demasiado grande');
        $raw = @gzdecode($gz);
        if ($raw === false || strlen($raw) !== MASK_BYTES) fail(400, "Máscara $ch inválida");
        $ok[$ch] = $gz;
    }
    foreach ($ok as $ch => $gz) write_atomic(mask_path('draft', $ch), $gz);
    echo json_encode(['ok' => true, 'savedAt' => date('c')]);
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
    // Suelos pintados: el borrador pasa a publicado (con copia en el historial).
    if (file_exists(mask_path('draft', 'a'))) {
        foreach (['a', 'b', 'c', 'd'] as $ch) {
            if ($ch === 'd' && !is_file(mask_path('draft', $ch))) { if (is_file(mask_path('published', $ch))) @unlink(mask_path('published', $ch)); continue; }
            $gz = file_get_contents(mask_path('draft', $ch));
            write_atomic($DIR . "/history/masks-$stamp-$ch.rgba.gz", $gz);
            write_atomic(mask_path('published', $ch), $gz);
        }
        // Se conservan las últimas 20 versiones de suelos.
        $m = glob($DIR . '/history/masks-*-a.rgba.gz') ?: [];
        sort($m);
        foreach (array_slice($m, 0, max(0, count($m) - 20)) as $old) {
            foreach (['a', 'b', 'c', 'd'] as $ch) @unlink(str_replace('-a.rgba.gz', "-$ch.rgba.gz", $old));
        }
    }
    echo json_encode(['ok' => true, 'publishedAt' => $data['publishedAt'], 'version' => $stamp]);
    exit;
}

if ($action === 'restore') {
    $v = (string)($_POST['version'] ?? '');
    if (!preg_match('/^\d{8}-\d{6}$/', $v)) fail(400, 'Versión inválida');
    $src = $DIR . "/history/published-$v.json";
    if (!file_exists($src)) fail(404, 'Versión no encontrada');
    write_atomic(doc_path('draft'), file_get_contents($src));
    if (file_exists($DIR . "/history/masks-$v-a.rgba.gz")) {
        foreach (['a', 'b', 'c', 'd'] as $ch) {
            $file = $DIR . "/history/masks-$v-$ch.rgba.gz";
            if ($ch === 'd' && !is_file($file)) { if (is_file(mask_path('draft', $ch))) @unlink(mask_path('draft', $ch)); continue; }
            write_atomic(mask_path('draft', $ch), file_get_contents($file));
        }
    }
    echo json_encode(['ok' => true, 'restored' => $v]);
    exit;
}
fail(400, 'Acción desconocida');
