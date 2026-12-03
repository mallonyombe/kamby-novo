# Kamby — Guia vinculativo do agente de migração e lançamento

**Orbion Technology · 2 de Dezembro de 2026 · Handoff técnico para um projecto Supabase novo**

## 0. Mandato e limites

O objectivo é lançar um piloto controlado em Chongoene com infraestrutura gratuita enquanto as quotas e condições dos fornecedores o permitirem. A aplicação aproxima lojas e consumidores e envia uma intenção de pedido pelo WhatsApp; não processa pagamentos, não confirma vendas, não inventa métricas. Não fazer redesign, não adicionar funcionalidades, não retirar verificações de segurança para melhorar números. Não contratar serviços, nem alterar GitHub/Vercel/Supabase, sem a autorização correspondente. O novo Supabase ainda não foi fornecido. A conta antiga (ref `wbjhhkjriqeloiinvbii`) está retirada desta entrega: nunca utilizá-la como fallback. Esta cadeia é greenfield, não é uma actualização in-place.

A base que recebeste foi R23-Consolidacao-Parcial, por sua vez derivada de R20 + dois patches de eficiência. R21/R22 integrais não foram recuperadas. Se o titular possuir uma versão posterior, não a substituas: compara `frontend/`, `supabase/migrations/`, `tests/`, `scripts/`, `docs/` e integra manualmente as alterações mantendo os contratos. Apresenta `git diff --stat`, lista de conflitos, hashes e resultados. Não declare cumulatividade com revisões indisponíveis.

## 1. Auditoria de recepção — sem rede do Kamby

Extrai num directório novo. Verifica o manifesto antes de editar: `python3 iniciar-kamby.py --verificar`. Guarda a saída numa pasta nova `.release-evidence/`. Não sobrescrevas a evidência entregue. Inicializa Git local ou compara com a base autorizada sem publicar. Lê `AGENTS.md`, a série `docs/product/00` a `06` e este guia. Verifica que não existe `.vscode/mcp.json`, `.mcp.json`, `.vercel` ou `supabase/.temp` herdado. Não abras um antigo servidor local, `dist`, `dist-local` ou `dist-fixture` de outra versão. A entrega contém fonte e não contém dist para publicação.

```sh
node --version  # Node 22
npm ci
npm ci --prefix supabase/tests
npm run test:frontend
npm test
npm run test:fresh-db
node scripts/audit-local-db-r18.mjs
npm run build:fixture
node scripts/check-release-r20.mjs dist-fixture
KAMBY_SUPABASE_PUBLISHABLE_KEY=sb_publishable_fixture npm run build:local
node scripts/check-release-r20.mjs dist-local
node scripts/check-environments-r23.mjs
python3 reference/orbion-kamby-v7/tests/validate.py
```

`npm ci` requer acesso ao registry/cache e não deve chamar a API Kamby. Sem dependências, STOP; não simular resultado. Os testes frontend têm um bloqueador de fetch remoto, mas não é sandbox de rede completo. As suites SQL históricas incluem ramos arquivados para regressão, e **não** devem ser usadas como prova de migração limpa. A suite fresh aplica apenas todas as 43 migrações activas. A suite PGlite não testa Auth HTTP, SMTP, storage binário, OAuth, PostgREST real, concorrência multiprocesso ou políticas do fornecedor. O resultado do Storage DELETE via API continua NOT_RUN. O build fixture tem domínio `.invalid`, a chave fixture local não serve para uma aplicação real. CI não precisa de segredos e não pode publicar um build fixture.

## 2. Stack real no computador — gate obrigatório

Instala Docker/Podman compatível com a CLI e confirma recursos da máquina; não assumes que vai funcionar. Não iniciar um projecto remoto para substituir Docker. Consulta `npx --no-install supabase --version` e `--help` de cada comando; o lockfile fixa CLI 3.1.0. Usa a stack local para ensaios intensivos:

```sh
npx --no-install supabase start
npx --no-install supabase db reset --no-seed
npx --no-install supabase migration list
npx --no-install supabase status
```

`db reset` é **somente local**. Nunca usar `--remote`. O config local tem PostgreSQL 17, seed desligado, confirmação por email e hook de criação. Valida a URI do hook `pg-functions://postgres/public/kg_before_user_created` na documentação/CLI local antes de prosseguir. Obtém do `status` só a URL local e chave pública/anon local; nunca imprime chaves secretas. Em shell Linux:

