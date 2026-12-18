<?php

/*
 * Exportação de tabelas para Excel (botão "Exportar Excel" da página inicial).
 *
 *   GET ?acao=listar        → tabelas disponíveis [{tabela, rotulo, linhas}]
 *   GET ?tabela=<nome>      → {tabela, colunas:[{nome, tipo}], linhas:[[...], ...]}
 *
 * A lista vem do próprio banco (sys.tables), sem as cópias de backup
 * (nomes com "bkp" ou "backup"). Uma tabela só é lida se estiver nessa
 * lista, então o nome recebido nunca entra no SQL sem ter sido validado.
 * O Excel em si é montado no navegador (SheetJS).
 */

include_once __DIR__ . "/../../../utils/function/database.php";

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
], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);

// Nomes amigáveis no dropdown (tabelas fora daqui aparecem com o próprio nome)
function rotulosTabelas() {
    return [
        'Livros'                     => 'Livros (acervo físico)',
        'Leituras'                   => 'Leituras',
        'LeiturasEmAndamento'        => 'Leituras em andamento',
        'Autor'                      => 'Autores',
        'LivrosAutor'                => 'Lista por autor',
        'TBR_Mensal'                 => 'TBR mensal',
        'Quero_Ler_Logo'             => 'Quero ler logo',
        'FrasesFavoritas'            => 'Citações favoritas',
        'Resenhas'                   => 'Resenhas',
        'ImpressoesLeituras'         => 'Minhas impressões',
        'LivrosEmprestimos'          => 'Empréstimos',
        'CadastroLeiturasColetivas'  => 'Grupos de LC',
        'CronogramaLCs'              => 'Cronograma das LCs',
        'ListaDesafios'              => 'Desafios (cadastro)',
        'Desafios'                   => 'Desafios — nomes e natureza',
        'DesafiosLeitura'            => 'Desafios — leituras vinculadas',
        'Desafio50Antes50'           => 'Desafio 50 antes dos 50',
        'DesafioPrompts'             => 'Desafio Prompts',
        'DesafioSignos'              => 'Desafio Signos',
        'GanhadoresNobelLiteratura'  => 'Prêmio Nobel de Literatura',
        'LeiturasClubinho'           => 'Clubinho Paloma Lima',
        'Romance_Vencedor_Jabuti'    => 'Jabuti — Romance vencedor',
        'LivroAnoJabuti'             => 'Jabuti — Livro do ano',
        'LeiturasSKEELO'             => 'Skeelo',
        'LivrosAudible'              => 'Audible',
        'LivrosKindleUnlimited'      => 'Kindle Unlimited',
        'LivrosBiblion'              => 'Biblion',
        'LivrosMEC'                  => 'MEC',
        'LivrosScribd'               => 'Scribd',
        'King'                       => 'Stephen King',
        'ListaJoNesboTess'           => 'Jo Nesbø / Tess Gerritsen',
        'LocalLeitura'               => 'Locais de leitura',
    ];
}

function tabelasPermitidas($db) {
    $sql = "
        SELECT t.name AS tabela, SUM(p.rows) AS linhas
        FROM sys.tables t
        JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
        WHERE SCHEMA_NAME(t.schema_id) = 'dbo'
          AND t.is_ms_shipped = 0
          AND t.name NOT LIKE '%bkp%'
          AND t.name NOT LIKE '%backup%'
        GROUP BY t.name
    ";
    $rotulos = rotulosTabelas();
    $lista   = [];
    foreach ($db->GetMany($sql) as $r) {
        $lista[$r['tabela']] = [
            'tabela' => $r['tabela'],
            'rotulo' => $rotulos[$r['tabela']] ?? $r['tabela'],
            'linhas' => (int) $r['linhas'],
        ];
    }
    return $lista;   // a ordenação por rótulo é feita no navegador (localeCompare)
}

function GetMethod() {
    global $result_status, $result_error, $result_data;

    try {
        $db        = new DataBase();
        $permitidas = tabelasPermitidas($db);

        if (($_GET['acao'] ?? '') === 'listar') {
            $result_data   = array_values($permitidas);
            $result_status = true;
            return;
        }

        $tabela = trim($_GET['tabela'] ?? '');
        if ($tabela === '' || !isset($permitidas[$tabela])) {
            $result_error = 'Tabela inválida.';
            return;
        }

        // Colunas na ordem da tabela; binárias ficam de fora (não cabem no Excel)
        $cols = $db->GetMany("
            SELECT COLUMN_NAME AS nome, DATA_TYPE AS tipo
            FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_SCHEMA = 'dbo' AND TABLE_NAME = ?
              AND DATA_TYPE NOT IN ('binary', 'varbinary', 'image', 'timestamp', 'rowversion')
            ORDER BY ORDINAL_POSITION
        ", [$tabela]);

        if (!$cols) {
            $result_error = 'Tabela sem colunas exportáveis.';
            return;
        }

        $q       = fn($n) => '[' . str_replace(']', ']]', $n) . ']';
        $select  = implode(', ', array_map(fn($c) => $q($c['nome']), $cols));
        $stmt    = $db->getConnection()->query("SELECT $select FROM [dbo]." . $q($tabela));

        $result_data = [
            'tabela'  => $tabela,
            'rotulo'  => $permitidas[$tabela]['rotulo'],
            'colunas' => $cols,
            'linhas'  => $stmt->fetchAll(PDO::FETCH_NUM),
        ];
        $result_status = true;
    } catch (Exception $e) {
        $result_error = 'Erro ao exportar: ' . $e->getMessage();
    }
}
