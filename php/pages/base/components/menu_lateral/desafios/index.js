// "var" (e não "let"): este arquivo é recarregado via $.getScript a cada
// abertura de tela; com "let" a 2ª carga dá "already been declared" e a
// versão antiga do objeto continua valendo.
var desafios = {

    _lista: [],               // cache da lista atual
    _livrosDesafioCache: {},  // cache livros por local

    // ─── Formata data ISO → DD/MM/YYYY ───────────────────────────
    _fmtData: function (val) {
        if (!val) return '—';
        const s = String(val).split('T')[0].split('-');
        return s.length === 3 ? `${s[2]}/${s[1]}/${s[0]}` : val;
    },

    // ─── Mensagens ───────────────────────────────────────────────
    _msg: function (prefixo, tipo, texto) {
        $(`#${prefixo}_mensagem`).html(`
            <div class="alert alert-${tipo} alert-dismissible fade show py-2" role="alert">
                ${texto}
                <button type="button" class="close" data-dismiss="alert">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
        `);
    },

    // ─── FILTROS (padrão Consulta Geral) ─────────────────────────
    // Cada aba registra seus campos em _filtros[prefixo] = { campos, fn }.
    // Os filtros são aplicados no cliente sobre a lista já carregada.

    _filtros: {},

    _esc: function (s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    },

    // minúsculas, sem acento — "Não Lido" vira "nao lido"
    _norm: function (s) {
        return String(s == null ? '' : s).toLowerCase()
            .normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
    },

    _contem: function (valor, termo) {
        return !termo || this._norm(valor).indexOf(this._norm(termo)) !== -1;
    },

    _opcoesUnicas: function (lista, campo) {
        const set = new Set();
        lista.forEach(item => { if (item[campo] != null && item[campo] !== '') set.add(String(item[campo])); });
        return Array.from(set).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    },

    // Monta a barra de filtros + div de resultado dentro do container,
    // preservando os valores que já estavam selecionados (ex.: após salvar).
    _montarFiltros: function (containerSel, prefixo, campos, fn, opts) {
        // Usa os últimos valores aplicados: a barra pode já ter sido trocada
        // por "Carregando..." quando a lista é recarregada.
        const cfgAnt     = this._filtros[prefixo];
        const anteriores = (cfgAnt && cfgAnt.ultimos) || this._valoresFiltros(prefixo);
        this._filtros[prefixo] = { campos, fn, ultimos: anteriores, filtrada: [] };

        const lblSt = 'font-size:0.82rem;font-weight:600';
        let html = '<div class="mb-3 d-flex flex-wrap align-items-end" style="gap:8px">';

        campos.forEach(c => {
            const id = `${prefixo}_${c.key}`;
            html += `<div><label class="mb-1 d-block" style="${lblSt}" for="${id}">${c.label}</label>`;
            if (c.tipo === 'select') {
                html += `<select id="${id}" class="form-control form-control-sm" style="width:${c.width || 160}px"
                                 onchange="desafios._aplicarFiltros('${prefixo}')">
                            <option value="">${c.todos || 'Todos'}</option>`;
                (c.opcoes || []).forEach(o => {
                    const v = typeof o === 'object' ? o.v : o;
                    const t = typeof o === 'object' ? o.t : o;
                    html += `<option value="${this._esc(v)}">${this._esc(t)}</option>`;
                });
                html += '</select>';
            } else {
                html += `<input type="text" id="${id}" class="form-control form-control-sm"
                                style="width:${c.width || 180}px" placeholder="${c.placeholder || ''}"
                                autocomplete="off" oninput="desafios._aplicarFiltros('${prefixo}')">`;
            }
            html += '</div>';
        });

        html += `<button class="btn btn-outline-secondary btn-sm" onclick="desafios._limparFiltros('${prefixo}')">
                     Limpar
                 </button>
                 ${opts && opts.exportar ? `
                 <button class="btn btn-outline-success btn-sm" title="Exporta os registros filtrados"
                         onclick="desafios.exportarExcel('${prefixo}')">
                     <i class="bi bi-file-earmark-excel"></i> Exportar Excel
                 </button>` : ''}
            </div>
            <div id="${prefixo}Resultado"></div>`;

        $(containerSel).html(html);

        Object.entries(anteriores).forEach(([key, val]) => {
            $(`#${prefixo}_${key}`).val(val);
        });
    },

    _valoresFiltros: function (prefixo) {
        const cfg = this._filtros[prefixo];
        const valores = {};
        if (!cfg) return valores;
        cfg.campos.forEach(c => {
            const el = document.getElementById(`${prefixo}_${c.key}`);
            valores[c.key] = el ? (el.value || '').trim() : '';
        });
        return valores;
    },

    _aplicarFiltros: function (prefixo) {
        const cfg = this._filtros[prefixo];
        if (!cfg) return;
        cfg.ultimos = this._valoresFiltros(prefixo);
        cfg.fn.call(this, cfg.ultimos);
    },

    _limparFiltros: function (prefixo) {
        const cfg = this._filtros[prefixo];
        if (!cfg) return;
        cfg.campos.forEach(c => $(`#${prefixo}_${c.key}`).val(''));
        this._aplicarFiltros(prefixo);
    },

    // ─── EXPORTAR PARA EXCEL ─────────────────────────────────────
    // Exporta a última lista filtrada (e ordenada) da aba. A biblioteca
    // SheetJS só é baixada na primeira exportação.

    _xlsxPromise: null,

    _carregarXLSX: function () {
        if (window.XLSX) return Promise.resolve();
        if (!this._xlsxPromise) {
            this._xlsxPromise = new Promise((resolve, reject) => {
                const s = document.createElement('script');
                s.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
                s.onload  = () => resolve();
                s.onerror = () => { this._xlsxPromise = null; reject(new Error('Falha ao carregar SheetJS')); };
                document.head.appendChild(s);
            });
        }
        return this._xlsxPromise;
    },

    // 'AAAA-MM-DD...' ou 'DD/MM/AAAA' → Date (sem hora); vazio → null
    _paraData: function (val) {
        if (!val) return null;
        const s = String(val).trim();
        let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
        if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
        m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
        if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
        return s;
    },

    _num: function (val) {
        const n = parseInt(val);
        return isNaN(n) ? null : n;
    },

    // Colunas exportadas por aba: [cabeçalho, função(item) → valor, largura]
    _colunasExport: {
        dsf: {
            arquivo: 'desafios',
            aba: 'Desafios',
            colunas: [
                ['Temática',     d => d.tematica || '', 35],
                ['Descrição',    d => d.descricao || '', 45],
                ['Ano',          d => desafios._num(d.ano), 8],
                ['Meta',         d => desafios._num(d.meta_livros), 8],
                ['Lidos',        d => parseInt(d.livros_lidos) || 0, 8],
                ['Progresso (%)', d => {
                    const meta = parseInt(d.meta_livros) || 0;
                    return meta > 0 ? +Math.min(((parseInt(d.livros_lidos) || 0) / meta) * 100, 100).toFixed(1) : null;
                }, 13],
                ['Situação',     d => d.situacao || '', 14],
                ['Início',       d => desafios._paraData(d.data_inicio), 12],
                ['Fim',          d => desafios._paraData(d.data_fim), 12],
                ['Registro',     d => parseInt(d.bAtivo) === 1 ? 'Ativa' : 'Inativa', 10],
            ],
        },
        lvd: {
            arquivo: 'livros_desafios',
            aba: 'Livros dos Desafios',
            colunas: [
                ['Desafio',   i => i.tematica || '', 30],
                ['Sequência', i => desafios._num(i.sequencia), 10],
                ['Título',    i => i.titulo || '', 40],
                ['Autor',     i => i.autor || '', 28],
                ['Status',    i => i.status_leitura || '', 10],
                ['Categoria', i => i.categoria || '', 22],
                ['Tema',      i => i.tema || '', 22],
                ['Páginas',   i => desafios._num(i.paginas), 9],
                ['Data',      i => desafios._paraData(i.data_referencia), 12],
            ],
        },
    },

    exportarExcel: async function (prefixo) {
        const cfg  = this._filtros[prefixo];
        const def  = this._colunasExport[prefixo];
        const lista = (cfg && cfg.filtrada) || [];
        if (!def) return;

        if (!lista.length) {
            Swal.fire({ title: 'Nada para exportar', text: 'Nenhum registro com os filtros selecionados.',
                        icon: 'info', confirmButtonText: 'OK' });
            return;
        }

        try {
            await this._carregarXLSX();
        } catch (e) {
            console.error(e);
            Swal.fire({ title: 'Erro', text: 'Não foi possível carregar a biblioteca do Excel. Verifique a conexão com a internet.',
                        icon: 'error', confirmButtonText: 'OK' });
            return;
        }

        const linhas = [def.colunas.map(c => c[0])];
        lista.forEach(item => linhas.push(def.colunas.map(c => {
            const v = c[1](item);
            return v === undefined ? null : v;
        })));

        const ws = XLSX.utils.aoa_to_sheet(linhas, { cellDates: true, dateNF: 'dd/mm/yyyy' });
        ws['!cols'] = def.colunas.map(c => ({ wch: c[2] || 15 }));
        ws['!autofilter'] = { ref: ws['!ref'] };

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, def.aba.slice(0, 31));

        const h = new Date();
        const p = n => String(n).padStart(2, '0');
        const stamp = `${h.getFullYear()}-${p(h.getMonth() + 1)}-${p(h.getDate())}`;
        XLSX.writeFile(wb, `${def.arquivo}_${stamp}.xlsx`);
    },

    _contador: function (qtd, total, singular, plural) {
        const txt = (qtd !== total ? `${qtd} de ${total}` : `${total}`)
                  + ` ${total === 1 ? singular : plural}`;
        return `<div style="margin-bottom:6px;font-size:0.82rem;color:#555">${txt}</div>`;
    },

    // ─── NOVO DESAFIO ────────────────────────────────────────────

    iniciarNovoDesafio: function () {
        $('#nd_tematica').val('');
        $('#nd_descricao').val('');
        $('#nd_ano').val('');
        $('#nd_meta_livros').val('');
        $('#nd_situacao').val('Em andamento');
        $('#nd_data_inicio').val('');
        $('#nd_data_fim').val('');
        $('#nd_mensagem').empty();
    },

    salvarNovo: async function () {
        const tematica = $('#nd_tematica').val().trim();
        if (!tematica) {
            this._msg('nd', 'danger', 'A temática é obrigatória.');
            return;
        }

        const body = new FormData();
        body.append('tematica',    tematica);
        body.append('descricao',   $('#nd_descricao').val());
        body.append('ano',         $('#nd_ano').val());
        body.append('meta_livros', $('#nd_meta_livros').val());
        body.append('situacao',    $('#nd_situacao').val());
        body.append('data_inicio', $('#nd_data_inicio').val());
        body.append('data_fim',    $('#nd_data_fim').val());

        try {
            const resp = await fetch('/php/api/base/menu_lateral/desafios/create_desafio.php', {
                method: 'POST', body
            });
            const json = await resp.json();

            if (!json.status) {
                this._msg('nd', 'danger', json.error || 'Erro ao salvar.');
                return;
            }

            $('#modalNovoDesafio').modal('hide');
            Swal.fire({
                title: 'Desafio criado!',
                text: `"${tematica}" foi cadastrado com sucesso.`,
                icon: 'success',
                confirmButtonText: 'OK',
                confirmButtonColor: '#28a745'
            }).then(() => {
                // Se a view de acompanhamento estiver aberta, recarrega
                if ($('#desafiosContainer').length) desafios.carregarAcompanhamento();
            });
        } catch (e) {
            console.error('Erro ao salvar desafio:', e);
            this._msg('nd', 'danger', 'Erro inesperado. Tente novamente.');
        }
    },

    // ─── ACOMPANHAMENTO (tabela com botão editar) ─────────────────

    carregarAcompanhamento: async function () {
        const container = $('#desafiosContainer');
        if (!container.length) return;

        container.html('<p class="text-muted small">Carregando...</p>');

        try {
            const anoLeitura = this._lerAnoLeitura('dsf');
            const resp = await fetch('/php/api/base/menu_lateral/desafios/listar_desafios.php'
                                     + `?ano_leitura=${encodeURIComponent(anoLeitura)}`);
            const json = await resp.json();

            if (!json.status) {
                container.html(`<div class="alert alert-warning">${json.error || 'Erro ao carregar.'}</div>`);
                return;
            }

            this._lista = json.data || [];
            this._anoLeituraCarregado.dsf = anoLeitura;

            const anos = this._opcoesUnicas(this._lista, 'ano').reverse();
            this._montarFiltros('#desafiosContainer', 'dsf', [
                { key: 'tematica', tipo: 'texto',  label: 'Temática', width: 220, placeholder: 'Digite a temática...' },
                { key: 'ano',      tipo: 'select', label: 'Ano',      width: 110, opcoes: anos },
                this._campoAnoLeitura(json.anos_leitura),
                { key: 'situacao', tipo: 'select', label: 'Situação', width: 150, todos: 'Todas',
                  opcoes: ['Em andamento', 'Pausado', 'Concluído'] },
                { key: 'ativo',    tipo: 'select', label: 'Registro', width: 120,
                  opcoes: [{ v: '1', t: 'Ativos' }, { v: '0', t: 'Inativos' }] },
            ], this.filtrarAcompanhamento, { exportar: true });

            this._aplicarFiltros('dsf');
        } catch (e) {
            console.error('Erro ao carregar desafios:', e);
            container.html('<div class="alert alert-danger">Erro ao carregar dados.</div>');
        }
    },

    // ─── Filtro "Leituras de" (ano das leituras contadas em Lidos) ─
    // ''      → ano do próprio desafio (padrão)
    // 'todos' → leituras de qualquer ano
    // 'AAAA'  → só leituras concluídas naquele ano
    // A contagem é feita no servidor, então trocar o valor recarrega a lista.

    _anoLeituraCarregado: { dsf: '', dsa: '' },

    _lerAnoLeitura: function (prefixo) {
        const cfg = this._filtros[prefixo];
        return (cfg && cfg.ultimos && cfg.ultimos.ano_leitura) || '';
    },

    _campoAnoLeitura: function (anos) {
        return {
            key: 'ano_leitura', tipo: 'select', label: 'Leituras de', width: 150,
            todos: 'Ano do desafio',
            opcoes: [{ v: 'todos', t: 'Todos os anos' }].concat(anos || []),
        };
    },

    filtrarAcompanhamento: function (f) {
        if ((f.ano_leitura || '') !== this._anoLeituraCarregado.dsf) {
            this.carregarAcompanhamento();
            return;
        }
        const lista = this._lista.filter(d =>
            this._contem(`${d.tematica || ''} ${d.descricao || ''}`, f.tematica) &&
            (!f.ano      || String(d.ano) === f.ano) &&
            (!f.situacao || d.situacao === f.situacao) &&
            (!f.ativo    || String(parseInt(d.bAtivo) === 1 ? 1 : 0) === f.ativo)
        );
        this._filtros.dsf.filtrada = lista;
        this._renderTabela(lista);
    },

    _renderTabela: function (lista) {
        const container = $('#dsfResultado');

        if (lista.length === 0) {
            container.html(this._lista.length
                ? '<p class="text-muted small">Nenhum desafio encontrado com os filtros selecionados.</p>'
                : '<p class="text-muted">Nenhum desafio cadastrado.</p>');
            return;
        }

        const corSituacao = {
            'Em andamento': { bg: '#e8f5e9', cor: '#2e7d32' },
            'Pausado':      { bg: '#fff3e0', cor: '#e65100' },
            'Concluído':    { bg: '#e3f2fd', cor: '#1565c0' },
        };

        let html = this._contador(lista.length, this._lista.length, 'desafio', 'desafios') + `
            <div style="overflow-x:auto">
            <table style="width:100%;border-collapse:collapse;font-size:0.85rem">
                <thead style="background:#f8f9fa;position:sticky;top:0;z-index:1">
                    <tr>
                        <th style="padding:7px 10px;border-bottom:2px solid #dee2e6;text-align:left">Temática</th>
                        <th style="padding:7px 10px;border-bottom:2px solid #dee2e6;text-align:center">Ano</th>
                        <th style="padding:7px 10px;border-bottom:2px solid #dee2e6;text-align:center">Meta</th>
                        <th style="padding:7px 10px;border-bottom:2px solid #dee2e6;text-align:center">Lidos</th>
                        <th style="padding:7px 10px;border-bottom:2px solid #dee2e6;text-align:left;min-width:120px">Progresso</th>
                        <th style="padding:7px 10px;border-bottom:2px solid #dee2e6;text-align:center">Situação</th>
                        <th style="padding:7px 10px;border-bottom:2px solid #dee2e6;text-align:center">Início</th>
                        <th style="padding:7px 10px;border-bottom:2px solid #dee2e6;text-align:center">Fim</th>
                        <th style="padding:7px 10px;border-bottom:2px solid #dee2e6;text-align:center">Ação</th>
                    </tr>
                </thead>
                <tbody>
        `;

        lista.forEach(d => {
            const ativo  = parseInt(d.bAtivo) === 1;
            const meta   = parseInt(d.meta_livros) || 0;
            const lidos  = parseInt(d.livros_lidos) || 0;
            const pct    = meta > 0 ? Math.min((lidos / meta) * 100, 100).toFixed(1) : null;
            const cores  = corSituacao[d.situacao] || { bg: '#f5f5f5', cor: '#555' };
            const rowStyle = ativo ? '' : 'opacity:0.5;background:#fafafa';

            const progressBar = pct !== null
                ? `<div style="display:flex;align-items:center;gap:5px">
                       <div style="flex:1;background:#e9ecef;border-radius:4px;height:8px;overflow:hidden">
                           <div style="width:${pct}%;background:#28a745;height:100%;border-radius:4px"></div>
                       </div>
                       <span style="font-size:0.78rem;white-space:nowrap">${pct}%</span>
                   </div>`
                : '—';

            html += `
                <tr style="border-bottom:1px solid #dee2e6;${rowStyle}">
                    <td style="padding:6px 10px;font-weight:500;max-width:240px;word-break:break-word">
                        ${d.tematica || ''}
                        ${!ativo ? '<br><span style="font-size:0.72rem;background:#f8d7da;color:#842029;padding:1px 6px;border-radius:8px">Inativa</span>' : ''}
                        ${d.descricao ? `<br><small class="text-muted">${d.descricao}</small>` : ''}
                    </td>
                    <td style="padding:6px 10px;text-align:center">${d.ano || '—'}</td>
                    <td style="padding:6px 10px;text-align:center">${meta || '—'}</td>
                    <td style="padding:6px 10px;text-align:center;font-weight:bold;color:#28a745">${lidos}</td>
                    <td style="padding:6px 10px">${progressBar}</td>
                    <td style="padding:6px 10px;text-align:center">
                        <span style="padding:2px 10px;border-radius:12px;font-size:0.78rem;font-weight:600;
                                     background:${cores.bg};color:${cores.cor}">
                            ${d.situacao || '—'}
                        </span>
                    </td>
                    <td style="padding:6px 10px;text-align:center;white-space:nowrap;font-size:0.8rem">${desafios._fmtData(d.data_inicio)}</td>
                    <td style="padding:6px 10px;text-align:center;white-space:nowrap;font-size:0.8rem">${desafios._fmtData(d.data_fim)}</td>
                    <td style="padding:6px 10px;text-align:center">
                        <button class="btn btn-sm btn-outline-secondary"
                                style="padding:2px 10px;font-size:0.8rem"
                                onclick="desafios.abrirEdicao(${parseInt(d.id)})">
                            Editar
                        </button>
                    </td>
                </tr>
            `;
        });

        html += '</tbody></table></div>';
        container.html(html);
    },

    // ─── EDITAR DESAFIO ──────────────────────────────────────────

    abrirEdicao: function (id) {
        const d = this._lista.find(x => parseInt(x.id) === id);
        if (!d) return;

        $('#ed_id').val(d.id);
        $('#ed_tematica').val(d.tematica || '');
        $('#ed_descricao').val(d.descricao || '');
        $('#ed_ano').val(d.ano || '');
        $('#ed_meta_livros').val(d.meta_livros || '');
        $('#ed_situacao').val(d.situacao || 'Em andamento');
        $('#ed_data_inicio').val(d.data_inicio ? String(d.data_inicio).slice(0, 10) : '');
        $('#ed_data_fim').val(d.data_fim ? String(d.data_fim).slice(0, 10) : '');
        $('#ed_bAtivo').val(String(parseInt(d.bAtivo) === 1 ? '1' : '0'));
        $('#ed_mensagem').empty();

        $('#modalEditarDesafio').modal('show');
    },

    salvarEdicao: async function () {
        const id       = $('#ed_id').val();
        const tematica = $('#ed_tematica').val().trim();

        if (!id) { this._msg('ed', 'danger', 'ID não encontrado.'); return; }
        if (!tematica) { this._msg('ed', 'danger', 'A temática é obrigatória.'); return; }

        const body = new FormData();
        body.append('id',          id);
        body.append('tematica',    tematica);
        body.append('descricao',   $('#ed_descricao').val());
        body.append('ano',         $('#ed_ano').val());
        body.append('meta_livros', $('#ed_meta_livros').val());
        body.append('situacao',    $('#ed_situacao').val());
        body.append('data_inicio', $('#ed_data_inicio').val());
        body.append('data_fim',    $('#ed_data_fim').val());
        body.append('bAtivo',      $('#ed_bAtivo').val());

        try {
            const resp = await fetch('/php/api/base/menu_lateral/desafios/update_desafio.php', {
                method: 'POST', body
            });
            const json = await resp.json();

            if (!json.status) {
                this._msg('ed', 'danger', json.error || 'Erro ao atualizar.');
                return;
            }

            $('#modalEditarDesafio').modal('hide');
            Swal.fire({
                title: 'Atualizado!',
                text: `"${tematica}" foi atualizado com sucesso.`,
                icon: 'success',
                confirmButtonText: 'OK',
                confirmButtonColor: '#28a745'
            }).then(() => {
                desafios.carregarAcompanhamento();
            });
        } catch (e) {
            console.error('Erro ao atualizar desafio:', e);
            this._msg('ed', 'danger', 'Erro inesperado. Tente novamente.');
        }
    },

    // ─── LIVROS DOS DESAFIOS ─────────────────────────────────────

    _livros: [],
    _livrosSort: { col: '', dir: 'asc' },

    carregarLivrosDesafios: async function () {
        const container = $('#livrosDesafiosContainer');
        if (!container.length) return;
        container.html('<p class="text-muted small">Carregando...</p>');

        try {
            const resp = await fetch('/php/api/base/menu_lateral/desafios/listar_livros_desafios.php');
            const json = await resp.json();

            if (!json.status) {
                container.html(`<div class="alert alert-warning">${json.error || 'Erro ao carregar.'}</div>`);
                return;
            }

            this._livros = json.data || [];

            this._montarFiltros('#livrosDesafiosContainer', 'lvd', [
                { key: 'desafio',   tipo: 'select', label: 'Desafio',   width: 210,
                  opcoes: this._opcoesUnicas(this._livros, 'tematica') },
                { key: 'titulo',    tipo: 'texto',  label: 'Título',    width: 200, placeholder: 'Digite o título...' },
                { key: 'autor',     tipo: 'texto',  label: 'Autor',     width: 170, placeholder: 'Digite o autor...' },
                { key: 'status',    tipo: 'select', label: 'Status',    width: 130,
                  opcoes: [{ v: 'lido', t: 'Lido' }, { v: 'lendo', t: 'Lendo' }, { v: 'nao lido', t: 'Não lido' }] },
                { key: 'categoria', tipo: 'select', label: 'Categoria', width: 190, todos: 'Todas',
                  opcoes: this._opcoesUnicas(this._livros, 'categoria') },
                { key: 'tema',      tipo: 'select', label: 'Tema',      width: 170,
                  opcoes: this._opcoesUnicas(this._livros, 'tema') },
                { key: 'paginas',   tipo: 'select', label: 'Páginas',   width: 130, todos: 'Todas',
                  opcoes: [
                      { v: 'ate100',  t: 'Até 100' },
                      { v: '101_200', t: '101 a 200' },
                      { v: '201_300', t: '201 a 300' },
                      { v: '301_400', t: '301 a 400' },
                      { v: 'mais400', t: 'Mais de 400' },
                  ] },
            ], this.filtrarLivros, { exportar: true });

            this._aplicarFiltros('lvd');
        } catch (e) {
            console.error('Erro ao carregar livros dos desafios:', e);
            container.html('<div class="alert alert-danger">Erro ao carregar dados.</div>');
        }
    },

    _faixaPaginas: function (pag, faixa) {
        if (!faixa) return true;
        const p = parseInt(pag) || 0;
        if (!p) return false;
        switch (faixa) {
            case 'ate100':  return p <= 100;
            case '101_200': return p >= 101 && p <= 200;
            case '201_300': return p >= 201 && p <= 300;
            case '301_400': return p >= 301 && p <= 400;
            case 'mais400': return p > 400;
        }
        return true;
    },

    filtrarLivros: function (f) {
        let lista = this._livros.filter(item =>
            (!f.desafio   || item.tematica === f.desafio) &&
            this._contem(item.titulo, f.titulo) &&
            this._contem(item.autor,  f.autor) &&
            (!f.status    || this._norm(item.status_leitura) === f.status) &&
            (!f.categoria || item.categoria === f.categoria) &&
            (!f.tema      || item.tema === f.tema) &&
            this._faixaPaginas(item.paginas, f.paginas)
        );

        const { col, dir } = this._livrosSort;
        if (col) {
            const sinal  = dir === 'asc' ? 1 : -1;
            const numCol = col === 'sequencia' || col === 'paginas';
            // DD/MM/YYYY → YYYYMMDD para ordenar; sem data vai para o fim
            const chave  = item => {
                const v = item[col];
                if (numCol) return parseInt(v) || 0;
                if (col === 'data_referencia') {
                    return v ? v.split('/').reverse().join('') : (dir === 'asc' ? '99999999' : '');
                }
                return this._norm(v);
            };
            lista = lista.slice().sort((a, b) => {
                const va = chave(a), vb = chave(b);
                return va < vb ? -sinal : va > vb ? sinal : 0;
            });
        }

        this._filtros.lvd.filtrada = lista;
        this._renderLivrosDesafios(lista, f);
    },

    ordenarLivros: function (col) {
        if (this._livrosSort.col === col) {
            this._livrosSort.dir = this._livrosSort.dir === 'asc' ? 'desc' : 'asc';
        } else {
            this._livrosSort = { col, dir: 'asc' };
        }
        this._aplicarFiltros('lvd');
    },

    _statusStyle: function (s) {
        const map = {
            'lido':     'background:#d4edda;color:#155724',
            'lendo':    'background:#cce5ff;color:#004085',
            'nao lido': 'background:#f8d7da;color:#b30000',
        };
        return map[this._norm(s)] || 'background:#fff3cd;color:#856404';
    },

    _renderLivrosDesafios: function (lista, f) {
        const container = $('#lvdResultado');

        if (!this._livros.length) {
            container.html('<p class="text-muted">Nenhum livro encontrado nos desafios.</p>');
            return;
        }

        // Totais por desafio sempre sobre a lista completa (não sobre o filtro)
        const totais = {};
        this._livros.forEach(item => {
            if (f.desafio && item.tematica !== f.desafio) return;
            if (!totais[item.tematica]) totais[item.tematica] = { total: 0, lidos: 0 };
            totais[item.tematica].total++;
            if (item.status_leitura === 'Lido') totais[item.tematica].lidos++;
        });

        const self   = this;
        const thBase = 'padding:7px 10px;border-bottom:2px solid #dee2e6;cursor:pointer;user-select:none;white-space:nowrap';
        function th(col, label, align) {
            const ind = self._livrosSort.col === col ? (self._livrosSort.dir === 'asc' ? ' ↑' : ' ↓') : '';
            return `<th style="${thBase};text-align:${align || 'left'}" title="Clique para ordenar"
                        onclick="desafios.ordenarLivros('${col}')">${label}${ind}</th>`;
        }

        let html = this._contador(lista.length, this._livros.length, 'livro', 'livros');

        if (!lista.length) {
            html += '<p class="text-muted small">Nenhum livro encontrado com os filtros selecionados.</p>';
        } else {
            html += `<div style="max-height:600px;overflow:auto;border:1px solid #dee2e6;border-radius:4px">
                <table style="width:100%;border-collapse:collapse;font-size:0.85rem">
                    <thead style="background:#f8f9fa;position:sticky;top:0;z-index:1">
                        <tr>
                            ${th('tematica',        'Desafio')}
                            ${th('sequencia',       '#', 'center')}
                            ${th('titulo',          'Título')}
                            ${th('autor',           'Autor')}
                            ${th('status_leitura',  'Status', 'center')}
                            ${th('categoria',       'Categoria')}
                            ${th('tema',            'Tema')}
                            ${th('paginas',         'Páginas', 'center')}
                            ${th('data_referencia', 'Data', 'center')}
                        </tr>
                    </thead>
                    <tbody>`;

            let ultimaTematica = null;
            let bgAlterna      = false;

            lista.forEach(item => {
                if (item.tematica !== ultimaTematica) {
                    ultimaTematica = item.tematica;
                    bgAlterna      = !bgAlterna;
                }

                const rowBg = bgAlterna ? 'background:#fafafa' : '';

                html += `<tr style="border-bottom:1px solid #dee2e6;${rowBg}">
                    <td style="padding:6px 10px;font-weight:500;max-width:200px;word-break:break-word">${item.tematica || ''}</td>
                    <td style="padding:6px 10px;text-align:center;color:#6c757d;font-size:0.8rem;white-space:nowrap">Leitura ${item.sequencia}</td>
                    <td style="padding:6px 10px;max-width:260px;word-break:break-word">${item.titulo || ''}</td>
                    <td style="padding:6px 10px;color:#555;max-width:180px;word-break:break-word">${item.autor || '—'}</td>
                    <td style="padding:6px 10px;text-align:center;white-space:nowrap">
                        <span style="padding:2px 8px;border-radius:4px;font-size:0.78rem;font-weight:600;${this._statusStyle(item.status_leitura)}">
                            ${item.status_leitura || '—'}
                        </span>
                    </td>
                    <td style="padding:6px 10px;color:#555;max-width:160px;word-break:break-word">${item.categoria || '—'}</td>
                    <td style="padding:6px 10px;color:#555;max-width:160px;word-break:break-word">${item.tema || '—'}</td>
                    <td style="padding:6px 10px;text-align:center;white-space:nowrap">${item.paginas || '—'}</td>
                    <td style="padding:6px 10px;text-align:center;font-size:0.8rem;white-space:nowrap">${item.data_referencia || '—'}</td>
                </tr>`;
            });

            html += '</tbody></table></div>';
        }

        // Rodapé com totais por desafio
        html += '<div style="margin-top:16px;border-top:1px solid #dee2e6;padding-top:12px">';
        Object.entries(totais).forEach(([tematica, t]) => {
            const faltam = t.total - t.lidos;
            const pct    = t.total > 0 ? ((t.lidos / t.total) * 100).toFixed(1) : '0.0';
            const cor    = parseFloat(pct) >= 100 ? '#155724' : parseFloat(pct) >= 50 ? '#856404' : '#721c24';
            const bg     = parseFloat(pct) >= 100 ? '#d4edda'  : parseFloat(pct) >= 50 ? '#fff3cd'  : '#f8d7da';
            html += `
                <div style="margin-bottom:10px">
                    <div style="display:flex;align-items:center;gap:10px;font-size:0.83rem;margin-bottom:4px">
                        <span style="font-weight:600;min-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"
                              title="${tematica}">${tematica}</span>
                        <span style="flex:1;background:#e9ecef;border-radius:4px;height:10px;overflow:hidden">
                            <span style="display:block;width:${pct}%;height:100%;background:${parseFloat(pct) >= 100 ? '#28a745' : '#6f42c1'};border-radius:4px"></span>
                        </span>
                        <span style="padding:1px 8px;border-radius:4px;background:${bg};color:${cor};font-weight:bold;font-size:0.8rem">${pct}%</span>
                        <span style="color:#555;white-space:nowrap">${t.lidos} lid${t.lidos !== 1 ? 'os' : 'o'} · ${faltam} falt${faltam !== 1 ? 'am' : 'a'} de ${t.total}</span>
                    </div>
                </div>`;
        });
        html += '</div>';

        container.html(html);
    },

    // ─── DESAFIOS EM ANDAMENTO (dashboard inline) ─────────────────
    // Renderiza na div #desafiosAndamentoContainer se existir

    _andamento: [],

    carregarAndamento: async function () {
        const el = document.getElementById('desafiosAndamentoContainer');
        if (!el) return;

        el.innerHTML = '<p class="text-muted small" style="margin:6px 0">Carregando...</p>';

        try {
            const anoLeitura = this._lerAnoLeitura('dsa');
            const resp = await fetch('/php/api/base/menu_lateral/desafios/listar_desafios.php?ativos=1'
                                     + `&ano_leitura=${encodeURIComponent(anoLeitura)}`);
            const json = await resp.json();

            this._andamento = (json.status ? json.data : []).filter(d => d.situacao === 'Em andamento');
            this._anoLeituraCarregado.dsa = anoLeitura;

            if (this._andamento.length === 0) {
                el.innerHTML = '<p class="text-muted small" style="margin:6px 0">Nenhum desafio em andamento.</p>';
                return;
            }

            this._montarFiltros('#desafiosAndamentoContainer', 'dsa', [
                { key: 'tematica', tipo: 'texto',  label: 'Desafio', width: 220, placeholder: 'Digite o desafio...' },
                { key: 'ano',      tipo: 'select', label: 'Ano',     width: 110,
                  opcoes: this._opcoesUnicas(this._andamento, 'ano').reverse() },
                this._campoAnoLeitura(json.anos_leitura),
            ], this.filtrarAndamento);

            this._aplicarFiltros('dsa');
        } catch (e) {
            console.error('Erro ao carregar desafios em andamento:', e);
            el.innerHTML = '<div class="alert alert-danger py-1 mb-0" style="font-size:0.82rem">Erro ao carregar.</div>';
        }
    },

    filtrarAndamento: function (f) {
        if ((f.ano_leitura || '') !== this._anoLeituraCarregado.dsa) {
            this.carregarAndamento();
            return;
        }
        const lista = this._andamento.filter(d =>
            this._contem(`${d.tematica || ''} ${d.descricao || ''}`, f.tematica) &&
            (!f.ano || String(d.ano) === f.ano)
        );

        let html = this._contador(lista.length, this._andamento.length, 'desafio', 'desafios');

        if (!lista.length) {
            $('#dsaResultado').html(html + '<p class="text-muted small">Nenhum desafio encontrado com os filtros selecionados.</p>');
            return;
        }

        html += `<div style="overflow-x:auto">
            <table style="width:100%;border-collapse:collapse;font-size:0.82rem">
                <thead style="background:#f8f9fa">
                    <tr>
                        <th style="padding:4px 8px;border-bottom:1px solid #dee2e6">Desafio</th>
                        <th style="padding:4px 8px;border-bottom:1px solid #dee2e6;text-align:center">Meta</th>
                        <th style="padding:4px 8px;border-bottom:1px solid #dee2e6;text-align:center">Lidos</th>
                        <th style="padding:4px 8px;border-bottom:1px solid #dee2e6;min-width:120px">Progresso</th>
                    </tr>
                </thead>
                <tbody>`;

        lista.forEach(d => {
            const meta  = parseInt(d.meta_livros) || 0;
            const lidos = parseInt(d.livros_lidos) || 0;
            const pct   = meta > 0 ? Math.min((lidos / meta) * 100, 100).toFixed(1) : null;

            html += `<tr style="border-bottom:1px solid #f0f0f0">
                <td style="padding:4px 8px;font-weight:500">${d.tematica || ''}</td>
                <td style="padding:4px 8px;text-align:center">${meta || '—'}</td>
                <td style="padding:4px 8px;text-align:center;color:#28a745;font-weight:bold">${lidos}</td>
                <td style="padding:4px 8px">
                    ${pct !== null
                        ? `<div style="display:flex;align-items:center;gap:5px">
                               <div style="flex:1;background:#e9ecef;border-radius:4px;height:7px;overflow:hidden">
                                   <div style="width:${pct}%;background:#28a745;height:100%;border-radius:4px"></div>
                               </div>
                               <span style="font-size:0.78rem">${pct}%</span>
                           </div>`
                        : '—'}
                </td>
            </tr>`;
        });

        html += '</tbody></table></div>';
        $('#dsaResultado').html(html);
    },

    // ─── PRÊMIOS LITERÁRIOS (laureados, ex.: Nobel) ──────────────
    // Colunas do livro (Título, Autor, Tema, Páginas, Status) só aparecem
    // quando algum laureado já tem livro preenchido na tabela.

    _premios: [],

    carregarPremios: async function () {
        const container = $('#premiosDesafiosContainer');
        if (!container.length) return;
        container.html('<p class="text-muted small">Carregando...</p>');

        try {
            const resp = await fetch('/php/api/base/menu_lateral/desafios/listar_premios_desafios.php');
            const json = await resp.json();

            if (!json.status) {
                container.html(`<div class="alert alert-warning">${this._esc(json.error || 'Erro ao carregar.')}</div>`);
                return;
            }

            this._premios = json.data || [];

            this._montarFiltros('#premiosDesafiosContainer', 'prm', [
                { key: 'premio',   tipo: 'select', label: 'Prêmio',   width: 230,
                  opcoes: this._opcoesUnicas(this._premios, 'premio') },
                { key: 'laureado', tipo: 'texto',  label: 'Laureado', width: 200, placeholder: 'Digite o nome...' },
                { key: 'ano',      tipo: 'texto',  label: 'Ano',      width: 90,  placeholder: 'Ex: 1990' },
                { key: 'pais',     tipo: 'select', label: 'País',     width: 170,
                  opcoes: this._opcoesUnicas(this._premios, 'pais') },
                { key: 'genero',   tipo: 'select', label: 'Gênero',   width: 120,
                  opcoes: this._opcoesUnicas(this._premios, 'genero') },
                { key: 'livro',    tipo: 'select', label: 'Livro',    width: 150,
                  opcoes: [{ v: 'com', t: 'Com livro' }, { v: 'sem', t: 'Sem livro' }] },
            ], this.filtrarPremios);

            this._aplicarFiltros('prm');
        } catch (e) {
            console.error('Erro ao carregar prêmios:', e);
            container.html('<div class="alert alert-danger">Erro ao carregar dados.</div>');
        }
    },

    filtrarPremios: function (f) {
        const lista = this._premios.filter(p =>
            (!f.premio || p.premio === f.premio) &&
            this._contem(p.laureado, f.laureado) &&
            (!f.ano    || String(p.ano || '').indexOf(f.ano) !== -1) &&
            (!f.pais   || p.pais === f.pais) &&
            (!f.genero || p.genero === f.genero) &&
            (!f.livro  || (f.livro === 'com' ? !!p.titulo : !p.titulo))
        );
        this._renderPremios(lista);
    },

    _renderPremios: function (lista) {
        const container = $('#prmResultado');

        if (!this._premios.length) {
            container.html('<p class="text-muted">Nenhum prêmio cadastrado.</p>');
            return;
        }

        const esc       = v => this._esc(v);
        const comLivro  = this._premios.some(p => p.titulo);   // mostra colunas do livro?
        const thSt      = 'padding:7px 10px;border-bottom:2px solid #dee2e6;white-space:nowrap';
        const td        = 'padding:6px 10px';

        // Um laureado pode ter várias linhas (uma por livro)
        let html = this._contador(lista.length, this._premios.length, 'registro', 'registros');

        if (!lista.length) {
            container.html(html + '<p class="text-muted small">Nenhum laureado encontrado com os filtros selecionados.</p>');
            return;
        }

        html += `<div style="max-height:600px;overflow:auto;border:1px solid #dee2e6;border-radius:4px">
            <table style="width:100%;border-collapse:collapse;font-size:0.85rem">
                <thead style="background:#f8f9fa;position:sticky;top:0;z-index:1">
                    <tr>
                        <th style="${thSt};text-align:left">Prêmio</th>
                        <th style="${thSt};text-align:center">Ano</th>
                        <th style="${thSt};text-align:left">Laureado</th>
                        <th style="${thSt};text-align:left">País</th>
                        <th style="${thSt};text-align:center">Gênero</th>
                        <th style="${thSt};text-align:left">Observação</th>
                        ${comLivro ? `
                        <th style="${thSt};text-align:left">Título</th>
                        <th style="${thSt};text-align:left">Autor</th>
                        <th style="${thSt};text-align:left">Tema</th>
                        <th style="${thSt};text-align:center">Páginas</th>
                        <th style="${thSt};text-align:center">Status</th>` : ''}
                    </tr>
                </thead>
                <tbody>`;

        lista.forEach(p => {
            html += `<tr style="border-bottom:1px solid #dee2e6">
                <td style="${td};font-weight:500">${esc(p.premio)}</td>
                <td style="${td};text-align:center">${esc(p.ano || '—')}</td>
                <td style="${td}">${esc(p.laureado || '—')}</td>
                <td style="${td};color:#555">${esc(p.pais || '—')}</td>
                <td style="${td};text-align:center;color:#555">${esc(p.genero || '—')}</td>
                <td style="${td};color:#555;max-width:220px;word-break:break-word">${esc(p.observacao || '')}</td>
                ${comLivro ? `
                <td style="${td};max-width:240px;word-break:break-word">${esc(p.titulo || '—')}</td>
                <td style="${td};color:#555">${esc(p.titulo ? (p.autor || p.laureado || '—') : '—')}</td>
                <td style="${td};color:#555">${esc(p.tema || '—')}</td>
                <td style="${td};text-align:center">${esc(p.paginas || '—')}</td>
                <td style="${td};text-align:center;white-space:nowrap">
                    ${p.status_leitura
                        ? `<span style="padding:2px 8px;border-radius:4px;font-size:0.78rem;font-weight:600;${this._statusStyle(p.status_leitura)}">${esc(p.status_leitura)}</span>`
                        : '—'}
                </td>` : ''}
            </tr>`;
        });

        html += '</tbody></table></div>';
        container.html(html);
    },

    // ─── INCLUIR LIVRO NO DESAFIO ────────────────────────────────

    _timerBuscaLivro: null,
    _ultimasBuscasLivros: [],

    iniciarModalLivroDesafio: function () {
        this._limparLivroDesafio();
        $('#ld_busca_titulo').prop('disabled', true).attr('placeholder', 'Selecione a origem primeiro');
        const seq = $('#ld_sequencia').empty().append('<option value="">—</option>');
        for (let i = 1; i <= 60; i++) seq.append(`<option value="${i}">${i}</option>`);
        $('#ld_natureza').val('');
        $('#ld_mensagem').empty();
        this.carregarLocaisLivroDesafio();
        this.carregarDesafiosSelect();
    },

    _limparLivroDesafio: function () {
        clearTimeout(this._timerBuscaLivro);
        this._ultimasBuscasLivros = [];
        $('#ld_busca_titulo').val('');
        $('#ld_sugestoes').hide().empty();
        $('#ld_id_livro').val('');
        $('#ld_painel_dados').hide();
        $('#ld_autor, #ld_sexo, #ld_paginas, #ld_nacionalidade, #ld_tema, #ld_status').val('');
    },

    // ─── Origem (tabela LocalLeitura), igual ao TBR ──────────────
    carregarLocaisLivroDesafio: async function () {
        const sel = $('#ld_local').html('<option value="">Selecione a origem...</option>');
        try {
            const resp = await fetch('/php/api/base/menu_lateral/leiturasColetivas/listar_local_leitura.php');
            const json = await resp.json();
            (json.status ? (json.data || []) : []).forEach(l => {
                sel.append(`<option value="${this._esc(l.vLocal_Leitura)}"
                                    data-id="${parseInt(l.id)}"
                                    data-tabela="${this._esc(l.vTabelaVinculada)}">${this._esc(l.vLocal_Leitura)}</option>`);
            });
        } catch (e) {
            console.error('Erro ao carregar origens:', e);
        }
    },

    onLocalLivroDesafioChange: function () {
        this._limparLivroDesafio();
        const temOrigem = !!$('#ld_local').val();
        $('#ld_busca_titulo')
            .prop('disabled', !temOrigem)
            .attr('placeholder', temOrigem ? 'Digite pelo menos 3 letras...' : 'Selecione a origem primeiro');
        if (temOrigem) $('#ld_busca_titulo').trigger('focus');
    },

    carregarDesafiosSelect: async function () {
        try {
            const resp = await fetch('/php/api/base/menu_lateral/desafios/listar_desafios.php?ativos=1');
            const json = await resp.json();
            const lista = json.status ? (json.data || []) : [];
            const sel = $('#ld_nome_desafio').html('<option value="">— Selecione —</option>');
            lista.forEach(d => {
                sel.append(`<option value="${d.tematica}">${d.tematica}${d.ano ? ' (' + d.ano + ')' : ''}</option>`);
            });
        } catch (e) {
            console.error('Erro ao carregar desafios:', e);
        }
    },

    buscarLivroDesafio: function (valor) {
        const q   = (valor || '').trim();
        const box = $('#ld_sugestoes');

        // Ao digitar de novo, o livro escolhido antes deixa de valer
        $('#ld_id_livro').val('');
        $('#ld_painel_dados').hide();
        clearTimeout(this._timerBuscaLivro);

        if (q.length < 3) {
            box.hide().empty();
            return;
        }

        this._timerBuscaLivro = setTimeout(() => this._buscarLivroDesafioAgora(q), 300);
    },

    // Busca o livro na tabela da origem escolhida (mesmo endpoint do TBR)
    _buscarLivroDesafioAgora: async function (q) {
        const box    = $('#ld_sugestoes');
        const tabela = $('#ld_local option:selected').data('tabela') || '';
        if (!tabela) { box.hide().empty(); return; }

        box.show().html('<div style="padding:8px 10px;color:#6c757d;font-size:0.85rem">Buscando...</div>');

        try {
            const body = new FormData();
            body.append('tabela',    tabela);
            body.append('titulo',    q);
            body.append('releitura', 'todos');

            const resp = await fetch('/php/api/base/menu_lateral/TBR/buscar_livro_tbr.php', { method: 'POST', body });
            const json = await resp.json();

            // Ignora respostas atrasadas (o texto ou a origem mudaram)
            if ($('#ld_busca_titulo').val().trim() !== q ||
                ($('#ld_local option:selected').data('tabela') || '') !== tabela) return;

            if (!json.status || !json.data || !json.data.length) {
                box.html(`<div style="padding:8px 10px;color:#6c757d;font-size:0.85rem">
                              ${this._esc(json.error || 'Nenhum livro encontrado nesta origem.')}</div>`);
                return;
            }

            this._ultimasBuscasLivros = json.data;
            this._renderSugestoesLivro(json.data);
        } catch (e) {
            console.error('Erro ao buscar livros:', e);
            box.html('<div style="padding:8px 10px;color:#dc3545;font-size:0.85rem">Erro ao buscar.</div>');
        }
    },

    _renderSugestoesLivro: function (lista) {
        const box = $('#ld_sugestoes');
        let html = '';
        lista.forEach((l, idx) => {
            const info = [l.autor, l.paginas ? `${l.paginas} pág.` : '', l.status]
                .filter(Boolean).map(v => this._esc(v)).join(' · ');
            html += `
                <div style="padding:7px 10px;cursor:pointer;border-bottom:1px solid #f0f0f0;font-size:0.85rem"
                     onclick="desafios.selecionarLivroDesafio(${idx})"
                     onmouseover="this.style.background='#f8f9fa'"
                     onmouseout="this.style.background=''">
                    <div style="font-weight:500">${this._esc(l.titulo)}</div>
                    ${info ? `<div style="font-size:0.78rem;color:#6c757d">${info}</div>` : ''}
                </div>`;
        });
        box.html(html).show();
    },

    selecionarLivroDesafio: function (idx) {
        const livro = (this._ultimasBuscasLivros || [])[idx];
        if (!livro) return;

        $('#ld_busca_titulo').val(livro.titulo);
        $('#ld_id_livro').val(livro.id);
        $('#ld_sugestoes').hide().empty();

        $('#ld_autor').val(livro.autor || '');
        $('#ld_sexo').val(livro.sexo_autor || '');
        $('#ld_paginas').val(livro.paginas || '');
        $('#ld_nacionalidade').val(livro.pais || '');
        $('#ld_tema').val(livro.tema || '');
        $('#ld_status').val(livro.status || '');
        $('#ld_painel_dados').show();
    },

    salvarLivroDesafio: async function () {
        const optLocal     = $('#ld_local option:selected');
        const id_livro     = $('#ld_id_livro').val();
        const nome_desafio = $('#ld_nome_desafio').val();
        const sequencia    = $('#ld_sequencia').val();

        if (!optLocal.val()) { this._msg('ld', 'danger', 'Selecione a origem do livro.'); return; }
        if (!id_livro)       { this._msg('ld', 'danger', 'Selecione um livro da lista de sugestões.'); return; }
        if (!nome_desafio)   { this._msg('ld', 'danger', 'Selecione o nome do desafio.'); return; }
        if (!sequencia)      { this._msg('ld', 'danger', 'Selecione a sequência.'); return; }

        const body = new FormData();
        body.append('id_livro',         id_livro);
        body.append('id_local',         optLocal.data('id'));
        body.append('local_leitura',    optLocal.val());
        body.append('titulo',           $('#ld_busca_titulo').val().trim());
        body.append('nome_desafio',     nome_desafio);
        body.append('sequencia',        sequencia);
        body.append('natureza_desafio', $('#ld_natureza').val().trim());

        try {
            const resp = await fetch('/php/api/base/menu_lateral/desafios/create_desafio_leitura.php', {
                method: 'POST', body
            });
            const json = await resp.json();

            if (!json.status) {
                this._msg('ld', 'danger', json.error || 'Erro ao incluir.');
                return;
            }

            $('#modalLivroDesafio').modal('hide');
            Swal.fire({
                title: 'Incluído!',
                text: 'Livro incluído no desafio com sucesso.',
                icon: 'success',
                confirmButtonText: 'OK',
                confirmButtonColor: '#28a745'
            }).then(() => {
                if ($('#livrosDesafiosContainer').length) desafios.carregarLivrosDesafios();
            });
        } catch (e) {
            console.error('Erro ao incluir livro no desafio:', e);
            this._msg('ld', 'danger', 'Erro inesperado. Tente novamente.');
        }
    },

};

window.desafios = desafios;
