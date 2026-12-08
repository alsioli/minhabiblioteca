<?php

/*
 * Lista dos desafios de prêmios literários (laureados, não livros).
 * Hoje: GanhadoresNobelLiteratura → "Premio Nobel de Literatura".
 * Os campos do livro (Autor, Título, Tema, Páginas) podem estar vazios;
 * quando o título é preenchido, o status vem de [Leituras].
 */

include_once __DIR__ . "/../../../../utils/function/database.php";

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
], JSON_UNESCAPED_UNICODE);

function GetMethod() {
    global $result_status, $result_error, $result_data;

    $sql = "
        WITH lt AS (
            SELECT l.titulo, MIN(l.data_fim) AS data_fim
            FROM [Biblioteca].[dbo].[Leituras] l
            GROUP BY l.titulo
        )
        SELECT
            N'Premio Nobel de Literatura'                   AS premio,
            gn.Id                                           AS id,
            gn.Ano                                          AS ano,
            gn.Laureado                                     AS laureado,
            gn.Pais                                         AS pais,
            gn.Genero                                       AS genero,
            gn.Observacao                                   AS observacao,
            NULLIF(LTRIM(RTRIM(gn.Autor)),    N'')          AS autor,
            NULLIF(LTRIM(RTRIM(gn.[Título])), N'')          AS titulo,
            NULLIF(LTRIM(RTRIM(gn.Tema)),     N'')          AS tema,
            gn.Paginas                                      AS paginas,
            CASE
                WHEN NULLIF(LTRIM(RTRIM(gn.[Título])), N'') IS NULL THEN NULL
                WHEN lt.data_fim IS NOT NULL THEN 'Lido'
                WHEN lt.titulo   IS NOT NULL THEN 'Lendo'
                ELSE ISNULL(gn.Status, 'Não Lido')       -- status vindo da tabela Livros
            END                                             AS status_leitura
        FROM [Biblioteca].[dbo].[GanhadoresNobelLiteratura] gn
        LEFT JOIN lt ON lt.titulo = gn.[Título]
        ORDER BY gn.Ano ASC, gn.Laureado ASC, gn.[Título] ASC;
    ";

    try {
        $db            = new DataBase();
        $result_data   = $db->GetMany($sql);
        $result_status = true;
    } catch (Exception $e) {
        $result_error = 'Erro ao listar prêmios: ' . $e->getMessage();
    }
}
