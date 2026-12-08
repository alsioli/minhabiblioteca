
<script src="https://code.jquery.com/jquery-3.6.0.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/popper.js@1.16.1/dist/umd/popper.min.js"></script>
<script src="https://cdn.jsdelivr.net/npm/bootstrap@4.6.2/dist/js/bootstrap.min.js"></script>


<script src="/php/pages/base/components/menu_lateral/index.js"></script>


<aside class="menu-lateral" id="menuLateral">
    <div id="btnFecharMenu"
         onclick="toggleMenu()"
         style="display:none;text-align:right;padding:4px 8px 12px;cursor:pointer;font-size:1.4rem;line-height:1;color:#6a2bbf">
        &times;
    </div>
    <nav>

        <div class="grupo">
            <button class="botao-menu">Biblioteca</button>
                <ul class="submenu">
                    <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalNovoLivro()">Cadastro de livro</a></li>
                    <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalAtualizarLivro()">Alterar cadastro</a></li>
                    <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalConsultarLivro()">Consultar livro</a></li>
                    <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalCadastroAutor()">Cadastrar Autor</a></li>
                    <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalListaEscritores()">Lista de Escritores</a></li>
                </ul>
        </div>

        <div class="grupo">
            <button class="botao-menu">Leituras Coletivas</button>
            <ul>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalNovaLC()">Cadastro de Grupo de LC</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalNovaCronogramaLC()">Nova LC</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirCronogramaLC()">Acompanhamento das LC´s</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirLcsAtuais()">LC´s Atuais</a></li>
            </ul>
        </div>

        <div class="grupo">
            <button class="botao-menu">Minhas leituras</button>
            <ul>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalComecarLivro()">Começando um livro</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalAtualizandoLeitura()">Atualizando a leitura atual</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalMinhasImpressoes()">Incluir Minhas Impressões</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalTBRMensal()">Cadastro TBR Mensal</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalFraseFavorita()">Incluir Citações Favoritas</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalResenha()">Incluir Minhas Resenhas</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalAtualizarLeituras()">Atualizar Leituras</a></li>
            </ul>
        </div>

        <div class="grupo">
            <button class="botao-menu">Consultas</button>
            <ul>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirConsultaGeral()">Consulta Geral</a></li>
                    <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirConsultaEmprestimos()">Consulta Empréstimos Geral</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirConsultaImpressoes()">Minhas Impressões</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirConsultaCitacoes()">Minhas Citações Favoritas</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirConsultaResenhas()">Minhas Resenhas</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirMinhaTBR()">Minha TBR</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirLeiturasAndamento()">Leituras em Andamento</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirLeiturasMes()">Leituras do Mês</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirLeiturasAno()">Leituras por Ano</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirNacionalidade()">Livros por Nacionalidade</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirRaca()">Livros por Raça</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirEstatisticasLivros()">Livros e Ebooks — Estatísticas</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirListaPorAutor()">Lista por Autor</a></li>
            </ul>
        </div>

        <div class="grupo">
            <button class="botao-menu">Desafios</button>
            <ul>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalNovoDesafio()">Cadastro de desafios</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirModalLivroDesafio()">Incluir livro no desafio</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirAcompanhamentoDesafios()">Acompanhamento de desafios</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirDesafiosAndamento()">Desafios em andamento</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirLivrosDesafios()">Livros dos desafios</a></li>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirPremiosDesafios()">Prêmios literários</a></li>
            </ul>
        </div>

        <div class="grupo">
            <button class="botao-menu">Gráficos</button>
            <ul>
                <li><a class="btn-submenu" href="#" onclick="menuLateral.abrirGraficos()">Gráficos de Leituras</a></li>
            </ul>
        </div>
    </nav>
</aside>


