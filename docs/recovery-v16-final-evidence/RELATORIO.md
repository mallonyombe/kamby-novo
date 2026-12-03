# Kamby Recovery & Stabilisation — R16 (complemento final)
Data: 1 de Dezembro de 2026. Base autorizada: R15; SHA-256 7a44f96e9e1856f698ab832d1e2e936226b61eb0f273edc6a8d27119d7b11b55. Encontrada e verificada uma R16 incremental já existente (SHA-256 03a9202167731c6a124b4ec301b69f1f94296fa773fc16e4d6b8ef430e2a77bd); complementada em extracção isolada, sem substituir o arquivo anterior. O relatório e os logs desse primeiro ciclo continuam em docs/recovery-v16-evidence. Consultados AGENTS.md, documentação product/00–06 e documentos CORRECTION-BRIEF, MERCHANT-WORKSPACE, PRODUCT-CREATION, REVIEW-END-TO-END; inspeccionados sw.js, pwa.js, prepare-photo.js, catalogue-cache.js, index.html (cache assinada), product-composer.js e merchant-workspace.js.

## 1. Cache Architecture
- Range e If-Range passam directamente pela rede: anteriormente o handler podia responder com o recurso completo da cache, ignorando a semântica de intervalo. Não implementado um servidor de intervalos offline.
- Apenas status 200 não redireccionado, sem private/no-store e sem Vary *, Cookie ou Authorization, é elegível para gravar um recurso completo. 206/204 não entram no shell; Vary * e respostas dependentes de identidade também são excluídas. A instalação continua estrita; falhas de cache runtime não descartam uma resposta válida da rede. Mantidas allowlist de build, exclusões privadas, versões e estratégia de activação. O teste de redireccionamento não foi isolado em caso próprio; a regra foi verificada por revisão do código.
- Limite de 256 URLs assinadas, TTL de 50 minutos e deduplicação existentes preservados. Não alterado o contrato do catálogo nem introduzida uma cache de preços.

## 2. Image Engineering
- Primeiro ciclo: handlers do fallback Image instalados antes de src (evento imediato simulado); segundo ciclo: dimensões não finitas, nulas/negativas, área excessiva e destino inválido rejeitados antes de alocar canvas; destino inválido rejeitado antes da descodificação. Mantidos formatos, WebP 0,88, proporções, limites de 1600/768 usados pelos chamadores e validação comercial. Sem alterações de lazy loading, srcset, CDN ou compressão adaptativa; exigem medições e validação visual.

## 3. Memory Engineering
- Primeiro ciclo: canvas temporário reduzido a zero depois de codificar ou falhar, mantendo libertação do bitmap/URL. Segundo ciclo: imagem descodificada inválida libertada e nenhuma alocação de canvas. São observações do estado dos mocks, não medições de RAM. O limite de 60 milhões de pixels continua a ser verificado após descodificação; não é uma protecção garantida contra pico de RAM anterior à descodificação.
- Lotes de quatro recursos na instalação e processamento sequencial das fotografias no editor preservados. Não alterados limites nem introduzido novo escalonador global.

## 4. PWA Engineering
- BeforeInstallPromptEvent só pode ser usado uma vez. A R15 repunha o evento consumido após falha e podia abrir outro prompt durante uma operação pendente. A R16 final guarda somente eventos novos e usa um bloqueio enquanto o pedido está activo. O convite permanece oculto durante a operação; mensagens, iOS e registo do service worker existentes preservados.
- Sem skipWaiting forçado, sem recarregamento automático, sem alterações ao manifesto. A instalação offline e o ciclo de actualização ainda precisam de teste real.

## 5. Referências externas verificadas
- MDN Cache API: https://developer.mozilla.org/en-US/docs/Web/API/Cache
- MDN Cache.put: https://developer.mozilla.org/en-US/docs/Web/API/Cache/put
- MDN Range: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Range
- MDN Vary: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Vary
- MDN instalação PWA: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/How_to/Trigger_install_prompt
- MDN prompt(): https://developer.mozilla.org/en-US/docs/Web/API/BeforeInstallPromptEvent/prompt
- MDN Canvas toBlob: https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toBlob
- web.dev Service workers: https://web.dev/learn/pwa/service-workers
- web.dev Caching: https://web.dev/learn/pwa/caching

## 6. Evidência
R15: 365 testes (log preservado do primeiro ciclo). R16 incremental: 367/367 (reexecutados nesta sessão), 2 testes novos red 0/2, green 2/2 (logs do primeiro ciclo). Complemento: 15 testes dirigidos, red 1/15, green 15/15. Suite cumulativa 382/382; 45 linhas PASS SQL/PGlite; DELETE real API NOT_RUN. Build 47 recursos essenciais, 537 KiB. Medição estática exacta: R15 548816 bytes; R16 final 548992 bytes (+176 bytes); não confundir bytes não comprimidos com tráfego de rede. Não foram instaladas dependências. Testes usam mocks e não medem RAM, latência, qualidade fotográfica nem disponibilidade offline real. 17 novos testes acumulados, 16 casos antes falhados, não 16 defeitos independentes.

## 7. Integridade, limitações e decisões
Diff cumulativo apenas três fontes (prepare-photo.js, sw.js, pwa.js), dois novos testes e artefactos/documentação; HTML, todas as 18 folhas CSS, login, marca, Supabase, testes anteriores, dependências e contratos preservados. Dist regenerada; chunks antigos retirados exclusivamente como artefactos compilados. Nenhum dado real alterado, nenhuma publicação, nenhum acesso a GitHub/Vercel. Sem agentes independentes executados.
Tentativa de Chromium Python Playwright sobre o build, com bloqueio de pedidos externos pelo contexto, falhou na navegação local com ERR_BLOCKED_BY_ADMINISTRATOR antes da primeira tela. Não verificados: capturas, instalação real, actualização entre versões, teclado, offline efectivo, RAM, latência, Core Web Vitals. Nenhum benchmark de qualidade/compressão real. Reparei, não mexi: cache miss do shell antigo após expulsão, crescimento dos pedidos de imagem de várias superfícies, srcset/formatos adaptativos e orçamento de pixels antes da descodificação. Não declarar as quatro frentes integralmente concluídas.