```sh
export KAMBY_SUPABASE_URL=http://127.0.0.1:54321
export KAMBY_SUPABASE_PUBLISHABLE_KEY='CHAVE_PUBLICA_LOCAL_REAL'
npm run build:local
node scripts/check-release-r20.mjs dist-local
python3 iniciar-kamby.py
```

O servidor verifica a entrega e recusa um build remoto ou com chave fixture. Se alteraste a fonte/evidência entregue, compara as alterações primeiro; não regeneres o manifesto só para passar. Gere um manifesto novo de revisão documentada. Abre o URL exacto indicado (`http://127.0.0.1:41823/`) num perfil novo do Chrome, com DevTools Network. Não uses o browser integrado de uma versão antiga. Para o ensaio isolado, `npm run build:fixture` e `python3 scripts/browser-smoke.py --chromium /caminho/chromium --out .release-evidence/browser` requerem Playwright e Chromium. Se houver bloqueio do browser, regista NOT_RUN/BLOCKED e executa manualmente; não marques como aprovado.

Gates reais: criação de conta, confirmação de e-mail pelo mail local, login, recuperação, rejeição de menor de idade e dos documentos desactualizados; guest sem conta; admin MFA; duas lojas de teste criadas na stack local e acessos isolados; publicar/editar/arquivar produtos, categorias seleccionadas, variantes, preços e promoções; upload e remoção de ficheiros pela Storage API; carrinho por loja, revalidação de preço e stock, WhatsApp de teste sem contactar terceiros; offline/online e PWA install/actualização; gerir exportação e pedido de eliminação. Testa directamente REST com `anon` e duas contas reais de teste. Nunca relaxes RLS para o teste passar.

## 3. Aprovação da migração limpa (antes de tocar na nuvem)

1. Obtém o novo project ref, nome da organização, região, plano Free, autorização do titular e confirmação de que é uma base nova. Não solicitar segredos em texto de chat, nem colocá-los no ZIP, git ou logs. Autentica CLI/MCP na nova conta por OAuth/login oficial. Confirma organização e ref no Dashboard e na listagem oficial. Se não for possível distinguir a conta, STOP. Nunca usar o ref retirado.
2. Executa a pré-verificação **read-only** `sql/00-preflight-read-only.sql` no novo projecto; confirma inexistência de tabelas Kamby, contas, buckets e histórico inesperado. Se houver dados, não apagues, não faças reset: reconcilia o plano com o titular.
3. Reproduz a cadeia fresh em local. A falha encontrada na cadeia anterior é documentada em `evidence/fresh-replay-initial.log`: a consolidação exigia 256/154 categorias, mas a base limpa tinha 260/158; a migração seguinte exigia tabelas e 135 produtos legados. Ambas foram movidas para `supabase/migration-archive/production-only/` sem alterar os ficheiros históricos. A nova consolidação exige base limpa (sem lojas/produtos), valida 260/158 e deixa 21 activas; as versões antigas permanecem para referência interna, não para importação. A migração piloto deixa termos/privacidade 2026-12-02.1 e revoga telemetry/marketing. Os 41 ficheiros anteriores permanecem byte a byte. **Não aplicar arquivos históricos, nem copiar dados antigos.** Aprova a minuta legal antes de aplicar em alojado; se mudar, usa uma nova migração versionada e repete testes.
4. Usando a CLI 3.1.0, confirma os comandos e o destino. `NEW_REF` deve ter o ref novo explicitamente confirmado, nunca preenchido a partir do projecto antigo. Só após autorização de escrita:

```sh
npx --no-install supabase login
npx --no-install supabase projects list
npx --no-install supabase link "$NEW_REF"
npx --no-install supabase migration list --remote="$NEW_REF"
npx --no-install supabase db push --dry-run --remote="$NEW_REF" --skip-vault
```

O dry-run deve listar precisamente os 43 ficheiros activos, sem seeds, roles ou vault extras. Regista a saída. Se falhar ou divergir, STOP. Não usar `--include-all`, `--include-seed`, `--yes`, `migration repair` para contornar falhas, ou `db reset --remote`. Se o agente usar MCP, project ref e conta novos confirmados em cada call, `apply_migration` para DDL individual, e não misturar CLI e MCP na mesma cadeia sem reconciliar a tabela de histórico. **Só após revisão e autorização de aplicação**, executa:

