# Kamby Recovery & Stabilisation — R6

## Escopo e método

Base: `Kamby-Recovery-Stabilisation-R5.zip`, extraída numa pasta independente. Três frentes na mesma revisão: fase 02 (autenticação), fase 03 (navegação), fase 05 (consistência do Design System, especificamente a gestão da aparência). A fase 04 (validação visual) permanece bloqueada. Não foi criado um novo login, nem alterados o esquema de dados, os contratos RPC, as dependências ou a identidade visual. A ordem de intervenção foi escolhida segundo os defeitos reproduzíveis e o risco de regressão.

Referências consultadas: `AGENTS.md`, `docs/product/00-PRINCIPLES.md` (P13, P15, P29, P38, P39), `01-DESIGN-SYSTEM.md`, `02-MOTION-FEEDBACK.md`, `03-COPY-AND-LEGAL.md`, `04-SELLER-PANEL.md`, `05-SURFACES.md`, `06-CHECKLIST-ANTI-IA.md`; contexto relevante de `docs/CORRECTION-BRIEF.md`, `MERCHANT-WORKSPACE.md`, `PRODUCT-CREATION.md`, `REVIEW-END-TO-END.md`. As referências recuperadas não autorizam um redesenho.

## Fase 02 — Autenticação: exclusão mútua de operações

**Causa:** `account-auth.js` verificava e desactivava apenas o botão correspondente ao método escolhido. O botão alternativo continuava activo durante a leitura de credenciais, o processamento da sessão ou a tentativa de OAuth. Duas operações do SDK podiam ser iniciadas no mesmo controlador, com efeitos concorrentes sobre a sessão e o feedback.

**Correcção:** uma tentativa activa partilhada (`activeAttempt`) e uma rotina de início/fim (`beginAttempt`) entre o formulário original e o botão Google. Desactivar ambos os controlos durante a tentativa, mostrar o feedback ocupado apenas no iniciador e repor o estado anterior do controlo alternativo em `finally`. A verificação offline permanece anterior ao bloqueio; nenhuma alteração na chamada SDK, mensagens, campos, política de autenticação ou CSS. Não é uma garantia de exclusão entre abas, métodos de registo, recuperação ou operações noutros controladores.

**Evidência:** duas reproduções falhavam na R5, passam na R6 (password→Google; Google→password com erro e retry). O teste offline passa em ambas. O teste invoca os event handlers reais com SDK e DOM simulados.

## Fase 03 — Navegação: confirmação de saída do lojista

**Causa:** `routeFromHash` tinha dois caminhos distintos para confirmar a saída; o do carrinho não restaurava a rota ao cancelar. Ambos podiam continuar depois de o utilizador escolher outro destino. Duas travessias concorrentes chamavam `canLeave` independentemente. Rotas para outra loja do lojista não passavam pelo mesmo guard. A recuperação da rota dependia de um link DOM específico do editor avançado.

**Correcção:** uma geração monotónica (`routeGeneration`), uma decisão pendente partilhada (`pendingMerchantExit`) por controlador/rota e uma verificação conjunta de geração e destino após a confirmação. Rejeitar apenas a navegação ainda vigente e restaurar a rota real do painel em caso de recusa. Obter `currentRoute()` a partir do estado nos dois controladores de lojista em vez de um link de pré-visualização. Outra loja também passa pelo guard. Proteger as continuações tardias do carregamento do módulo comercial e do scroll de retorno do carrinho para PDP/loja. As alterações do DOM e da interface dos painéis não foram reescritas.

**Evidência:** quatro falhas reproduzidas na R5 e corrigidas na R6: concorrência, recusa no carrinho, recusa tardia e troca de loja. O percurso confirmado normal continua a passar. As funções de router reais são executadas em VM com controlador comercial, histórico e DOM simulados. O teste comprova a arbitragem do router, não os efeitos internos dos diálogos reais do workspace.

## Fase 05 — Design System: estado da aparência

**Causa:** o listener de `storage` reagia a eventos de qualquer área de armazenamento e `readTheme` convertia erros de leitura em `auto`. Um evento `clear()` de outro armazenamento podia sobrepor a escolha de aparência; uma falha de leitura posterior podia substituir uma preferência válida em memória.

**Correcção:** aceitar apenas eventos do `localStorage` para a chave da aparência ou uma limpeza do mesmo armazenamento; reler o valor corrente, validar o domínio `auto|light|dark` e não alterar o tema em memória se o armazenamento estiver inacessível. Uma remoção legítima continua a seleccionar `auto`. Não foram alteradas cores, tokens, raios, tipografia, folhas CSS ou marcação. A consolidação da cascata CSS e a auditoria visual não são declaradas concluídas.

