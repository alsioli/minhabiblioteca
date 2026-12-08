<?php

include_once __DIR__ . "/../../../../utils/function/database.php";

$result_status = false;
$result_error  = null;
$result_data   = null;

switch ($_SERVER['REQUEST_METHOD']) {
    case 'POST':
        PostMethod();
        break;
    default:
        http_response_code(405);
        $result_error = 'Method Not Allowed';
        break;
}

header('Content-Type: application/json; charset=utf-8');
echo json_encode([
    'status' => $result_status,
    'error'  => $result_error,
    'data'   => $result_data,
], JSON_UNESCAPED_UNICODE);

function PostMethod() {
    global $result_status, $result_error, $result_data;

    // O livro vem da origem escolhida no modal (Livros, Skeelo, Audible...):
    // id_livro = id na tabela da origem, id_local = LocalLeitura.id.
    // A leitura correspondente é procurada em [Leituras].
    // id_leitura direto continua aceito (compatibilidade).
    $id_leitura       = trim($_POST['id_leitura']       ?? '');
    $id_livro         = trim($_POST['id_livro']         ?? '');
    $id_local         = trim($_POST['id_local']         ?? '');
    $titulo           = trim($_POST['titulo']           ?? '');
    $local_leitura    = trim($_POST['local_leitura']    ?? '');
    $nome_desafio     = trim($_POST['nome_desafio']     ?? '');
    $sequencia        = trim($_POST['sequencia']        ?? '');
    $natureza_desafio = trim($_POST['natureza_desafio'] ?? '');

    if (!ctype_digit($id_leitura) && !ctype_digit($id_livro)) {
        $result_error = 'Selecione um livro válido.';
        return;
    }
    if (empty($nome_desafio)) {
        $result_error = 'Selecione o nome do desafio.';
        return;
    }
    if (!ctype_digit($sequencia) || (int)$sequencia < 1 || (int)$sequencia > 60) {
        $result_error = 'Sequência deve ser um número entre 1 e 60.';
        return;
    }

    try {
        $db = new DataBase();

        // ── Localiza a leitura do livro ─────────────────────────────
        $leitura = null;
        if (ctype_digit($id_leitura)) {
            $leitura = $db->GetOne(
                "SELECT id, titulo FROM [Biblioteca].[dbo].[Leituras] WHERE id = :id",
                [':id' => (int)$id_leitura]
            );
        } else {
            // 1º: pelo vínculo livro + origem (mais recente)
            if (ctype_digit($id_local)) {
                $leitura = $db->GetOne(
                    "SELECT TOP 1 id, titulo
                     FROM [Biblioteca].[dbo].[Leituras]
                     WHERE id_livros = :idl AND id_local_leitura = :loc
                     ORDER BY id DESC",
                    [':idl' => (int)$id_livro, ':loc' => (int)$id_local]
                );
            }
            // 2º: pelo título (leituras antigas sem vínculo)
            if (!$leitura && $titulo !== '') {
                $leitura = $db->GetOne(
                    "SELECT TOP 1 id, titulo
                     FROM [Biblioteca].[dbo].[Leituras]
                     WHERE titulo = :t
                     ORDER BY id DESC",
                    [':t' => $titulo]
                );
            }
        }

        if (!$leitura) {
            $result_error = 'Este livro ainda não tem leitura registrada. '
                          . 'Inicie a leitura dele antes de incluí-lo no desafio.';
            return;
        }

        $idLeituraFinal = (int)$leitura['id'];

        // ── Duplicata: mesma leitura no mesmo desafio ───────────────
        $jaExiste = $db->GetOne(
            "SELECT TOP 1 Id FROM [Biblioteca].[dbo].[DesafiosLeitura]
             WHERE IdLeitura = :id AND NomeDesafio = :desafio",
            [':id' => $idLeituraFinal, ':desafio' => $nome_desafio]
        );
        if ($jaExiste) {
            $result_error = 'Este livro já está cadastrado neste desafio.';
            return;
        }

        // NaturezaDesafio é NOT NULL na tabela: vazio vira ''
        $db->ExecuteNonQuery(
            "INSERT INTO [Biblioteca].[dbo].[DesafiosLeitura]
                 (IdLeitura, LocalLeitura, NomeDesafio, Sequencia, NaturezaDesafio, DataCadastro)
             VALUES (:id, :p1, :p2, :p3, :p4, GETDATE())",
            [
                ':id' => $idLeituraFinal,
                ':p1' => $local_leitura !== '' ? $local_leitura : null,
                ':p2' => $nome_desafio,
                ':p3' => (int)$sequencia,
                ':p4' => $natureza_desafio,
            ]
        );

        $result_status = true;
        $result_data   = ['message' => 'Livro incluído no desafio com sucesso.'];

    } catch (Exception $e) {
        $result_error = 'Erro ao incluir livro no desafio: ' . $e->getMessage();
    }
}
