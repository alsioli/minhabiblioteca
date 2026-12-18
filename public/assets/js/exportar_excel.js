// ─────────────────────────────────────────────────────────────
// Exportar tabelas para Excel (barra no topo da página inicial)
//
// Dropdown com as tabelas do banco (API exportar_tabelas.php).
// "Todas as tabelas" gera um único .xlsx com uma aba por tabela.
// O arquivo é montado no navegador com SheetJS, baixado só na 1ª vez.
// ─────────────────────────────────────────────────────────────

var exportadorExcel = {

    _api: '/php/api/base/main/exportar_tabelas.php',
    _tabelas: [],
    _xlsxPromise: null,

    // Preenche o dropdown (chamado ao montar a página inicial)
    iniciar: async function () {
        const sel = document.getElementById('exp_tabela');
        if (!sel) return;

        try {
            const resp = await fetch(`${this._api}?acao=listar`);
            const json = await resp.json();
            if (!json.status) throw new Error(json.error || 'Erro ao listar tabelas.');

            this._tabelas = (json.data || []).slice()
                .sort((a, b) => a.rotulo.localeCompare(b.rotulo, 'pt-BR'));

            const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
            let html = '<option value="">Selecione a tabela...</option>'
                     + '<option value="__todas__">Todas as tabelas (uma aba para cada)</option>';
            this._tabelas.forEach(t => {
                html += `<option value="${esc(t.tabela)}">${esc(t.rotulo)} (${t.linhas})</option>`;
            });
            sel.innerHTML = html;
            sel.disabled  = false;
        } catch (e) {
            console.error('exportadorExcel.iniciar:', e);
            sel.innerHTML = '<option value="">Erro ao carregar tabelas</option>';
        }
    },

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

    _buscarTabela: async function (tabela) {
        const resp = await fetch(`${this._api}?tabela=${encodeURIComponent(tabela)}`);
        const json = await resp.json();
        if (!json.status) throw new Error(json.error || `Erro ao ler ${tabela}.`);
        return json.data;
    },

    // ─── Conversão dos valores conforme o tipo da coluna no SQL Server ─
    _TIPOS_NUM:  ['int', 'bigint', 'smallint', 'tinyint', 'bit', 'decimal', 'numeric',
                  'float', 'real', 'money', 'smallmoney'],
    _TIPOS_DATA: ['date'],
    _TIPOS_HORA: ['datetime', 'datetime2', 'smalldatetime', 'datetimeoffset'],

    _converter: function (valor, tipo) {
        if (valor === null || valor === undefined) return null;
        if (this._TIPOS_NUM.includes(tipo)) {
            const n = Number(valor);
            return isNaN(n) ? valor : n;
        }
        if (this._TIPOS_DATA.includes(tipo) || this._TIPOS_HORA.includes(tipo)) {
            const m = String(valor).match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
            if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
            return valor;
        }
        const s = String(valor);
        return s.length > 32000 ? s.slice(0, 32000) + '…' : s;   // limite de célula do Excel: 32767
    },

    _montarAba: function (dados) {
        const cols   = dados.colunas;
        const linhas = [cols.map(c => c.nome)];
        (dados.linhas || []).forEach(l => linhas.push(l.map((v, i) => this._converter(v, cols[i].tipo))));

        const ws = XLSX.utils.aoa_to_sheet(linhas, { cellDates: true, dateNF: 'dd/mm/yyyy' });

        // Colunas datetime mostram a hora também
        cols.forEach((c, ci) => {
            if (!this._TIPOS_HORA.includes(c.tipo)) return;
            for (let r = 1; r < linhas.length; r++) {
                const cel = ws[XLSX.utils.encode_cell({ r, c: ci })];
                if (cel && cel.t === 'd') cel.z = 'dd/mm/yyyy hh:mm';
            }
        });

        // Largura pelo maior conteúdo (amostra de 300 linhas), entre 8 e 50
        ws['!cols'] = cols.map((c, ci) => {
            let max = c.nome.length;
            for (let r = 1; r < Math.min(linhas.length, 300); r++) {
                const v = linhas[r][ci];
                const len = v instanceof Date ? 16 : String(v == null ? '' : v).length;
                if (len > max) max = len;
            }
            return { wch: Math.max(8, Math.min(max + 2, 50)) };
        });

        if (ws['!ref']) ws['!autofilter'] = { ref: ws['!ref'] };
        return ws;
    },

    // Nome de aba válido no Excel: sem []:*?/\ , até 31 caracteres, único
    _nomeAba: function (nome, usados) {
        let base = String(nome).replace(/[\[\]:*?\/\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31) || 'Tabela';
        let n = base, i = 2;
        while (usados.has(n.toLowerCase())) {
            const suf = ` (${i++})`;
            n = base.slice(0, 31 - suf.length) + suf;
        }
        usados.add(n.toLowerCase());
        return n;
    },

    _aviso: function (titulo, texto, icone) {
        if (window.Swal) Swal.fire({ title: titulo, text: texto, icon: icone, confirmButtonText: 'OK' });
        else alert(`${titulo}\n${texto}`);
    },

    exportar: async function () {
        const sel   = document.getElementById('exp_tabela');
        const valor = sel ? sel.value : '';
        if (!valor) {
            this._aviso('Selecione uma tabela', 'Escolha no menu a tabela que deseja exportar, ou "Todas as tabelas".', 'info');
            return;
        }

        const todas  = valor === '__todas__';
        const alvo   = todas ? this._tabelas : this._tabelas.filter(t => t.tabela === valor);
        const btn    = document.getElementById('exp_botao');
        const txtBtn = btn ? btn.innerHTML : '';
        const progresso = txt => { if (btn) btn.innerHTML = txt; };

        if (btn) btn.disabled = true;
        try {
            progresso('Preparando...');
            await this._carregarXLSX();

            const wb     = XLSX.utils.book_new();
            const usados = new Set();
            const falhas = [];

            for (let i = 0; i < alvo.length; i++) {
                const t = alvo[i];
                progresso(todas ? `Exportando ${i + 1}/${alvo.length}...` : 'Exportando...');
                try {
                    const dados = await this._buscarTabela(t.tabela);
                    XLSX.utils.book_append_sheet(wb, this._montarAba(dados), this._nomeAba(t.rotulo, usados));
                } catch (e) {
                    console.error(`Exportar ${t.tabela}:`, e);
                    falhas.push(t.rotulo);
                }
            }

            if (!wb.SheetNames.length) {
                this._aviso('Erro', 'Não foi possível ler os dados para exportar.', 'error');
                return;
            }

            const h = new Date();
            const p = n => String(n).padStart(2, '0');
            const stamp = `${h.getFullYear()}-${p(h.getMonth() + 1)}-${p(h.getDate())}`;
            const nome  = todas ? 'biblioteca_todas_tabelas' : `biblioteca_${alvo[0].tabela}`;
            XLSX.writeFile(wb, `${nome}_${stamp}.xlsx`);

            if (falhas.length) {
                this._aviso('Exportado com avisos', `Não foi possível exportar: ${falhas.join(', ')}.`, 'warning');
            }
        } catch (e) {
            console.error('exportadorExcel.exportar:', e);
            this._aviso('Erro', 'Não foi possível gerar o Excel. Verifique a conexão com a internet.', 'error');
        } finally {
            if (btn) { btn.disabled = false; btn.innerHTML = txtBtn; }
        }
    },
};

window.exportadorExcel = exportadorExcel;
