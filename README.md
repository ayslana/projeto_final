# projeto_final

Chat monitorado em JavaScript. Requisitos: Node.js 18.17+ e Docker Compose para o broker. A aplicação usa apenas módulos nativos do Node.js; ESLint e Prettier são dependências de desenvolvimento.

## Executar localmente

```bash
cp .env.example .env
docker compose up -d
npm start
```

Se o `.env` já existir, mantenha a configuração local. Com as portas do modelo:

- Início: http://localhost:3001 (acessos para chat, espião e mediador).
- Usuário: http://localhost:3001/chat (abra duas abas com nomes diferentes).
- Espião: http://localhost:3001/spy (configure as palavras suspeitas).
- Mediador: http://localhost:5000.

Cada tela tem um link para voltar ao início. Sem `.env`, o chat usa a porta padrão 3000.

Envie uma mensagem normal e depois uma mensagem contendo uma palavra configurada. A conversa deve aparecer nos usuários e o alerta no mediador. Aguarde o broker iniciar antes de testar. `Ctrl+C` encerra os três processos Node.js; `docker compose down` encerra o broker.

## Broker em máquina remota — exigência do enunciado

Execute `docker compose up -d` na máquina remota. Libere a porta TCP 61613 apenas para os endereços das máquinas da demonstração. Na máquina dos processos Node.js, copie `.env.example` para `.env` e altere `BROKER_HOST` para o IP da máquina remota. Ajuste as credenciais conforme a configuração do broker. Não deixe o broker exposto publicamente.

Para distribuir também os processos, execute `npm run gateway`, `npm run mediator` e `npm run chat` nas máquinas desejadas, configurando `RPC_URL` com o endereço do gateway e `HOST=0.0.0.0` para receber conexões externas. Os links da interface usam o mesmo hostname acessado e as portas `CHAT_PORT` e `MEDIATOR_PORT`; se os serviços estiverem em máquinas diferentes, abra cada endereço diretamente.

## Organização e lint

Instale as ferramentas de desenvolvimento com `npm ci`. O projeto mantém ESLint 8 para compatibilidade com o Node.js 18.17 informado em `package.json`.

O `package.json` define os comandos, as dependências e a versão mínima do Node.js. O `.prettierrc.json` define o estilo de formatação. Esses arquivos usam JSON, que não aceita comentários; o `package-lock.json` registra as versões instaladas e é gerado pelo npm.

```bash
npm run lint
npm run lint:fix
npm run check
```

`lint` verifica o JavaScript dos servidores, dos testes e do script dentro de `index.html`, além da formatação dos arquivos. `lint:fix` aplica as correções automáticas e formata o projeto. `check` executa o lint e os testes.

Para executar somente a formatação, use `npm run format`; para verificar sem alterar arquivos, use `npm run format:check`. O Prettier padroniza JavaScript, HTML/CSS, JSON, YAML e Markdown com dois espaços de indentação. Arquivos locais `.env`, dependências e arquivos gerados de ferramentas são ignorados.

## Testes

```bash
npm test
```

Os testes são locais e não atestam integração com ActiveMQ. Para validar a integração, use as três telas com broker real e confira o estado de publicação no espião. A inscrição do mediador é durável; use somente uma instância por `MEDIATOR_ID`. A entrega exige que o broker realmente execute em outra máquina; executar tudo em localhost é apenas uma demonstração local.

## Limites de uso

Aplicação acadêmica em rede confiável, sem autenticação de usuários ou TLS. O espião pode ver todas as mensagens e configurar palavras; todos os participantes devem estar cientes do monitoramento. Qualquer palavra configurada aciona o alerta; todas as correspondências são registradas. Comparação ignora caixa, preserva acentos e usa palavras inteiras. As telas retêm até 200 mensagens/alertas em memória. Falhas RPC são exibidas e não são reenviadas automaticamente. A inscrição durável conserva alertas publicados enquanto o mediador está offline, após sua primeira inscrição. O ACK confirma recebimento pelo processo mediador, sem persistência do histórico da tela após reinício.
