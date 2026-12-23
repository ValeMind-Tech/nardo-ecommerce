# Área do Cliente — Documentação Técnica e Próximos Passos

Este documento resume o que foi entregue na branch `feat/area-cliente-poc`, como a solução foi estruturada e o que ainda precisa ser concluído antes de liberar a área do cliente em produção.

> **Estado atual:** toda a área do cliente nasce **desligada por padrão** (`CUSTOMER_AREA_ENABLED=0`). Enquanto a chave estiver desligada, nenhum link novo aparece na loja, todas as rotas novas respondem `HTTP 404` e o fluxo atual de compra sem cadastro (convidado/WhatsApp) permanece inalterado.

---

## 1. O que foi feito

### 1.1 Base de segurança e operação
- **Sessão e painel admin:** endurecimento da sessão do painel, cookie de dispositivo conhecido, logout seguro, limpeza de limites e cabeçalhos de segurança em `next.config.ts`.
- **Pedidos e entrada de dados:** validação do pedido antes da contagem de limites e normalização de telefone (`src/lib/phone.ts`).
- **Padronização de ambiente:** arquivo `.nvmrc` (Node 22), documentação de variáveis em `.env.example` (incluindo `TRUSTED_PROXY_HOPS` e `CUSTOMER_SECRET`) e aviso de cookie em ambiente sem HTTPS.

### 1.2 Banco de dados (migração aditiva)
- **Novas tabelas em SQLite (`src/lib/customer-schema.ts`):** `customers`, `customer_sessions`, `customer_tokens`, `customer_addresses` e `customer_consents`.
- **Vínculo opcional em `orders`:** coluna `customer_id` opcional para associar pedidos ao cliente logado sem afetar pedidos antigos ou de convidados.
- **Compatibilidade testada:** teste automatizado (`src/lib/customer-migration.test.ts`) garante migração limpa a partir do schema anterior (`src/lib/fixtures/schema-antigo.sql`).

### 1.3 Backend e APIs (`/api/cliente/*`)
- **Autenticação e sessão:** cadastro, login, logout, leitura de sessão, opção "manter conectado neste aparelho", revogação de outras sessões e cookie de aparelho conhecido (`__Host-nv_cdevice`).
- **Verificação e recuperação:** cadastro confirmado com código de seis dígitos enviado por e-mail. O código dura 10 minutos, tem uso único e é vinculado ao navegador por um cookie temporário. O banco guarda o HMAC e limita cinco tentativas por código. O reenvio invalida o código anterior e respeita um intervalo de um minuto. "Esqueci minha senha" e redefinição continuam usando o link de recuperação.
- **Endereços:** listar, criar, editar, excluir e definir endereço padrão único, com limite de até 10 endereços por conta e saneamento de caracteres de marcação.
- **Pedidos do cliente:** listagem paginada (`GET /api/cliente/pedidos`) e detalhe isolado por conta (`GET /api/cliente/pedidos/[id]`), além da integração opcional em `POST /api/orders` para vincular o pedido ao cliente logado.
- **Envio de e-mail unificado (`src/lib/email.ts`):** camada única com suporte a Resend em produção e SMTP local (Mailpit) em desenvolvimento, com cotas por tipo de e-mail.

### 1.4 Telas da Área do Cliente (Frontend)
Implementadas na identidade visual **Maré Premium** (`DESIGN.md` / `src/app/mare.css`), mantendo modo claro Névoa, cabeçalho desktop com `109 px` e barra inferior mobile com `57 px`:

| Rota | Função |
|---|---|
| `/conta/criar` | Cadastro com nome, e-mail, WhatsApp opcional, senha com indicador de força, confirmar senha e aceites desmarcados por padrão. |
| `/conta/entrar` | Login, "manter conectado", retorno seguro (`?voltar=`) e avisos de sessão expirada/saída. |
| `/conta/verificar-email` | Confirmação do cadastro com o código recebido no e-mail e opção de reenvio. |
| `/conta/esqueci-senha` | Solicitação de link de recuperação com resposta neutra. |
| `/conta/redefinir-senha` | Definição de nova senha via POST (nunca consome token em GET). |
| `/conta` | Perfil do cliente, troca de senha, sair dos outros aparelhos e sair da conta. |
| `/conta/enderecos` | Cadastro, edição, exclusão com confirmação inline e definição de endereço padrão (`X de 10 usados`). |
| `/conta/pedidos` | Histórico paginado (10 por página) dos pedidos vinculados à conta. |
| `/conta/pedidos/[id]` | Detalhe completo do pedido com página `404` dedicada para pedidos inexistentes ou de terceiros. |
| `/conta/privacidade` | Consulta de aceites registrados (versão e data/hora) e canal de atendimento via WhatsApp para solicitações LGPD. |
| `/termos` e `/privacidade` | Páginas de rascunho claramente marcadas como **"Texto-rascunho, em revisão jurídica"**. |

- **Navegação condicional:** links "Entrar" / "Minha conta" em `Header`, `MobileTabBar` e `Footer` só são renderizados com `CUSTOMER_AREA_ENABLED=1`.
- **Encaixe antirrobô:** componente `src/components/account/TurnstileSlot.tsx` isolado e desligado (`ANTIBOT_ENABLED = false`), sem scripts externos.

