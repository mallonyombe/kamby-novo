# Kamby Recovery & Stabilisation — R3

## Escopo e base
Retomada do ZIP R2 em directório separado. Intervenção na concorrência das leituras da conta, parte da fase 02 (autenticação). Leitura de AGENTS.md, dos sete volumes de docs/product e do relatório R2. Nenhum redesenho, nova dependência, alteração a migrações, dados, permissões ou serviços remotos. A R2 permanece disponível para rollback.

## Reprodução e causa
O código R2 reutilizava `accountPending` mesmo após incremento de `state.accountRequest`, que invalidava os dados da leitura anterior. Um ensaio em Node VM, extraindo as funções de leitura da implementação R2 e usando uma promessa pendente simulada, reproduziu o comportamento: `R2: request after identity change === old request: true`. Assim, uma leitura obsoleta podia atrasar a próxima identidade, mesmo já não estando autorizada a actualizar o perfil. Não é uma reprodução com conta real nem prova de uma fuga de dados.

## Correcções
- `frontend/account-session-events.js`: novo gestor de leituras com uma geração por pedido. Apenas leituras da geração actual podem ser reutilizadas. A conclusão de uma leitura obsoleta não limpa a referência a uma leitura recente.
- `frontend/merchant-advanced.js` e `frontend/merchant-legacy.js`: utilizam o mesmo gestor, sem aguardar pedidos obsoletos quando a identidade muda. Mantidas as protecções existentes contra commits obsoletos, os formulários, recuperação, termos e autorização.
- `tests/account-requests.test.mjs`: quatro regressões (reutilização na mesma geração, conclusão em ordem inversa, retry após erro e integração nos dois controladores).

## Evidências executadas
- Baseline frontend: 174/174.
- Frontend R3: 178/178, zero falhas, zero ignorados. Os testes anteriores não foram editados.
- Build: aprovado; 47 recursos essenciais, 519 KiB de pré-cache.
- SQL/PGlite: 45 linhas PASS; o caso DELETE na API alojada permanece NOT_RUN no próprio teste.
- HTML principal, todos os CSS, lockfile e todos os ficheiros Supabase iguais byte a byte à R2. Somente três ficheiros frontend alterados.
- Logs, hash da base e patch incremental: `docs/recovery-v3-evidence/`.
- Utilizadas as dependências já instaladas no ambiente, sem mudança de versões no lockfile. `node_modules` não incluído no ZIP.

## Limitações e continuidade
R3 não conclui a extracção arquitectural completa do perfil para fora do módulo lojista. Os controladores ainda partilham inicialização com o painel comercial. Não foram repetidos os testes Chromium nesta revisão, devido ao bloqueio já documentado em R1/R2. Os testes novos são locais e simulados, não uma validação OAuth, de dispositivo, visual, de RLS alojada ou de produção. A separação completa, navegação, QA visual, performance/PWA e segurança em produção continuam pendentes. Nenhuma publicação ou alteração remota.

## Reprodução local
`npm ci`, `npm run test:frontend`, `npm test`, `npm run build`. Preservar o ZIP R2 para rollback. A publicação depende da validação funcional e visual real.
