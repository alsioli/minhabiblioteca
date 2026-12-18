<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title><?php echo $config->page_title; ?></title>

    <!-- Ícone da Página -->
    <link rel="icon" href="/public/favicon.ico">


    <!-- ========================== -->
    <!-- DEPENDÊNCIAS GLOBAIS -->
    <!-- ========================== -->

    <!-- jquery -->
    <!-- jQuery (versão 3.7.1 - mais recente) -->
    <script src="https://cdnjs.cloudflare.com/ajax/libs/jquery/3.7.1/jquery.min.js"></script>

    <!-- jQuery Cookie Plugin -->
    <script src="https://cdnjs.cloudflare.com/ajax/libs/jquery-cookie/1.4.1/jquery.cookie.min.js"></script>

    <!-- jQuery Mask Plugin -->
    <script src="https://cdnjs.cloudflare.com/ajax/libs/jquery.mask/1.14.16/jquery.mask.min.js"></script>

    <!-- jQuery Attach Range (não disponível no CDN público) -->
    <!-- Você precisará manter o arquivo local ou procurar alternativa -->
    <script src="/public/assets/libs/attrchange.js"></script> 
    <script src="/public/assets/libs/attrchange_ext.js"></script> 
    <script src="https://cdn.jsdelivr.net/npm/sweetalert2@11"></script>

    <!-- Exportar tabelas para Excel (barra da página inicial) -->
    <script src="/public/assets/js/exportar_excel.js"></script>


    <!-- Bootstrap -->
    <script src="https://code.jquery.com/jquery-3.6.0.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/popper.js@1.16.1/dist/umd/popper.min.js"></script>
    <script src="https://cdn.jsdelivr.net/npm/bootstrap@4.6.2/dist/js/bootstrap.min.js"></script>

     <!-- Bootstrap css -->
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/bootstrap@4.6.2/dist/css/bootstrap.min.css">

    <!-- CSS Fontes -->
    <link rel="stylesheet" type="text/css" href="/public/assets/css/fonts.css">

    <!-- Material Icons -->
    <link href="https://fonts.googleapis.com/icon?family=Material+Icons" rel="stylesheet">

    <!-- CSS Cores -->
    <link rel="stylesheet" type="text/css" href="/public/assets/css/colors.css">

    <!-- CSS Global -->
    <link rel="stylesheet" type="text/css" href="/public/assets/css/global.css">

    <!-- CSS Blocks -->
    <link rel="stylesheet" type="text/css" href="/public/assets/css/blocks.css">

    <!-- CSS Modifiers -->
    <link rel="stylesheet" type="text/css" href="/public/assets/css/modifiers.css">

    <!-- CSS Header -->
    <link rel="stylesheet" type="text/css" href="/public/assets/css/header.css">

    <!-- CSS Mobile (responsivo) -->
    <link rel="stylesheet" type="text/css" href="/public/assets/css/mobile.css">

    <!-- PWA -->
    <link rel="manifest" href="/public/manifest.json">
    <meta name="theme-color" content="#6a2bbf">
    <meta name="apple-mobile-web-app-capable" content="yes">
    <meta name="apple-mobile-web-app-title" content="Biblioteca">

    <script>
        function toggleMenu() {
            document.querySelector('.menu-lateral').classList.toggle('aberto');
            document.getElementById('menuBackdrop').classList.toggle('ativo');
        }

        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/public/service-worker.js');
        }
    </script>

</head>