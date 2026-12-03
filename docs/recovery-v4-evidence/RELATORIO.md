# Kamby Recovery & Stabilisation — R4

## Escopo
Continuação da R3, em cópia independente do ZIP. Fase 03 (navegação), com foco no fluxo Perfil/Definições e sua interacção com a fase 02. Referência: AGENTS.md, princípios P9, P13, P14, P24 e P32, documentos de superfícies e recuperação. Nenhuma alteração visual, de dependências ou de dados reais.

## Defeito reproduzido e causa
`settings.js` abria telas privadas depois de `await loadAccount()` sem verificar se a intenção de navegação permanecia válida. Uma leitura lenta podia reabrir as Definições depois de mudar de tela, substituir uma selecção recente ou descartar edições efectuadas durante a espera. O tratamento de falhas de renderização conferia somente o nome da tela, permitindo que uma falha de uma instância anterior sobrescrevesse uma nova instância do mesmo ecrã. As funções reais `open` e `close` foram executadas em Node VM com DOM e rede simulados; não é um ensaio com navegador ou conta real.

## Alteração mínima
- `frontend/settings.js`: geração separada para intenção de abertura; após a leitura, verificar geração, endereço actual, edição e submissão em curso. Adiar a alteração de `afterSignIn` até confirmar que a abertura permanece válida. Invalidar pedidos no fecho. Uma falha antiga só pode modificar o ecrã se a geração de renderização e a intenção ainda forem actuais. Preservar redireccionamento de visitante ao login original.
- `frontend/index.html`: duas chamadas de invalidação no router e na navegação explícita; não invalidar a própria abertura quando o controlador abre a subtela internamente.
- `tests/settings-navigation-races.test.mjs`: seis ensaios de comportamento com funções reais isoladas e uma verificação estrutural de integração do router. Nenhum teste anterior alterado.

## Evidência RED/GREEN
| Ensaio | R3 | R4 |
|---|---|---|
| Leitura privada termina após sair | Falha | PASS |
| Seleccionar outra tela enquanto espera | Falha | PASS |
| Erro tardio após fechar e reabrir | Falha | PASS |
| Visitante redireccionado ao login | PASS | PASS |
| Navegar e regressar ao mesmo URL | Falha | PASS |
| Edições durante leitura pendente | Falha | PASS |
| Ligações do router ao mecanismo de invalidação (estático) | Falha | PASS |

## Testes executados
- Baseline R3: 178/178 frontend.
- R4: 185/185 frontend, zero falhas, zero cancelados ou ignorados.
- Build aprovado: 47 recursos essenciais, 520 KiB em pré-cache (arredondamento do build).
- SQL/PGlite e gerador alojado: 45 linhas PASS. O próprio ensaio continua a declarar DELETE na API alojada NOT_RUN; não equivale a teste remoto.
- Diff de código-fonte: exactamente dois ficheiros frontend e um teste novo. 18 CSS, 80 ficheiros Supabase, lockfile e a parte do HTML anterior ao módulo principal iguais byte a byte à R3. Não houve escrita remota.
- Evidências, hash SHA-256 do ZIP base, patch e inventário de integridade em `docs/recovery-v4-evidence/`.

## Não verifiquei / riscos residuais
Não foram repetidos os testes Chromium nesta revisão, devido ao bloqueio documentado nas revisões anteriores. Não há capturas, teste E2E real, OAuth real, validação de teclado, dispositivo, scroll nem RLS remota nesta execução. A fase 03 continua parcial. O teste de regressão é isolado, não representa a execução completa de todos os eventos do navegador. A separação completa do módulo da conta e lojista continua pendente. Reparei, não mexi: protecção de transições assíncronas de outros fluxos (incluindo confirmação de saída do lojista e carrinho por loja) necessita de ensaios próprios. Não alterei CSS, dados, configurações de produção ou contratos de backend. Não houve publicação.

## Reprodução e rollback
Com Node e as dependências do lockfile: `npm ci`, `npm run test:frontend`, `npm test`, `npm run build`. O ZIP inclui `dist` regenerado; não inclui `node_modules`. Preservar a R3 para rollback. O patch incremental permite rever as alterações antes de integrar. Não aprovar release em produção até completar QA real.
