<?php

include_once __DIR__ . "/../../../../utils/function/database.php";

$result_status = false;
$result_error  = null;
$result_data   = null;
$result_anos   = [];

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
    'anos_leitura' => $result_anos,
], JSON_UNESCAPED_UNICODE);

function GetMethod() {
    global $result_status, $result_error, $result_data, $result_anos;

    $apenasAtivos = isset($_GET['ativos']) ? (int)$_GET['ativos'] : 0;

    // Quais leituras entram na contagem de "livros_lidos":
    //   (vazio)  → só as concluídas no ano do próprio desafio (padrão)
    //   'todos'  → concluídas em qualquer ano
    //   'AAAA'   → só as concluídas naquele ano
    $anoLeitura = trim($_GET['ano_leitura'] ?? '');
    if ($anoLeitura === 'todos') {
        $condAno = '1 = 1';
    } elseif (preg_match('/^\d{4}$/', $anoLeitura)) {
        $condAno = 'YEAR(lx.data_fim) = ' . (int)$anoLeitura;
    } else {
        $condAno = '(d.ano IS NULL OR YEAR(lx.data_fim) = d.ano)';
    }

    $sql = "
        SELECT
            d.id,
            d.tematica,
            d.descricao,
            d.ano,
            d.meta_livros,
            d.situacao,
            d.data_inicio,
            d.data_fim,
            d.criado_em,
            d.bAtivo,
            -- Conta lidos via Desafio50Antes50 (pelo Leituras)
            COALESCE((
                SELECT COUNT(DISTINCT d50.titulo)
                FROM [Biblioteca].[dbo].[Desafio50Antes50] d50
                WHERE d50.tematica = d.tematica
                  AND EXISTS (
                      SELECT 1 FROM [Biblioteca].[dbo].[Leituras] lx
                      WHERE lx.titulo = d50.titulo
                        AND lx.data_fim IS NOT NULL
                        AND {$condAno}
                  )
            ), 0)
            +
            -- Conta lidos via DesafioPrompts (pelo Leituras ou pelo status da tabela)
            COALESCE((
                SELECT COUNT(DISTINCT dp.titulo)
                FROM [Biblioteca].[dbo].[DesafioPrompts] dp
                WHERE dp.tematica = d.tematica
                  AND (
                      EXISTS (
                          SELECT 1 FROM [Biblioteca].[dbo].[Leituras] lx
                          WHERE lx.titulo = dp.titulo
                            AND lx.data_fim IS NOT NULL
                      )
                      OR dp.status = 'Lido'
                  )
            ), 0)
            +
            -- Conta lidos via Romance_Vencedor_Jabuti
            CASE WHEN d.tematica = N'Ganhador - Romance - Jabuti' THEN COALESCE((
                SELECT COUNT(DISTINCT rj.Obra)
                FROM [Biblioteca].[dbo].[Romance_Vencedor_Jabuti] rj
                WHERE EXISTS (
                      SELECT 1 FROM [Biblioteca].[dbo].[Leituras] lx
                      WHERE lx.titulo = rj.Obra
                        AND lx.data_fim IS NOT NULL
                        AND {$condAno}
                  )
            ), 0) ELSE 0 END
            +
            -- Conta lidos via DesafioSignos: 1 por signo (cada signo é uma meta)
            CASE WHEN d.tematica = N'Desafio 2027 - Signos' THEN COALESCE((
                SELECT COUNT(DISTINCT ds.Signo)
                FROM [Biblioteca].[dbo].[DesafioSignos] ds
                WHERE EXISTS (
                      SELECT 1 FROM [Biblioteca].[dbo].[Leituras] lx
                      WHERE lx.titulo = ds.Titulo
                        AND lx.data_fim IS NOT NULL
                        AND {$condAno}
                  )
            ), 0) ELSE 0 END
            +
            -- Conta lidos via GanhadoresNobelLiteratura: 1 por laureado
            -- (um laureado pode ter várias linhas, uma por livro)
            CASE WHEN d.tematica = N'Premio Nobel de Literatura' THEN COALESCE((
                SELECT COUNT(DISTINCT gn.Laureado)
                FROM [Biblioteca].[dbo].[GanhadoresNobelLiteratura] gn
                WHERE NULLIF(LTRIM(RTRIM(gn.[Título])), N'') IS NOT NULL
                  AND EXISTS (
                      SELECT 1 FROM [Biblioteca].[dbo].[Leituras] lx
                      WHERE lx.titulo = gn.[Título]
                        AND lx.data_fim IS NOT NULL
                        AND {$condAno}
                  )
            ), 0) ELSE 0 END
            +
            -- Conta lidos via LeiturasClubinho
            CASE WHEN d.tematica = N'Clubinho Paloma Lima' THEN COALESCE((
                SELECT COUNT(DISTINCT lc.Livro)
                FROM [Biblioteca].[dbo].[LeiturasClubinho] lc
                WHERE EXISTS (
                      SELECT 1 FROM [Biblioteca].[dbo].[Leituras] lx
                      WHERE lx.titulo = lc.Livro
                        AND lx.data_fim IS NOT NULL
                        AND {$condAno}
                  )
            ), 0) ELSE 0 END
            AS livros_lidos
        FROM [Biblioteca].[dbo].[ListaDesafios] d
        WHERE (:filtroAtivo = 0 OR d.bAtivo = 1)
        ORDER BY
            CASE d.situacao
                WHEN 'Em andamento' THEN 1
                WHEN 'Pausado'      THEN 2
                ELSE 3
            END,
            d.ano DESC,
            d.tematica ASC
    ";

    try {
        $db            = new DataBase();
        $result_data   = $db->GetMany($sql, [':filtroAtivo' => $apenasAtivos]);
        $result_status = true;

        // Anos com leituras concluídas, para o filtro "Leituras de"
        $anos = $db->GetMany("
            SELECT DISTINCT YEAR(data_fim) AS ano
            FROM [Biblioteca].[dbo].[Leituras]
            WHERE data_fim IS NOT NULL
            ORDER BY ano DESC
        ");
        $result_anos = array_map(fn($r) => (string)$r['ano'], $anos ?: []);
    } catch (Exception $e) {
        $result_error = 'Erro ao listar desafios: ' . $e->getMessage();
    }
}