```sh
npx --no-install supabase db push --remote="$NEW_REF" --skip-vault
npx --no-install supabase migration list --remote="$NEW_REF"
```

Não correr `config push` com `supabase/config.toml` local. Não aplicar SQL pelo editor em massa sem histórico. Se houver erro, parar no primeiro ficheiro, guardar código e versão, consultar o histórico; não reexecutar cegamente. Executa `sql/01-postflight-read-only.sql` e compara com esperado; corre os Security e Performance Advisors no Dashboard. Verifica a Data API (schema public exposto, `kg_private` não exposto; grants + RLS) e ausência de tabelas legadas. Nunca conceder privilégios gerais para corrigir 403.

## 4. Auth, Storage, operador e dados de produção

- Configurar e confirmar email/password, palavra-passe mínima 8 caracteres, confirmação de email, recuperação segura, rate limits e redirects exactos do domínio de produção. O hook **Before User Created** deve chamar `public.kg_before_user_created` e só autorizar registo por email com idade/termos/privacidade válidos e marketing falso. Configurar o hook no Dashboard (migração da função não activa a configuração do serviço). Testar rejeição pela API, não apenas SQL.
- Se o provedor SMTP padrão não permitir emails aos clientes externos ou tiver limites incompatíveis, configurar um provedor autorizado dentro de quota gratuita e domínio verificado. Não desactivar confirmação de email para disfarçar a falha. Não configurar serviços pagos. Testar entrega e link de recuperação real sem incluir email/tokens em screenshots públicas.
- Google OAuth: criar/usar cliente Google autorizado, adicionar o callback `https://<NEW_REF>.supabase.co/auth/v1/callback` e redirecionamentos exactos; segredos no Dashboard, nunca frontend. O hook actual bloqueia criação inicial via Google por desenho; testar login/identidade ligada de conta já registada e confirmada. Se a ligação não funcionar, mantém Google indisponível até revisão; não remove o hook.
- `kg-product-images` e `kg-profile-photos`: privados, policies existentes. Fazer upload real em ambiente local/teste, ler só com autorização, validar caminho/bucket, tamanho, tipo, ficheiros inválidos, assinatura em lote e exclusão pelo Storage API. Não copiar URLs assinados da base antiga; tokens expiram e pertencem ao projecto antigo. Se o titular quiser transferir fotos comerciais reais, transferir binários autorizados e criar novos registos/IDs pelo fluxo de loja e produto, nunca copiar users de teste ou objetos de Storage via SQL directo.
- Provisionar primeiro admin: criar conta real pelo formulário e confirmar email (para provar o hook e termos), verificar o UUID e email no painel Auth; com autorização explícita do titular, um administrador da DB insere apenas esse UUID em `kg_private.admins(user_id)` por transacção privilegiada. Validar que `kg_admin_context` exige AAL2; configurar MFA por TOTP e recuperar de forma segura. Não atribuir papel via `user_metadata`, nem criar admin com credencial padrão. Nenhuma conta administrativa foi pré-criada. Só depois usar o painel gestor para activar e atribuir lojistas. Confirmar regras do produto: vendedor só opera loja atribuída, consumidor não cria loja arbitrariamente.
- Política de privacidade e termos são minutas 2026-12-02.1; preserva os arquivos anteriores. Identificar operador jurídico e contacto oficial, validar licenciamento/enquadramento legal, retenção, reclamações e eliminação; não inventar NUIT/empresa. O titular decidiu não contactar INTIC neste momento; não enviar mensagens nem pedir licenças por ele. Não assumir isenção de piloto. Confirmar decisão antes de lançamento comercial.

## 5. Configurar o frontend sem voltar à conta anterior

Nunca alterar `frontend/catalogue-config.js` para inserir URLs; é um stub intencional. Copia `.env.example` para ficheiro ignorado pelo Git e introduz unicamente a URL nova, a publishable key **pública** nova e o ref novo. No terminal, exporta os 3 valores; no Vercel, Environment Variables > Production. Não enviar passwords, `service_role`, `sb_secret_` ou JWT privilegiados. O build valida que URL e ref coincidem, rejeita ref retirado e keys não publicáveis. A correspondência real da chave ao servidor ainda exige smoke test autorizado.