### 1.5 Ferramentas de teste local
- **`scripts/dev-seed.mjs`:** cria contas fictícias de cliente e admin (com 2 endereços e 3 pedidos) usando as funções reais de hash e banco do projeto, com travas que impedem execução em produção ou sobre a pasta `data/`.
- **`scripts/dev-local.ps1`:** comando único para Windows que inicia o Mailpit local, gera segredos em memória, roda o seed em `%TEMP%\nv-teste`, faz o build e sobe o servidor.

---

## 2. Como foi feito (arquitetura e decisões)

1. **Sessão própria em SQLite:** evita dependência de terceiros no login, mantém controle total sobre revogação imediata de sessões e isola os cookies do cliente dos cookies do painel `/admin` (com suporte a `CUSTOMER_SECRET` dedicado).
2. **Feature flag de isolamento (`CUSTOMER_AREA_ENABLED`):** o layout `src/app/(store)/conta/layout.tsx` e os handlers em `src/app/api/cliente/*` verificam a flag no servidor antes de renderizar ou processar qualquer requisição, garantindo rollback instantâneo sem alterar o código.
3. **Separação de responsabilidades:**
   - Regras de autenticação, endereços, pedidos, HTTP e validações de UI ficam em módulos dedicados em `src/lib/customer-*.ts`, cada um com suíte de testes unitários.
   - Senhas usam hash assíncrono (`scrypt` em `src/lib/password-async.ts`) para não bloquear o event loop do Node.
   - Proteção contra CSRF por validação de `Origin` nas rotas mutáveis e limites de tentativas separados por conta, IP e aparelho conhecido.
4. **Checkout preservado:** nenhum código de pagamento/Mercado Pago foi alterado; o envio de pedido como convidado continua funcionando normalmente.

### Como rodar e testar localmente

No PowerShell, na pasta raiz do repositório:

```powershell
# Sobe banco temporário, contas fictícias, Mailpit e servidor local
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\dev-local.ps1 `
  -CustomerEmail "cliente-teste@gmail.com" -CustomerPassword "test-123" `
  -AdminEmail "admin-teste@gmail.com" -AdminPassword "test-123"

# Para parar depois
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\dev-local.ps1 -Stop

# Para parar e apagar o banco temporário em %TEMP%
powershell -NoProfile -ExecutionPolicy Bypass -File scripts\dev-local.ps1 -Clean
```

Se a porta `3000` estiver ocupada, adicione `-Port 3010`. A caixa de e-mails local do Mailpit abre em `http://127.0.0.1:8025`.

### Verificação automatizada
- `npm test` — 195 testes unitários e de integração passando (Node 22).
- `npm run typecheck` — sem erros de TypeScript.
- `npm run build` — build de produção validado com todas as rotas.

---

## 3. O que ainda precisa ser feito

### Obrigatório antes de ativar `CUSTOMER_AREA_ENABLED=1` em produção
- [ ] **Infraestrutura e proxy:** validar o build em Docker e confirmar a passagem do IP real do cliente atrás do proxy (Caddy + `TRUSTED_PROXY_HOPS`).
- [ ] **Segredos de produção:** definir `CUSTOMER_SECRET` próprio (distinto de `ADMIN_SECRET`) no ambiente de produção.
- [ ] **E-mail transacional:** configurar domínio verificado e credenciais do Resend (`RESEND_API_KEY` e `EMAIL_FROM`).
- [ ] **Textos jurídicos:** substituir os textos-rascunho de `/termos` e `/privacidade` pelas versões finais aprovadas pelo jurídico.
- [ ] **Teste de migração em cópia real:** executar a migração do SQLite sobre uma cópia sanitizada do banco de produção antes da virada.

### Evoluções planejadas (próximas fases)
- [ ] **Antirrobô (Turnstile):** ativar e integrar a validação do token no servidor em cadastro, login e recuperação de senha.
- [ ] **LGPD autoatendimento:** criar endpoints e telas para exportação de dados e exclusão/anonimização de conta.
- [ ] **Edição de perfil:** permitir atualização de nome e WhatsApp na tela `/conta`.

### Checkout com conta

Nome e WhatsApp vêm do perfil, quando informados. Para entrega, o cliente pode escolher um endereço salvo ou digitar outro. O endereço escolhido é validado no servidor e incluído na mensagem do WhatsApp. Ao adicionar um endereço, o formulário aceita as sugestões do navegador e oferece busca pelo CEP.

### Polimentos opcionais de UI
- [ ] Limpar `?token=...` da barra de endereço após leitura em `/conta/verificar-email` e `/conta/redefinir-senha` (`history.replaceState`).
- [ ] Ajustar `conta/loading.tsx` para que `notFound()` em `/conta/pedidos/[id]` preserve status `HTTP 404` também no streaming.
- [ ] Ignorar `/conta/entrar` como destino em `safeReturnPath` para evitar redirecionamento extra quando já logado.
