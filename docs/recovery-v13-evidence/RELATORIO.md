# Kamby Recovery & Stabilisation — R13

## Base e regras

Base exacta: `Kamby-Recovery-Stabilisation-R12.zip` (SHA-256 em `base-sha256.txt`). Revistos `AGENTS.md`, documentos de produto 00–06, contexto técnico de `CORRECTION-BRIEF`, `MERCHANT-WORKSPACE`, `PRODUCT-CREATION`, `REVIEW-END-TO-END` e relatório R12. Quatro frentes autorizadas, limitadas aos fluxos de avisos, variantes e confirmação de compra. Nenhum redesenho, publicação, acesso ao GitHub, alteração de dados ou configuração remota. Sem novos agentes independentes ou dependências.

## 1. Feedback Engineering

Causa: a expiração do aviso verificava o foco antes de iniciar a animação de saída, mas não após a espera por `finished`. Um controlo que recebesse foco durante a saída podia desaparecer. O controlador revalida a revisão do aviso e o foco depois da animação. Se o foco pertence ao aviso, cancela o efeito de saída e reagenda a expiração. Mantém os tempos existentes, a acção Desfazer e a protecção contra avisos substituídos. Não altera as mensagens, posição, paleta ou componentes dos avisos. O teste simula a chegada do foco durante uma animação; não mede o efeito visual transitório de 140 ms.

## 2. Motion Engineering

A preferência de movimento era capturada na entrada do aviso e reutilizada na saída. Agora a saída consulta novamente `prefers-reduced-motion`, evitando iniciar uma animação se a preferência mudou. Durações de entrada/saída de 160/140 ms preservadas; não foram introduzidas novas curvas, haptics ou springs. Uma mudança de preferência durante uma animação já iniciada não a interrompe automaticamente.

## 3. Layout Engineering

O preço da variante na folha de compra passou a incluir preço anterior e percentagem na R12. A regra do preço não tinha largura máxima nem quebra de palavras longas; valores monetários extensos podem exceder a coluna estreita de duas opções. Acrescentados somente `min-width:0; max-width:100%; overflow-wrap:anywhere` à regra `.action-variant-price`. Não se alteraram grelha, altura mínima, posição, tamanho de letra, cores, botões ou marcação. A verificação é estrutural de CSS; o overflow não foi reproduzido num navegador real devido ao bloqueio de acesso local.

## 4. Promotion Engineering

- A confirmação consultava preços frescos, mas só interrompia a compra quando o preço actual da opção seleccionada mudava. Agora compara também o preço anterior efectivo. Se o desconto termina ou muda, actualiza produto, selecção, preço e folha e exige revisão antes de escrever no carrinho ou abrir WhatsApp. Mensagem específica para alteração promocional, sem novo componente. A alteração de preço mantém a mensagem anterior.
- Ao adicionar unidades a uma linha de carrinho existente, a quantidade aumentava mas o preço unitário permanecia antigo. A linha passa a usar o preço efectivo confirmado da variante, recalculando o subtotal indicativo de todas as unidades dessa linha; preserva as restantes linhas e a entrada original. Não é cobrança nem preço garantido. A verificação antes do contacto continua obrigatória.
- Acrescentada revalidação dos preços ao regressar a uma PDP visível (`visibilitychange` e `pageshow` restaurado). Uma leitura por retorno elegível, sem polling e sem assinar/descarregar novamente fotografias. Deduplicação de leituras pendentes e intervalo mínimo de 30 segundos após leitura válida por visita. Protecção por identidade do produto, visita da PDP, revisão da folha de compra e geração da actualização do catálogo. Se o produto ou a estrutura de variantes muda, a revalidação apenas de preços não actua. Preserva selecção, quantidade, galeria e tenta restaurar foco de uma variante; actualiza o preview guardável. Se falha, mantém os últimos preços conhecidos; uma tentativa futura pode recuperar. A leitura usa o contrato existente de preços efectivos do catálogo; não calcula desconto a partir do relógio do dispositivo. A leitura inclui metadados do produto e a actualização do preview pode desencadear actualização de guardados pelo mecanismo existente.
- Limites: não há temporizador de expiração exacta quando a PDP permanece aberta continuamente, nem actualização de stock, atributos ou conjunto de variantes neste fluxo específico. Se a folha já está aberta, a verificação continua no momento da confirmação. Outras superfícies mantêm os mecanismos existentes de actualização. O fallback legado não garante promoções agendadas. O limite de 30 segundos é uma escolha conservadora, não um benchmark. Não foi alterada a cache global nem o service worker fonte.