```sh
# apenas depois de configurar os valores reais e validar o ambiente
npm run build
npm run verify:production
```

O build público gera `dist/BUILD-TARGET.json` com target, origem e versão, e a verificação imprime SHA-256 de `dist/index.html`. Vercel executa `npm run build && npm run verify:production`, output `dist`. Preview Vercel é deliberadamente bloqueado para não consumir quota de produção; prepara staging independente se necessário. `dist-fixture` e `dist-local` nunca são deploy. Confirma no Deployment Logs e nos bytes servidos o hash do build e a origem das requisições. Não reutilizar servidor/devtools/service worker antigo. Use preferencialmente domínio/origem nova; se manter o domínio de teste anterior, plano explícito para invalidar caches/service worker e dados locais antigos antes do piloto, sem apagar dados de utilizadores sem autorização. A sessão Auth usa chave de armazenamento por host do backend; carrinho, guardados e rascunhos exigem a verificação de origem. Publicação só com aprovação e gates técnicos/jurídicos fechados. Não enviar ao GitHub nem associar o projecto Vercel antigo automaticamente.

## 6. Orçamento Free Tier e aceitação

- Log Ingestion: meta de trabalho <=500 MB/ciclo, quota reportada 1 GB; alertas aos 50/75/90% da quota real. Base de dados <=250 MB, Storage <=500 MB, egress <=2,5 GB. Confirmar regras/quotas/planos actuais no Dashboard. Não garantir custo zero em escala nem confundir contagem de logs com bytes. A medição da conta anterior encontrou 2.076/2.172 eventos locais em uma amostra de 24h. A causa de 2,07 GB de todo o ciclo não foi demonstrada. Não desactivar logs de segurança.
- Testes de eficiência: 60 imagens / 3 lotes, 20 verificações passivas da conta / 1 pedido, 20 verificações simultâneas de disponibilidade / 1 pedido são ensaios controlados anteriores. Reexecutar suite. Medir rede real por jornada com cache fria/quente, contar por endpoint, erro, preflight e bytes, sem incluir credenciais. Não converter estes rácios em promessa de facturação. 404 `/storage/v1undefined`: zero na jornada de validação.
- Monitorizar Dashboard semanalmente durante piloto, e diariamente quando próximo do limite. Não criar polling nem automações de análise frequente que gerem logs adicionais. Métricas de produto: contagens operacionais não identificadoras (número de lojas activas e produtos publicados) e feedback manual; não recolher audiência nem vendas presumidas. Medição de audiência fica desactivada. Log Query também tem quota.
- Usar rede lenta/Android real e desktop; LCP <=2,5s, INP <=200ms, CLS <=0,1 são metas propostas, não números já medidos. Separar resultados de simulações e dados reais. Critérios finais: 0 falhas bloqueadoras, 0 vulnerabilidades críticas, journeys E2E críticas aprovadas, RLS real confirmada, recuperação de incidentes/backup/restauro testados, documentos legais aprovados, orçamento monitorizado. Definir recuperação por exportações autorizadas compatíveis com o plano Free, guardar cópia cifrada fora do repositório, verificar restauração local; não prometer backup automático/PITR do plano pago.

## 7. Protocolo obrigatório de evidência e decisão

Para cada gate: estado PASS / FAIL / BLOCKED / NOT_RUN; comando exacto; data; código de saída; ficheiro ou screenshot sanitizado; ambiente; hash do build/commit; responsável; próximos passos. Não usar “feito” para intenção ou teste sintético. Se código mais recente estiver indisponível ou se a nova conta não estiver autorizada, declare bloqueio, não adivinhe. Uma versão só é Release Candidate quando todos os gates obrigatórios estiverem PASS, com aprovação do titular. Não lançar só porque o backend local compila.

Fontes técnicas oficiais consultadas: https://supabase.com/docs/guides/local-development/database-migrations ; https://supabase.com/docs/guides/local-development/cli-workflows ; https://supabase.com/docs/guides/local-development/local-and-hosted-projects ; https://supabase.com/docs/reference/cli/introduction . Reconfirmar no momento de executar.
