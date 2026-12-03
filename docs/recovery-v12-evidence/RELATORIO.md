# Kamby Recovery & Stabilisation — R12

## Escopo e base

Base exacta: Kamby-Recovery-Stabilisation-R11.zip; SHA-256 em `base-sha256.txt`. Leitura de AGENTS.md, documentos de produto 00–06 e contexto técnico. Intervenção autorizada: identificar as variantes promocionais antes da selecção, no selector existente e na folha de compra, sem redesenho. Não foram criados agentes independentes, alterados dados reais ou publicados ficheiros.

## Causa e solução

O catálogo já solicita `effective_price_minor` e `effective_previous_price_minor` (com compatibilidade para contratos antigos). O normalizador PDP conserva o preço anterior de cada variante. A renderização das opções mostrava nome e preço individual oculto por CSS; só a opção seleccionada mostrava a poupança no preço principal. A folha de compra já apresentava o preço anterior riscado, mas sem percentagem explícita.

- `commerce-domain.js`: função `promotionLabel`, partilhada pelo feed, PDP e folha de compra. Calcula desconto a partir dos preços efectivos em unidades monetárias menores, arredondando por defeito e usando «Promoção» quando o desconto é inferior a 1%. Não aceita preços não finitos, negativos ou sem poupança. Preserva arredondamento e texto do feed para preços válidos.
- `index.html`: acrescenta somente um `span` textual de promoção aos selectores de variantes disponíveis em promoção; sem reordenar ou seleccionar automaticamente. O `aria-label` informa nome, preço actual, preço anterior e desconto; opções esgotadas continuam desactivadas e anunciam a indisponibilidade. O preço principal, poupança, galeria, navegação e acções existentes permanecem inalterados.
- `product-action-sheet.js`: utiliza o mesmo rótulo na linha de preço já existente, mantendo o preço anterior riscado. Não altera quantidades, confirmação ou validação comercial.
- `commerce.css`: regra restrita aos dois selectores, texto de 11 px, altura de linha 14 px e cor `--buyer-selection-ink` já usada nas promoções do feed e preço principal. Não introduz fundo, borda, cor literal ou animação nova. Os preços individuais dos chips permanecem ocultos como antes. A segunda linha pode aumentar a altura intrínseca da fila quando existem descontos; a dimensão efectiva precisa de validação visual.

## Dados, cache e limites

Nenhuma modificação de schema, RPC, RLS, Supabase remoto, cache, service worker fonte, política de validade ou lógica de compra. Preços efectivos do servidor e revalidação comercial existentes preservados. A remoção de uma promoção é reflectida quando o controlador volta a renderizar com dados efectivos actualizados; não foi criado temporizador de expiração numa PDP que permanece aberta. O fallback legado que não suporta preços efectivos mantém o comportamento anterior e não garante expiração programada. Não há medições de latência, contraste renderizado ou estabilidade visual.

## Provas

- Baseline R11: 293/293 testes de frontend.
- 10 testes novos executados na base: 1 aprovado, 9 falhados; na R12: 10/10. Incluem execução real do renderizador PDP isolado em DOM simulado, do controlador de compra, verificação de arredondamento e uma verificação estrutural de CSS. O número de falhas não equivale a nove causas independentes.
- Suite integral de frontend: 303/303, nenhuma falha, cancelamento ou teste ignorado.
- Build: aprovado; 47 recursos essenciais, 530 KiB de pré-cache. O build removeu `dist/merchant-mobile-qa.html`, fixture gerado que não deve integrar a entrega de produção; os geradores e fixtures de origem permanecem intactos.
- SQL local: 45 linhas PASS. O gerador do SQL alojado identifica API DELETE como NOT_RUN; nenhum teste remoto foi executado.
- Chromium: tentativa com fixture local do catálogo e rede externa bloqueada; primeira navegação falhou com ERR_BLOCKED_BY_ADMINISTRATOR. Nenhuma captura, medição dos chips, teste real de teclado, animação, contraste ou inspeção visual foi concluída. Fixture temporário retirado do dist.

## Integridade e revisão

Quatro ficheiros fonte alterados, um ficheiro de testes acrescentado. 17/18 CSS, 80/80 ficheiros Supabase e 63/63 testes/fixtures anteriores intactos; lockfile e HTML anterior ao módulo principal byte a byte preservados. Não houve eliminação de código-fonte. Patch, inventário, hashes e logs incluídos neste directório.

Reparei, não mexi: desacoplamento integral da conta, IndexedDB para rascunhos, expiração automática com PDP aberta, auditoria global dos estilos e cache. Não verifiquei: aparência final em 320/390/1040 px em claro/escuro, outros tamanhos, foco real, ecrãs físicos, OAuth, integração remota. R12 pronta para validação local, não Release Candidate.