## Pesquisa e decisões

- Apple HIG [Feedback](https://developer.apple.com/design/human-interface-guidelines/feedback/): comunicar no contexto, ajustar a interrupção à importância da acção.
- Apple HIG [Motion](https://developer.apple.com/design/human-interface-guidelines/motion): movimento com função e adaptação à acessibilidade; não aumentar animações por decoração.
- Apple HIG [Layout](https://developer.apple.com/design/human-interface-guidelines/layout) e [Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons): preservar consistência e adaptar ao espaço disponível.
- W3C [WCAG 2.2](https://www.w3.org/TR/WCAG22/): status messages (4.1.3), foco não obscurecido (2.4.11), alvos (2.5.8), movimento de interacção (2.3.3, AAA). Não implica certificação WCAG.
- MDN [prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion) e [visibilitychange](https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event): consulta actual da preferência e trabalho vinculado à visibilidade.
- Baymard [Product Page Price Discounts](https://baymard.com/research-articles/product-page-price-discounts): distinguir desconto e preço de forma clara, sem ambiguidade. A proposta de R12 permanece.

## Provas

- Baseline R12: 303/303 frontend.
- 18 novos testes dirigidos: R12 4 aprovados, 14 falhados; R13 18 aprovados. Seis falhas reproduzem o comportamento ou omissão estrutural nos fluxos antigos; oito testes falham na base pela ausência do novo controlador de revalidação/integração. Não são catorze defeitos independentes. Testes usam funções reais extraídas, dependências e DOM simulados e verificações estruturais.
- Suite integral: 321/321, zero falhas, cancelamentos ou ignorados. Node 22.16.0.
- `npm test`: saída 0, 45 linhas PASS (SQL/PGlite local). API DELETE alojada explicitamente NOT_RUN; sem testes remotos.
- `npm run build`: saída 0, 47 recursos essenciais, 535 KiB de pré-cache.
- Chromium: tentativa com fixture local, 320 px claro e movimento reduzido, rede externa bloqueada. A primeira navegação falhou com `ERR_BLOCKED_BY_ADMINISTRATOR`, antes de carregar a PDP. Sem capturas, dimensões renderizadas, verificação real de foco, animação ou comparação visual. Fixture temporário removido, build regenerado.

## Integridade e pendências

Quatro ficheiros fonte modificados (`index.html`, `product-action-sheet.js`, `commerce-domain.js`, `buyer-refinements.css`); um novo ficheiro de testes. 17/18 folhas CSS, 80/80 ficheiros Supabase, 64/64 testes/fixtures antigos preservados; lockfile, HTML anterior ao módulo principal e login intactos. Nenhum ficheiro fonte eliminado. Patch, hashes, inventário e logs acompanham a entrega. Build foi regenerado; sem fixture de QA na distribuição.

Reparei, não mexi: expiração exacta em visita contínua, revalidação transversal de feed e pesquisa, cache global, persistência durável dos rascunhos, separação arquitectural da conta, normalização de motion, posição dos CTA. Não verifiquei: navegador em 320/390/1040 px e temas, dispositivos físicos, contraste e foco real, rede lenta, métricas de latência, OAuth/WhatsApp real. R13 aprovada nos testes locais, não Release Candidate.
