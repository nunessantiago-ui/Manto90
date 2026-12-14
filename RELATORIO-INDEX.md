# Relatório técnico — `public/index.html`

## 1. Finalidade
O `index.html` é a página principal pública da MANTO90. Ele apresenta a marca, direciona o visitante ao catálogo, mostra os produtos cadastrados e permite iniciar o processo de compra.

## 2. Estrutura do documento
- `head`: define idioma, codificação UTF-8, responsividade, cor do navegador, título e carregamento de fontes e CSS.
- Faixa de anúncio: elemento `#announcement`, cujo conteúdo é carregado das configurações do banco de dados.
- Cabeçalho: marca MANTO90, navegação para Início/Camisas/Sobre e botão da sacola.
- Hero: chamada principal, texto e botão para navegar até o catálogo.
- Faixa de identidade: reforça a comunicação visual e o tema futebolístico.
- Catálogo: filtros de categoria e grade `#productGrid`, preenchida dinamicamente.
- Sobre: texto institucional e link para o Instagram.
- Rodapé: texto institucional e acesso ao painel administrativo.
- Sacola lateral: lista de itens, total e formulário de identificação do cliente.
- Modal de produto: foto, descrição, preço, seleção de tamanho e quantidade.
- `store.js`: controla carregamento de dados, filtros, modal, carrinho e envio de pedido.

## 3. Elementos dinâmicos
O HTML usa IDs como `heroTitle`, `heroText`, `productGrid`, `cartItems`, `cartTotal` e `aboutText`. O JavaScript localiza esses elementos e atualiza seu conteúdo sem exigir edição manual do arquivo.

Os textos da loja vêm de `/api/store`, que consulta a tabela `settings`. Os produtos vêm da tabela `products`. Assim, o administrador consegue editar o conteúdo no painel sem abrir o `index.html`.

## 4. Fluxo de compra
1. O cliente escolhe uma camisa no catálogo.
2. Abre o modal do produto.
3. Seleciona tamanho e quantidade.
4. Adiciona o item à sacola.
5. Informa nome, telefone e endereço/cidade.
6. O sistema registra o pedido no banco.
7. Se o WhatsApp estiver configurado, abre uma conversa com o resumo do pedido.

## 5. Identidade visual
O CSS aplica fundo escuro, detalhes dourados, tipografia condensada nos títulos e layout adaptável a telas menores. O objetivo é preservar a proposta visual preta e dourada da MANTO90.

## 6. Segurança e limites
A autenticação administrativa não é feita no `index.html`. Ela fica no servidor (`server.js`), com hash de senha usando bcrypt e sessão protegida por cookie. Isso evita expor a senha no código público.

O arquivo principal não processa pagamento. O pedido é registrado e encaminhado ao WhatsApp para confirmação. Para pagamentos online, será necessária integração específica com um provedor.

## 7. Melhorias recomendadas antes de publicar
- Adicionar política de privacidade, termos de compra, frete e trocas.
- Adicionar proteção CSRF e limitação de tentativas de login.
- Implementar validação mais rigorosa de dados e tratamento de imagens.
- Criar backups automáticos do banco de dados e das imagens.
- Configurar domínio, HTTPS e hospedagem Node.js com disco persistente.
- Testar compra, estoque, sessões, upload e painel em celular e computador.
