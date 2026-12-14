# MANTO90 — Loja virtual

## Requisitos
- Node.js 18 ou superior
- npm

## Instalação
1. Extraia o projeto.
2. Abra o terminal dentro da pasta `manto90`.
3. Execute `npm install`.
4. Copie `.env.example` para `.env`.
5. Edite `.env`: defina uma senha forte em `ADMIN_PASSWORD`, uma chave aleatória longa em `SESSION_SECRET` e o WhatsApp da loja em `WHATSAPP_NUMBER`.
6. Execute `npm start`.
7. Abra `http://localhost:3000`.

Painel administrativo: `http://localhost:3000/admin`.

## Observações importantes
- A primeira inicialização cria o usuário definido em `ADMIN_USERNAME` e a senha definida em `ADMIN_PASSWORD`.
- O banco SQLite fica em `data/manto90.sqlite`; faça backup periódico dessa pasta.
- Imagens enviadas ficam em `uploads/`.
- Para publicar na internet, use hospedagem compatível com Node.js, HTTPS e armazenamento persistente. Configure `NODE_ENV=production`.
- Não envie o arquivo `.env` ao GitHub. Não use a senha de exemplo.
- Configure o número de WhatsApp no formato internacional, apenas números (ex.: 55 + DDD + número).
- Este projeto é uma base funcional inicial. Antes de receber pagamentos online, integrar um gateway e revisar política de privacidade, termos, frete, impostos e segurança operacional.
