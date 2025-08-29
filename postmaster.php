<?php
session_start();

header('Content-Type: application/json');

// Генерация CSRF-токена
function generate_csrf_token() {
    if (empty($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(24));
    }
    return $_SESSION['csrf_token'];
}

// Проверка User-Agent
function check_user_agent() {
    return isset($_SERVER['HTTP_USER_AGENT']) && !empty(trim($_SERVER['HTTP_USER_AGENT']));
}

// Проверка honeypot
function check_honeypot() {
    return empty($_POST['honeypot']);
}

// Ограничение частоты запросов
function rate_limit() {
    $ip = $_SERVER['REMOTE_ADDR'];
    $time = time();
    $limit = 5; // Максимум 5 запросов
    $window = 60; // за 60 секунд

    if (!isset($_SESSION['requests'])) {
        $_SESSION['requests'] = [];
    }

    $_SESSION['requests'] = array_filter($_SESSION['requests'], function($request) use ($time, $window) {
        return ($time - $request['time']) < $window;
    });

    if (count($_SESSION['requests']) >= $limit) {
        return false;
    }

    $_SESSION['requests'][] = ['ip' => $ip, 'time' => $time];
    return true;
}

// Отправка письма
function send_email($name, $tel, $descr) {
    $to = 'administrator@yandex.ru'; //почта для получения заявок
    $subject = '=?UTF-8?B?' . base64_encode('Заказ обратного звонка с сайта sitename.ru') . '?=';

    // HTML-сообщение
    $message = <<<HTML
<!DOCTYPE html>
<html lang="ru">
<head>
    <meta charset="UTF-8">

</head>
<body>
        <div>Посетитель сайта Sitename.ru нажал кнопку Заказать звонок. Его данные:</div>
        <div><b>Имя:</b> $name</div>
        <div><b>Телефон:</b> <a href='tel:$tel'>$tel</a></div>
        <div><b>Комментарий:</b> $descr</div>
</body>
</html>
HTML;

    // Заголовки
    $headers = "From: <noreply@site.ru\r\n"; //имя почты/сайта с которой отправляется заявка
    $headers .= "Reply-To: noreply@site.ru\r\n"; //имя почты/сайта с которой отправляется заявка
    $headers .= "Sender: noreply@site.ru\r\n"; //имя почты/сайта с которой отправляется заявка
    $headers .= "Bcc: copy1@mail.ru\r\n"; //почта-1 для копии заявки
    $headers .= "Bcc: copy2@gmail.com\r\n"; //почта-2 для копии заявки
    $headers .= "MIME-Version: 1.0\r\n";
    $headers .= "Content-Type: text/html; charset=UTF-8\r\n";
    $headers .= "X-Mailer: PHP/" . phpversion();

    // Отправка письма
    $result = mail($to, $subject, $message, $headers);

    // Логирование ошибок
    if (!$result) {
        $error = error_get_last();
        error_log("Ошибка отправки письма: " . ($error['message'] ?? 'Неизвестная ошибка'), 0);
    }

    return $result;
}

// Обработка запросов
$action = isset($_GET['action']) ? $_GET['action'] : (isset($_POST['action']) ? $_POST['action'] : '');

if ($_SERVER['REQUEST_METHOD'] === 'GET' && $action === 'get_csrf_token') {
    echo json_encode(['csrf_token' => generate_csrf_token()]);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST' && $action === 'callme') {
    // Проверка CSRF-токена
    if (!isset($_POST['csrf_token']) || $_POST['csrf_token'] !== $_SESSION['csrf_token']) {
        http_response_code(403);
        echo json_encode(['error' => 'Invalid CSRF token']);
        exit;
    }

    // Проверка User-Agent
    if (!check_user_agent()) {
        http_response_code(403);
        echo json_encode(['error' => 'Invalid User-Agent']);
        exit;
    }

    // Проверка honeypot
    if (!check_honeypot()) {
        http_response_code(403);
        echo json_encode(['error' => 'Bot detected']);
        exit;
    }

    // Проверка ограничения частоты
    if (!rate_limit()) {
        http_response_code(429);
        echo json_encode(['error' => 'Too many requests']);
        exit;
    }

    // Проверка данных формы
    $name = isset($_POST['name']) ? trim($_POST['name']) : '';
    $tel = isset($_POST['tel']) ? trim($_POST['tel']) : '';
    $descr = isset($_POST['descr']) ? trim($_POST['descr']) : '';

    if (empty($name) || empty($tel)) {
        http_response_code(400);
        echo json_encode(['error' => 'Name and phone are required']);
        exit;
    }

    // Отправка письма
    if (send_email($name, $tel, $descr)) {
        http_response_code(200);
        echo json_encode(['success' => 'Message sent']);
    } else {
        http_response_code(500);
        echo json_encode(['error' => 'Failed to send email']);
    }
    exit;
}

http_response_code(400);
echo json_encode(['error' => 'Invalid request']);
?>