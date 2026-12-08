<?php

include_once __DIR__ . "/../../../../utils/function/database.php";
include_once __DIR__ . "/../../../../utils/function/leituras_unicas.php";

$result_status = false;
$result_error  = null;
$result_data   = null;

switch ($_SERVER['REQUEST_METHOD']) {
    case 'GET':
        GetMethod();
        break;
    default:
        http_response_code(405);
        $result_error = 'Method Not Allowed';
        break;
}

header('Content-Type: application/json');
echo json_encode([
    'status' => $result_status,
    'error'  => $result_error,
    'data'   => $result_data,
]);

function GetMethod() {
    global $result_status, $result_error, $result_data;

    $ano = trim($_GET['ano'] ?? '');

    if (empty($ano) || !preg_match('/^\d{4}$/', $ano)) {
        $result_error = 'Parâmetro "ano" inválido (formato esperado: YYYY).';
        return;
    }

    // Mesmo título + mesmo autor no mesmo ano (ex.: físico e ebook) conta como UMA leitura
    // (ver utils/function/leituras_unicas.php).
    // A natureza vem de um único registro de Livros (OUTER APPLY TOP 1) para não duplicar linhas
    // quando o livro está cadastrado mais de uma vez (ex.: "Compra kindle" e "Estante").
    $sql = "
    SELECT
        l.id,
        l.titulo,
        l.autor,
        lv.natureza,
        l.tipo_leitura,
        l.paginas,
        l.avaliacao,
        l.data_inicio,
        l.data_fim,
        DATEDIFF(day, l.data_inicio, l.data_fim) AS tempo_dias
    FROM " . sqlLeiturasUnicas() . " AS l
    OUTER APPLY (
        SELECT TOP 1 lv2.natureza
        FROM [Biblioteca].[dbo].[Livros] lv2
        WHERE LOWER(LTRIM(RTRIM(lv2.titulo))) = LOWER(LTRIM(RTRIM(l.titulo)))
        ORDER BY
            CASE WHEN LOWER(LTRIM(RTRIM(ISNULL(lv2.autor, '')))) = LOWER(LTRIM(RTRIM(ISNULL(l.autor, '')))) THEN 0 ELSE 1 END,
            CASE WHEN UPPER(lv2.natureza) = 'TAG' THEN 0 ELSE 1 END,
            lv2.id
    ) lv
    WHERE YEAR(l.data_fim) = :ano
    ORDER BY l.data_fim ASC
";
    try {
        $db            = new DataBase();
        $result_data   = $db->GetMany($sql, [':ano' => (int)$ano]);
        $result_status = true;
    } catch (Exception $e) {
        $result_error = 'Erro ao carregar leituras do ano: ' . $e->getMessage();
    }
}
