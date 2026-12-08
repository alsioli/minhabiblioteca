<?php

/*
 * DDL — execute no SQL Server ANTES de usar as funcionalidades de status por plataforma:
 *
 *   ALTER TABLE [Biblioteca].[dbo].[Leituras]
 *       ADD local_leitura NVARCHAR(100) NULL;
 *
 * Isso permite rastrear em qual plataforma (Biblioteca, Skeelo, Audible...)
 * o livro foi lido e atualizar o status na tabela correta.
 */

/**
 * Retorna o nome da tabela correspondente ao vLocalLeitura.
 * Usa whitelist para evitar SQL injection.
 */
function getTabela(string $local_leitura): ?string {
    $local = trim($local_leitura);
    $local = strtolower($local);
    $local = preg_replace('/[\s_]+/', '_', $local);

    $mapa = [
        'skeelo'                => 'LeiturasSKEELO',
        'biblion'               => 'LivrosBiblion',
        'mec_livros'            => 'LivrosMEC',
        'audible'               => 'LivrosAudible',
        'kindle_unlimited'      => 'LivrosKindleUnlimited',
        'biblioteca'            => 'Livros',
    ];

    return $mapa[$local] ?? null;
}

/**
 * Ao concluir uma leitura, grava na tabela Livros os dados da conclusão:
 *   status          = 'Lido'
 *   mes_leitura     = 'YYYY-MM'   (ex.: 2026-11)
 *   ano_leitura     = YYYY        (ex.: 2026)
 *   mes_ano_leitura = 'MM/YYYY'   (ex.: 11/2026)
 *   avaliacao       = avaliação da leitura (mantém a atual se a leitura não tiver nota)
 *
 * Os dados vêm do registro em Leituras (data_fim / avaliacao). Atualiza:
 *   - o livro vinculado (Leituras.id_livros) quando a leitura é da Biblioteca (tabela Livros);
 *   - qualquer exemplar em Livros com o mesmo título + autor (ex.: físico e ebook),
 *     mesmo que a leitura tenha sido feita em outra plataforma.
 * Não sobrescreve um livro que já tenha uma leitura registrada mais recente.
 * Silencia erros para não quebrar o fluxo principal.
 */
function atualizarLivroConcluido($db, int $idLeitura): void {
    if ($idLeitura <= 0) return;

    try {
        $db->ExecuteNonQuery("
            UPDATE lv
            SET lv.[status]          = 'Lido',
                lv.[mes_leitura]     = FORMAT(l.data_fim, 'yyyy-MM'),
                lv.[ano_leitura]     = YEAR(l.data_fim),
                lv.[mes_ano_leitura] = FORMAT(l.data_fim, 'MM/yyyy'),
                lv.[avaliacao]       = COALESCE(l.avaliacao, lv.avaliacao)
            FROM [Biblioteca].[dbo].[Livros] lv
            INNER JOIN [Biblioteca].[dbo].[Leituras] l
                ON l.id = :id_leitura
            WHERE l.data_fim IS NOT NULL
              AND (lv.mes_leitura IS NULL OR lv.mes_leitura <= FORMAT(l.data_fim, 'yyyy-MM'))
              AND (
                    (lv.id = l.id_livros
                     AND l.id_local_leitura IN (
                         SELECT id FROM [Biblioteca].[dbo].[LocalLeitura]
                         WHERE vTabelaVinculada = 'dbo.Livros'
                     ))
                 OR (LOWER(LTRIM(RTRIM(lv.titulo))) = LOWER(LTRIM(RTRIM(l.titulo)))
                     AND LOWER(LTRIM(RTRIM(ISNULL(lv.autor, '')))) = LOWER(LTRIM(RTRIM(ISNULL(l.autor, '')))))
              )
        ", [':id_leitura' => $idLeitura]);
    } catch (Exception $e) {
        error_log("[atualizarLivroConcluido] Erro ao atualizar Livros (leitura {$idLeitura}): " . $e->getMessage());
    }
}

/**
 * Atualiza o campo [status] na tabela correspondente ao local_leitura.
 * Faz match por titulo + autor (quando disponível).
 * Silencia erros para não quebrar o fluxo principal.
 */
function atualizarStatusNaTabela($db, string $local_leitura, string $titulo, string $autor, string $status): void {
    if (empty($local_leitura) || empty($titulo)) return;

    $tabela = getTabela($local_leitura);
    if (!$tabela) return;

    try {
        if (!empty($autor)) {
            try {
                $db->ExecuteNonQuery("
                    UPDATE [Biblioteca].[dbo].[{$tabela}]
                    SET [status] = :status
                    WHERE titulo = :titulo
                      AND autor  = :autor
                ", [':status' => $status, ':titulo' => $titulo, ':autor' => $autor]);
                return;
            } catch (Exception $e) {
                error_log("[atualizarStatusNaTabela] Falha ao atualizar por autor em {$tabela}: " . $e->getMessage());
                // Fallback to title-only update
            }
        }

        $db->ExecuteNonQuery("
            UPDATE [Biblioteca].[dbo].[{$tabela}]
            SET [status] = :status
            WHERE titulo = :titulo
        ", [':status' => $status, ':titulo' => $titulo]);
    } catch (Exception $e) {
        error_log("[atualizarStatusNaTabela] Erro ao atualizar {$tabela}: " . $e->getMessage());
    }
}
