# Kamby Recovery & Stabilisation — R8

## Escopo e referência

Base: `Kamby-Recovery-Stabilisation-R7.zip`, identificada pelo SHA-256 em `docs/recovery-v8-evidence/base-sha256.txt`. Trabalho local sobre cópia isolada. Foram consultados `AGENTS.md`, os sete documentos `docs/product/00–06` e os quatro documentos técnicos exigidos pelo AGENTS. Escopo autorizado: três frentes complementares, sem redesenho nem alterações a dados, autenticação, migrações ou dependências. Os defeitos foram reproduzidos em testes antes da correcção.

## Frente A — Performance Engineering (fase 07)

`signProductImage` mantinha apenas resultados concluídos. Dois consumidores concorrentes da mesma fotografia faziam dois POST de assinatura. Uma resposta sem URL era ainda guardada durante 50 minutos, impedindo nova tentativa nesse intervalo. A R8 partilha o pedido pendente por caminho exacto, guarda apenas resultados não vazios e elimina a entrada em caso de falha. O prazo de cache é contado desde o início do pedido, mantendo a margem anterior face ao prazo solicitado de 3600 segundos. Não altera o bucket, os caminhos, as fotografias de substituição nem os contratos de Storage. Pedidos para caminhos diferentes continuam independentes. Não mede economia de rede em produção: a prova é que duas chamadas simultâneas geram uma chamada simulada, não uma estimativa da redução global de latência.

## Frente B — UX e navegação (fases 03/04)

Os callbacks de partilha da PDP e da loja aguardavam a API nativa antes da alternativa clipboard. Na PDP a ligação era lida novamente após a espera: podia copiar o endereço de outra tela. Ambos podiam emitir feedback obsoleto; o teste de identidade da loja não distinguia duas visitas ao mesmo ID. O temporizador da loja podia apagar feedback mais recente. A R8 preserva o endereço capturado inicialmente, valida a geração da visita, o ID, a visibilidade e o endereço antes da alternativa e depois da escrita; suprime feedback obsoleto e não transforma cancelamento nativo em cópia. A loja reinicializa o feedback numa nova abertura; o temporizador pode limpar a visita original mesmo quando temporariamente oculta por uma PDP, mas não uma visita posterior. Nenhuma mudança na marcação, CSS, posição, texto ou hierarquia aprovada. A API de clipboard já invocada pode terminar posteriormente: não é possível reverter essa operação com esta guarda.

Critérios UX: P13 (contexto), P14 (feedback honesto), P16 (feedback proporcional), Jakob (partilha familiar sem efeitos inesperados), Hick/Miller (não introduzir escolhas ou complexidade). Fitts, contraste e ergonomia computada não foram medidos nesta revisão; nenhuma alegação de validação visual.

## Frente C — Consistência dos dados públicos (fases 03/06)

O hook `catalogueChanged` comparava apenas IDs durante a actualização assíncrona. Uma visita anterior ou uma actualização concorrente podia aplicar dados obsoletos ao mesmo produto ou loja. A R8 acrescenta uma geração de actualização e reutiliza as gerações existentes de visita à loja e PDP. Verifica a geração após carregar feed/directório, após pesquisa, após obter loja e durante a leitura/normalização do produto. Uma actualização legítima preserva a variante e quantidade seleccionadas no momento da renderização, sujeitas às regras existentes. Não altera RLS, RPCs, preços, stock nem gravações comerciais. Esta protecção não cancela fisicamente todos os pedidos HTTP, não garante isolamento transaccional distribuído, e não resolve neste escopo os casos de artigo/loja removidos durante actualização ou erros de refresh propagados ao editor.

## Evidência e validação

| Execução | Resultado |
|---|---|
| Suite anterior R7 | 226/226 |
| 21 testes novos contra fonte exacta R7 | 8 passam, 13 falham, 0 cancelados |
| 21 testes novos contra R8 | 21/21 |
| Suite frontend R8 | 247/247, 0 falhados, 0 cancelados, 0 ignorados |
| npm test | exit 0, 45 linhas PASS; API DELETE alojada explicitamente NOT_RUN |
| npm run build | exit 0, 47 recursos essenciais, 525 KiB pré-cache |
| Comparação SHA-256 | apenas frontend/index.html alterado fora de dist/evidências; 1 teste novo; nenhum ficheiro anterior em falta |

Os testes novos executam funções e callbacks reais extraídos do módulo HTML em VM Node, com dependências determinísticas simuladas. Incluem concorrência/recuperação/expiração de assinatura de fotografia, partilha normal/cancelada/obsoleta/erro/temporizador e actualização de catálogo em visitas e gerações diferentes. Os 13 testes falhados não são 13 defeitos independentes. Não confundir estes testes com integração real do navegador, cobertura percentual, testes de usabilidade ou medição de latência.

## Integridade

- `frontend/index.html`: único ficheiro de aplicação modificado, apenas no módulo JavaScript; prefixo anterior ao script módulo e sufixo posterior ao script idênticos.
- `tests/recovery-r8-context.test.mjs`: único novo ficheiro de teste; 59 ficheiros anteriores de testes/fixtures inalterados.
- 18 CSS e 80 ficheiros Supabase idênticos, lockfile, dependências, logo e formulário de login preservados. Nenhum ficheiro de origem eliminado.
- `dist` regenerado; sem fixtures de QA. Logs, inventário e diff incremental na pasta de evidências. O pacote exclui `node_modules` (instalar com `npm ci`).

## Não verificado / decisões e próximos passos

- Não repeti Chromium nesta revisão: R7 registou ERR_BLOCKED_BY_ADMINISTRATOR. Capturas e testes visuais, teclado, foco, scroll, partilha nativa e clipboard reais continuam NOT_RUN. Não é uma fase visual concluída.
- Não acedi ao Supabase remoto, não enviei WhatsApp, não publiquei GitHub/Vercel. OAuth real, email, PWA instalada, actualizações offline, desempenho em rede lenta e dispositivos físicos permanecem pendentes.
- A cache de assinaturas continua em memória por caminho, sem limite global de tamanho nesta revisão; medir antes de introduzir evicção. A política do navegador e os casos de falha do servidor devem ser validados num ambiente autorizado.
- Reparei, não mexi: refresh do directório pode serializar carregamentos forçados; confirmação de saída do editor e persistência de rascunhos requerem investigação própria; gestão de conta ainda acoplada ao módulo comercial. Investigar também preservação de scroll, tratamento de artigos removidos e propagação de falhas do refresh após uma gravação confirmada.
- Fases 01/09 mantêm conclusão anterior; 02–08 permanecem parciais ou não validadas integralmente. R8 não é release candidate. Próximo bloco recomendado: integridade dos editores/rascunhos, ciclo de vida dos carregamentos, auditoria de PWA e teste real das superfícies, preservando os padrões UX aprovados.

## Reprodução local

`npm ci` → `npm run test:frontend` → `npm test` → `npm run build`. Os 21 testes específicos: `node --test tests/recovery-r8-context.test.mjs`. Para QA do login existente em navegador autorizado: `python3 tests/recovery-browser.py` (Playwright e Chromium necessários; fixtures isolados). Publicar apenas após validação.
