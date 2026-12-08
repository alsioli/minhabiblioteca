<?php

/**
 * Retorna uma subconsulta SQL (para usar no lugar de [Biblioteca].[dbo].[Leituras])
 * em que leituras com MESMO TÍTULO + MESMO AUTOR concluídas no MESMO ANO
 * (ex.: livro físico e ebook) aparecem uma única vez.
 *
 * - Mantém a conclusão mais recente (data_fim DESC), preferindo registros que
 *   não estejam marcados como Abandonado/Interrompido.
 * - Releituras em anos diferentes continuam contando separadamente.
 * - Comparação ignora maiúsculas/minúsculas e espaços nas pontas.
 *
 * Uso:  "SELECT ... FROM " . sqlLeiturasUnicas() . " AS l WHERE ..."
 *
 * @param bool $somenteConcluidas  true = apenas leituras com data_fim (padrão).
 */
function sqlLeiturasUnicas(bool $somenteConcluidas = true): string
{
    $where = $somenteConcluidas ? "WHERE lu0.data_fim IS NOT NULL" : "";

    return "(
        SELECT *
        FROM (
            SELECT lu0.*,
                ROW_NUMBER() OVER (
                    PARTITION BY
                        YEAR(lu0.data_fim),
                        LOWER(LTRIM(RTRIM(ISNULL(lu0.titulo, '')))),
                        LOWER(LTRIM(RTRIM(ISNULL(lu0.autor,  ''))))
                    ORDER BY
                        CASE WHEN ISNULL(lu0.natureza, '') IN ('Abandonado', 'Interrompido') THEN 1 ELSE 0 END,
                        lu0.data_fim DESC,
                        lu0.id DESC
                ) AS rn_leitura_unica
            FROM [Biblioteca].[dbo].[Leituras] lu0
            $where
        ) lu1
        WHERE lu1.rn_leitura_unica = 1
    )";
}
