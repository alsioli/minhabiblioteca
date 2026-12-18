<?php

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

            -- ── Leituras agregadas por título ───────────────────────────
            SELECT
                l.titulo,
                MAX(l.autor)    AS autor,
                MAX(l.tema)     AS tema,
                MAX(l.paginas)  AS paginas,
                MIN(l.data_fim) AS data_fim   -- MIN ignora NULL: 1ª conclusão
            FROM [Biblioteca].[dbo].[Leituras] l
            GROUP BY l.titulo

        ),
        base AS (

            -- ── Desafio50Antes50: todos os livros da lista ──────────────
            SELECT
                'D50'                              AS origem,
                d50.tematica,
                d50.titulo,
                COALESCE(lt.autor, d50.autor)      AS autor,
                CASE
                    WHEN lt.data_fim IS NOT NULL THEN 'Lido'
                    WHEN lt.titulo   IS NOT NULL THEN 'Lendo'
                    ELSE ISNULL(d50.status, 'Não Lido')
                END                                AS status_leitura,
                lt.data_fim                        AS data_ordem,
                d50.id                             AS seq_origem,
                d50.categoria,
                d50.tema,
                d50.paginas
            FROM [Biblioteca].[dbo].[Desafio50Antes50] d50
            LEFT JOIN lt ON lt.titulo = d50.titulo

            -- DesafioPrompts foi finalizado: não é mais listado aqui
            -- (os dados continuam na tabela, apenas não aparecem).

            UNION ALL

            -- ── Romance_Vencedor_Jabuti: todos os romances premiados ────
            SELECT
                'JABUTI'                           AS origem,
                N'Ganhador - Romance - Jabuti'     AS tematica,
                rj.Obra                            AS titulo,
                COALESCE(lt.autor, rj.Autor)       AS autor,
                CASE
                    WHEN lt.data_fim IS NOT NULL THEN 'Lido'
                    WHEN lt.titulo   IS NOT NULL THEN 'Lendo'
                    ELSE 'Não Lido'
                END                                AS status_leitura,
                lt.data_fim                        AS data_ordem,
                rj.Id                              AS seq_origem,
                CAST(rj.Ano AS NVARCHAR(4))
                    + CASE WHEN rj.Colocacao IS NOT NULL
                           THEN N' - ' + CAST(rj.Colocacao AS NVARCHAR(2)) + N'º lugar'
                           ELSE N''
                      END                          AS categoria,
                NULL                               AS tema,
                NULL                               AS paginas
            FROM [Biblioteca].[dbo].[Romance_Vencedor_Jabuti] rj
            LEFT JOIN lt ON lt.titulo = rj.Obra

            UNION ALL

            -- ── DesafioSignos: todas as opções de cada signo ────────────
            SELECT
                'SIGNOS'                           AS origem,
                N'Desafio 2027 - Signos'           AS tematica,
                ds.Titulo                          AS titulo,
                COALESCE(lt.autor, ds.Autor)       AS autor,
                CASE
                    WHEN lt.data_fim IS NOT NULL THEN 'Lido'
                    WHEN lt.titulo   IS NOT NULL THEN 'Lendo'
                    ELSE 'Não Lido'
                END                                AS status_leitura,
                lt.data_fim                        AS data_ordem,
                ds.Id                              AS seq_origem,
                ds.Signo + N' - ' + ds.TemaSigno   AS categoria,
                ds.Tema                            AS tema,
                ds.Paginas                         AS paginas
            FROM [Biblioteca].[dbo].[DesafioSignos] ds
            LEFT JOIN lt ON lt.titulo = ds.Titulo

            UNION ALL

            -- ── GanhadoresNobelLiteratura: só laureados com livro definido
            SELECT
                'NOBEL'                            AS origem,
                N'Premio Nobel de Literatura'      AS tematica,  -- igual ao nome em ListaDesafios
                gn.[Título]                        AS titulo,
                COALESCE(lt.autor, NULLIF(LTRIM(RTRIM(gn.Autor)), N''), gn.Laureado) AS autor,
                CASE
                    WHEN lt.data_fim IS NOT NULL THEN 'Lido'
                    WHEN lt.titulo   IS NOT NULL THEN 'Lendo'
                    ELSE ISNULL(gn.Status, 'Não Lido')
                END                                AS status_leitura,
                lt.data_fim                        AS data_ordem,
                -- Ordem por ano e laureado (o Id não é sequencial: livros
                -- incluídos depois ficam com Id maior)
                ROW_NUMBER() OVER (ORDER BY gn.Ano, gn.Laureado, gn.[Título]) AS seq_origem,
                CAST(gn.Ano AS NVARCHAR(4)) + N' - ' + gn.Laureado
                    + ISNULL(N' (' + gn.Pais + N')', N'') AS categoria,
                gn.Tema                            AS tema,
                gn.Paginas                         AS paginas
            FROM [Biblioteca].[dbo].[GanhadoresNobelLiteratura] gn
            LEFT JOIN lt ON lt.titulo = gn.[Título]
            WHERE NULLIF(LTRIM(RTRIM(gn.[Título])), N'') IS NOT NULL

            UNION ALL

            -- ── LeiturasClubinho: livros do clube, na ordem do calendário
            -- Categoria = mês do clube (MM/AAAA); sem data → 'AAAA (mês a definir)'.
            -- Status: o de [Leituras] prevalece; sem leitura, usa o Status da
            -- tabela (nchar, por isso o RTRIM). Tema e páginas vêm da leitura.
            SELECT
                'CLUBINHO'                         AS origem,
                N'Clubinho Paloma Lima'            AS tematica,  -- igual ao nome em ListaDesafios
                lc.Livro                           AS titulo,
                COALESCE(lt.autor, lc.Autor)       AS autor,
                CASE
                    WHEN lt.data_fim IS NOT NULL THEN 'Lido'
                    WHEN lt.titulo   IS NOT NULL THEN 'Lendo'
                    ELSE ISNULL(NULLIF(RTRIM(lc.Status), N''), 'Não Lido')
                END                                AS status_leitura,
                lt.data_fim                        AS data_ordem,
                -- Livros sem data vão para o fim do ano deles (NULL ordenaria primeiro)
                ROW_NUMBER() OVER (ORDER BY
                    COALESCE(lc.MesAno, lc.Inicio,
                             DATEFROMPARTS(ISNULL(lc.Ano, 9999), 12, 31)),
                    lc.Id) AS seq_origem,
                CASE
                    WHEN COALESCE(lc.MesAno, lc.Inicio) IS NOT NULL
                        THEN RIGHT(CONVERT(VARCHAR(10), COALESCE(lc.MesAno, lc.Inicio), 103), 7)
                    WHEN lc.Ano IS NOT NULL
                        THEN CAST(lc.Ano AS NVARCHAR(4)) + N' (mês a definir)'
                    ELSE N'Sem data'
                END
                    + CASE WHEN lc.DatasEstimadas = 1 THEN N' (estimada)' ELSE N'' END AS categoria,
                lt.tema                            AS tema,
                lt.paginas                         AS paginas
            FROM [Biblioteca].[dbo].[LeiturasClubinho] lc
            LEFT JOIN lt ON lt.titulo = lc.Livro
            WHERE NULLIF(LTRIM(RTRIM(lc.Livro)), N'') IS NOT NULL

        ),
        marcado AS (
            SELECT
                b.*,
                SUM(CASE WHEN b.status_leitura = 'Lido' THEN 1 ELSE 0 END)
                    OVER (PARTITION BY b.tematica, b.categoria) AS lidos_categoria
            FROM base b
        ),
        filtrado AS (
            -- Desafio50Antes50, Jabuti, Nobel e Clubinho mostram sempre a lista completa.
            -- DesafioSignos: se o signo (categoria) já tem um livro lido,
            -- esconde as demais opções daquele signo.
            SELECT *
            FROM marcado
            WHERE origem <> 'SIGNOS'
               OR lidos_categoria = 0
               OR status_leitura = 'Lido'
        )
        SELECT
            origem,
            tematica,
            ROW_NUMBER() OVER (
                PARTITION BY tematica
                ORDER BY
                    -- Nobel e Clubinho: ordem fixa (ano/laureado, calendário do clube)
                    -- pelo seq_origem; demais: lidos primeiro, por data
                    CASE WHEN origem IN ('NOBEL', 'CLUBINHO') THEN 0
                         WHEN data_ordem IS NULL    THEN 1 ELSE 0 END,
                    CASE WHEN origem IN ('NOBEL', 'CLUBINHO') THEN NULL ELSE data_ordem END ASC,
                    seq_origem  ASC,
                    titulo      ASC
            ) AS sequencia,
            titulo,
            autor,
            status_leitura,
            categoria,
            tema,
            paginas,
            CASE WHEN data_ordem IS NOT NULL
                 THEN CONVERT(VARCHAR(10), data_ordem, 103)
                 ELSE NULL
            END AS data_referencia
        FROM filtrado
        ORDER BY tematica ASC, sequencia ASC;
    ";

    try {
        $db            = new DataBase();
        $result_data   = $db->GetMany($sql);
        $result_status = true;
    } catch (Exception $e) {
        $result_error = 'Erro ao listar livros dos desafios: ' . $e->getMessage();
    }
}