**Evidência:** duas falhas reproduzidas na R5 e corrigidas na R6; duas regressões positivas confirmam sincronização da preferência e independência do modo manual face à preferência do SO. São testes do módulo real com ambiente DOM/armazenamento simulado.

## Matriz RED/GREEN

| Grupo | R5 | R6 |
|---|---:|---:|
| Autenticação (3 ensaios) | 1/3 | 3/3 |
| Navegação (5 ensaios) | 1/5 | 5/5 |
| Aparência (4 ensaios) | 2/4 | 4/4 |
| Total dirigido | 4/12 | 12/12 |

Os mesmos 12 ensaios foram executados na referência antes de modificar os ficheiros e depois das correcções. São oito falhas reproduzidas e quatro controlos positivos. Os testes antigos não foram editados.

## Verificação global

- `npm run test:frontend`: baseline 195/195; revisão 207/207; zero falhas, ignorados ou cancelados.
- `npm test`: exit 0, 45 linhas PASS no SQL/PGlite local. O ensaio de DELETE na API alojada permanece explicitamente NOT_RUN.
- `npm run build`: exit 0, 47 recursos essenciais, ~522 KiB em pré-cache. Build regenerado depois de remover o fixture temporário.
- `KAMBY_QA_CHROMIUM=/usr/bin/chromium python tests/recovery-browser.py`: exit 1. Chromium iniciou, mas `Page.goto` retornou `net::ERR_BLOCKED_BY_ADMINISTRATOR` na primeira página QA local. Nenhuma captura nem asserção visual concluída. Não se tentou contornar o bloqueio.
- Comparação byte a byte com ZIP R5: 18 CSS, 80 ficheiros Supabase, 55 ficheiros de testes/fixtures prévios, package-lock e marcação anterior ao módulo principal do index intactos. Cinco ficheiros fonte modificados: `frontend/account-auth.js`, `frontend/index.html`, `frontend/merchant-advanced.js`, `frontend/merchant-legacy.js`, `frontend/theme.js`. Três ficheiros de teste adicionados. Quatro chunks antigos do build foram substituídos pelos novos nomes de hash; nenhum ficheiro fonte eliminado.
- Logs, SHA-256 da base, inventário de integridade e patch incremental em `docs/recovery-v6-evidence/`. Não houve escrita remota, publicação, alteração de dados ou autenticação real.

## Limitações e investigação restante

- Fase 02: o login original continua acoplado ao carregamento do módulo de conta/lojista; esta revisão não termina a separação arquitectural. OAuth real, recuperação por email, registo, refresh e troca de sessão em browser continuam pendentes. O bloqueio é local ao controlador e ao par password/Google; não arbitra registo, logout, outras abas ou o ciclo de redireccionamento OAuth após resolução do SDK.
- Fase 03: `canLeave` do workspace tem efeitos internos (fecho de compositor, descarte confirmado, alteração do estado dirty). A geração protege efeitos do router, não revoga um descarte confirmado nem cancela diálogos já abertos. A política de saída do editor legado continua a ser a anterior. A validação real de popstate/hashchange, edição em curso, retorno de foco, scroll e Android/iOS é necessária. O caminho de navegação directa por `switchView` continua diferente da travessia por hash. Não se certifica a preservação completa de rascunhos. A guarda de `currentRoute` é conservadora: se o painel mudar/fechar enquanto a decisão aguarda, a travessia antiga é abandonada.
- Fases 04/05: não houve alteração de CSS nem capturas em claro/escuro; auditoria visual integral e convergência de tokens continuam pendentes. O estado de tema é validado por simulação; não se comprovou a aparência de todas as superfícies.
- Fases 06–08: auditoria remota, integração de produção, desempenho medido, acessibilidade, instalação PWA e E2E não verificados. Os testes SQL são locais, não certificam produção. O aumento de 195 para 207 testes é evidência de regressões específicas, não uma métrica de cobertura ou maturidade geral.
- Reparei, não mexi: os callbacks `requestAnimationFrame` de `closePDP` e `closeStorefront` ainda podem restaurar scroll de contexto anterior; `openMerchant` necessita de testes de identidade/geração ao alternar rapidamente entre lojas; o guard do editor legado e efeitos internos de `canLeave` merecem revisão própria. Não alterei esses fluxos sem reproduções.

## Reprodução

Extrair o ZIP numa pasta separada; `npm ci`, `npm run test:frontend`, `npm test`, `npm run build`. Para repetir os três conjuntos: `node --test tests/recovery-r6-*.test.mjs`. O build `dist` está incluído; `node_modules` excluído. O teste de navegador usa fixtures e bloqueia a rede externa; executar apenas num ambiente permitido com Playwright e Chromium instalados. Preservar a R5 para rollback. Revisão de estabilização, não Release Candidate.
