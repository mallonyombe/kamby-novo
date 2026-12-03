# Kamby R16 — ciclo incremental de imagem e memória
Data: 1 de Dezembro de 2026. Base: Kamby-Recovery-Stabilisation-R15.zip, SHA-256 7a44f96e9e1856f698ab832d1e2e936226b61eb0f273edc6a8d27119d7b11b55. ZIP de entrada passou teste de integridade. Extracção isolada em recovery-v16.

## Escopo e evidência
Inspecionados AGENTS.md, documentação product/00–06, CORRECTION-BRIEF, MERCHANT-WORKSPACE, PRODUCT-CREATION e REVIEW-END-TO-END; inspecionados prepare-photo.js, catalogue-cache.js, catalogue-photos.js, sw.js e pwa.js. Plano: corrigir ciclo de vida de fotografia sem tocar no layout ou contratos. Apenas prepare-photo.js e novo teste de regressão alteram fonte/testes. Build regenera chunks com hashes; remoções em dist são artefactos gerados, não fontes.

- Fallback sem Image.decode: handlers agora são instalados antes de src, evitando perda de evento imediato. Reprodução com mock de evento síncrono (não prova ocorrência num navegador real).
- Canvas temporário: dimensões zeradas após codificação ou falha, antes de libertar a imagem decodificada. MDN documenta que alterar width limpa o backing buffer: https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/width . Não foi medida memória real nem latência.
- Global Elite: tentativa de abrir https://www.globalelite.com.br/ falhou por inacessibilidade; nenhuma conclusão de design ou segurança inferida.

## Provas
Baseline frontend 365/365; red 0/2; green 2/2; suite final 367/367. Build aprovado, 47 recursos essenciais e 536 KiB pré-cache. SQL local: 45 linhas PASS; DELETE real via API permanece NOT_RUN conforme log. Dependências locais reutilizadas da R15, sem instalação nova. Logs e patch anexos. Sem alterações de CSS, login, marca, contratos, Supabase ou dados reais. Sem GitHub/Vercel.

## Não verifiquei / reparei, não mexi
Navegador real, capturas, teclado, estados visuais e benchmarks de memória não executados neste ciclo; não declarar validação visual. Cache e PWA inspecionados, sem mudanças neste ciclo; a revisão de performance completa permanece pendente. Sem alteração gratuita dos mecanismos já testados. Próximo foco: cache/runtime do service worker e recuperação offline com testes dirigidos. Nenhum agente independente executado.
