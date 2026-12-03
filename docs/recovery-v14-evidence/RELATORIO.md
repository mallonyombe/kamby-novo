# Kamby Recovery & Stabilisation — R14

## Base e âmbito

Base exacta: Kamby-Recovery-Stabilisation-R13.zip (SHA-256 em base-sha256.txt). Lidos AGENTS.md, docs/product/00–06 e contexto técnico CORRECTION-BRIEF, MERCHANT-WORKSPACE, PRODUCT-CREATION e REVIEW-END-TO-END, além do relatório R13. Quatro fluxos de comprador autorizados; sem redesign, dependências novas, publicação, GitHub ou operação remota. Uma execução local, não quatro agentes independentes.

## 1. Feed Engineering

- Ao mudar de categoria, a grelha era esvaziada mas os produtos da categoria anterior permaneciam no estado. Se a primeira consulta falhasse, uma tentativa posterior podia interpretar esses produtos como conteúdo válido para preservar e produzir um estado de recuperação incoerente. Agora esvazia também o estado apenas em mudança de categoria; refresh normal continua a preservar conteúdo conhecido em caso de erro. Sem alteração da paginação, dos cartões ou do contrato de catálogo.
- O botão de retry passava um evento DOM como argumento de forceReload. Agora chama explicitamente loadFeed(true).
- Leitura e remoção do estado opcional de scroll de sessionStorage estavam fora da protecção de erros. Uma falha de armazenamento podia interromper o render e ser interpretada como falha de catálogo. A restauração passa a tolerar armazenamento indisponível e verifica vista activa, visibilidade, inert e hash antes do callback de scroll. Não implementa armazenamento de scroll novo; o mecanismo legado tem leitor mas não foi encontrado escritor activo neste frontend.

## 2. Search Engineering

- A paginação actualizava total no modelo sem actualizar os contadores visíveis; agora sincroniza o total e o separador seleccionado, sem reconstruir cartões durante paginação normal. Se a resposta indica total zero, limpa os resultados antigos e entra no estado vazio existente.
- Uma falha tardia de paginação podia instalar retry após invalidação do catálogo (sem mudança de requestId); agora exige identidade do catálogo também no ramo de erro. Deduplicação de IDs preservada.
- Histórico: se a leitura da opção de consentimento falhava, rememberSearch podia tentar gravar o termo apesar de não ter confirmado a preferência. Passa a não gravar em caso de leitura indisponível. A pesquisa em si não depende dessa gravação. Não houve mudança de consentimento nem recolha de dados.
- Limites: não alterados ranking, filtros, sugestões, SQL ou TTL. Se o catálogo muda parcialmente durante paginação, resultados anteriormente carregados podem ficar desactualizados até nova consulta; não existe snapshot transaccional de toda a lista.

## 3. Product Experience

- O índice da fotografia era calculado sem limites (overscroll negativo, além do fim ou largura zero), e a PDP usava uma segunda fórmula com offsetWidth. Ambas as galerias passam a usar a mesma função, limitada a 0..n-1, usando clientWidth; largura zero resulta em índice 0. Não altera gesto, galeria, fotografias ou motion. Não prova comportamento físico do Safari; teste reproduz coordenadas numéricas.
- openPDP protegia a geração do pedido, mas certas transições para carrinho escondem a vista directamente, sem invalidar imediatamente essa geração. Verifica agora visibilidade após consulta, normalização de imagens e em caso de erro. Não renderiza produto, erro, não regista visita ou abre folha de compra depois de a PDP ter sido escondida. Não cancela HTTP em curso.

## 4. Cart Experience

- Quantidade, remoção e Desfazer podiam mover o foco e anunciar resultados para outra visita ao carrinho após uma operação assíncrona. Captura geração de visita, geração de rota, hash e estado scoped antes da operação, e protege efeitos de interface após conclusão. Os dados confirmados continuam guardados e o carrinho geral actualizado mesmo após navegação. Mantém a restauração do foco, anúncio do subtotal e Desfazer quando o contexto permanece válido. Uma remoção que termina após sair já não apresenta um aviso Desfazer na outra tela; o utilizador pode regressar ao carrinho. A sincronização global de carrinho permanece; ainda pode reconstruir linhas da vista activa e exige QA real de foco.
- Sem alteração de preços, quantidade máxima, lock, armazenamento, isolamento por loja ou WhatsApp. Não é cancelamento de gravações iniciadas, nem elimina todas as corridas de foco dentro da mesma visita.

## Pesquisa e comparação

- [Apple HIG — Feedback](https://developer.apple.com/design/human-interface-guidelines/feedback/): feedback no contexto e interrupção proporcional; aplicado à protecção dos avisos e foco do carrinho.
- [Apple HIG — Search fields](https://developer.apple.com/design/human-interface-guidelines/search-fields): padrões familiares; preservados campo, filtros e separadores, sem novas escolhas.
- [Baymard — E-Commerce Search](https://baymard.com/research/ecommerce-search) e [Product Lists & Filtering](https://baymard.com/research/ecommerce-product-lists): facilitar descoberta e avaliação de resultados; aplicado à coerência de estado e contagem, não como prova de conversão.
- [Baymard — Cart & Checkout](https://baymard.com/research/checkout-usability): revisão de fluxo de carrinho; mantida negociação directa por loja.
- [MDN — Intersection Observer](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API): carregamento incremental assíncrono; mantido o observer e retry, sem introduzir polling.
- [web.dev — Browser-level image lazy loading](https://web.dev/articles/browser-level-image-lazy-loading): evitar descarregar recursos fora da vista desnecessariamente, não atrasar imagens críticas. O feed já usa eager/high nas primeiras quatro e lazy nas restantes; não alterado sem medição de LCP. Prioridades de imagens e assinatura em lote ficam para análise de desempenho posterior.

## Evidência

- Baseline R13: 321/321 frontend.
- Novos 22 testes: R13 6 passam, 16 falham; R14 22/22 passam. A comparação usa as funções reais extraídas e executadas em Node VM com dependências e DOM simulados, e uma verificação estrutural. Não são 16 defeitos independentes nem provas E2E.
- Suite integral: 343/343; 0 falhados, ignorados ou cancelados.
- npm test: saída 0; 45 linhas PASS locais SQL/PGlite; API DELETE alojada explicitamente NOT_RUN.
- npm run build: saída 0; 47 recursos essenciais, 536 KiB em pré-cache.
- Tentativa Chromium com fixture simulado roadmap, 320px claro, movimento reduzido, pedidos externos bloqueados: ERR_BLOCKED_BY_ADMINISTRATOR antes do carregamento. Sem captura ou teste visual realizado. Build final regenerado sem fixture.
- Integridade: só frontend/index.html modificado, um novo teste, 18/18 CSS, 80/80 Supabase e todos os testes/fixtures anteriores intactos (ver integrity.json), lockfile e marcação anterior ao módulo preservados. Patch, logs, inventário e hashes incluídos. Nenhuma alteração publicada.

## Reparei, não mexi / Não verifiquei

Ranking, sugestões e filtros avançados; renderização de listas grandes e prioridade de imagens; recuperação de filtros/scroll entre todas as telas; expiração exacta de promoções durante visita contínua; conflitos de carrinho dentro da mesma visita; desacoplamento de autenticação; rascunhos IndexedDB. Não verificados: capturas nos dois temas e larguras, teclado e foco real, motion, rede lenta, LCP/INP/CLS, WhatsApp real e produção. R14 aprovada nos testes locais, não Release Candidate.
