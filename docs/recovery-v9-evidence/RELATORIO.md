# Kamby Recovery & Stabilisation — R9

## Escopo e método
Base: ZIP R8 exacto (SHA-256 em `base-sha256.txt`). Quatro intervenções autorizadas no mesmo ciclo: integridade dos editores/rascunhos, distinção entre gravação e atualização, preservação do contexto de scroll, redução de pedidos do directório. Cópia isolada; sem GitHub, Vercel ou Supabase remoto. Leitura dos documentos `AGENTS.md`, `docs/product/00` a `06` e documentos técnicos `CORRECTION-BRIEF`, `MERCHANT-WORKSPACE`, `PRODUCT-CREATION`, `REVIEW-END-TO-END`. Critérios P13, P14, P16, P22, P24, P36; Zeigarnik e Jakob. Não alterar login nem introduzir nova interface. Nenhuma dependência adicional.

## 1. Integridade de editores e rascunhos (P0)
`frontend/product-composer.js`: uma decisão assíncrona de saída podia actuar no modelo de outro artigo após encerramento forçado. A decisão fica associada ao objecto original; rejeita-se se o editor já foi substituído, fechado, está ocupado ou tem pedido incerto. A gravação captura o modelo, ID da loja e geração da visita, validando-os após autenticação, upload e RPC antes de continuar. Caminhos Storage utilizam o ID original, não variáveis de outra visita. O fecho liberta os controlos do editor encerrado; o finally de um pedido antigo não desbloqueia o novo editor. Preservada a estrutura do documento RPC e mecanismo de pedido idempotente. Um upload ou gravação que já começou não é fisicamente cancelado nem revertido. A persistência durável de rascunhos com imagens, conflitos entre abas e fluxo legado ainda não foi implementada nesta revisão.

## 2. Gravação confirmada vs atualização posterior (P0)
`product-composer.js`: após resposta RPC bem-sucedida, separar a atualização do catálogo do tratamento de erros do formulário; mensagem confirma a gravação e indica que o catálogo não pôde atualizar, se necessário. Não reapresentar erro de submissão de um formulário já fechado; só anunciar no contexto válido. `merchant-workspace.js`: `saveStorePhoto` distingue falha antes e depois da confirmação RPC; não remove fotografia por causa de falha posterior de atualização nem declara falha da gravação confirmada. Conflito real de versão continua com feedback de erro. A separação não é ainda transversal a todas as operações do painel; investigar publicação, categorias, configurações e eliminação de produtos. A resposta de rede ambígua e a política de limpeza de uploads temporários merecem análise separada.

## 3. Contexto de scroll (P1)
`frontend/index.html`: restauração assíncrona da posição de scroll ao fechar ficha de produto e montra valida geração, hash de destino, vista de origem e isolamento das outras subtelas. Captura a posição antes do callback; rejeita efeitos de visitas obsoletas. Retorno normal à origem permanece. Não equivale à validação real de scroll, filtros, foco ou teclado; não foi implementada persistência adicional de filtros nesta revisão.

## 4. Directório de lojas (P1)
`frontend/index.html`: pedidos de atualização forçada recebidos durante o mesmo carregamento partilham uma atualização subsequente (não se perde a invalidação). Em caso de falha, a vista deixa de se declarar carregada, permitindo recuperar no próximo acesso normal. Teste com um carregamento inicial e três invalidações simultâneas: 2 consultas na R9 em vez de 4 na R8. Não é uma medição de latência ou de consumo de dados em produção. Não alterar filtros, contratos HTTP nem dados.

## 5. Evidência
| Verificação | Resultado |
|---|---|
| Baseline R8 | 247/247 frontend |
| 21 novos testes executados na R8 exacta | 8 passaram, 13 falharam (0 cancelados/ignorados) |
| Mesmos 21 testes na R9 | 21/21 |
| Suite final | 268/268 frontend, 0 falhados/cancelados/ignorados |
| SQL local | exit 0, 45 linhas PASS; API DELETE alojada explicitamente NOT_RUN |
| Build | exit 0, 47 recursos essenciais, 527 KiB de pré-cache |
| Sintaxe | node --check nos dois módulos JS modificados, build inclui HTML |
| Integridade | 18/18 CSS, 80/80 Supabase, 60/60 ficheiros anteriores de testes/fixtures, lockfile e marcação anterior ao módulo principal intactos; nenhum ficheiro anterior de origem removido |

Os testes novos executam funções reais extraídas em VM Node com mocks de DOM, rede, sessão, temporizadores e armazenamento. São 13 casos de regressão que falhavam, não necessariamente 13 causas independentes. Os casos normais confirmam descarte/guardar rascunho, remoção de fotografia, conflito, leitura concorrente, retorno de scroll e gravação do produto. Os testes não demonstram comportamento de navegador real nem ausência de outros defeitos.

## 6. Ficheiros e reprodução
Três fontes alteradas: `frontend/index.html`, `frontend/product-composer.js`, `frontend/merchant-workspace.js`. Um novo teste: `tests/recovery-r9-four-fronts.test.mjs`. Build `dist` regenerado. `recovery-v9.patch` contém diff incremental; `integrity.json` e `source-sha256.txt` documentam a comparação de bytes e hashes; logs incluídos. ZIP exclui node_modules.

Executar: `npm ci`, `npm run test:frontend`, `npm test`, `npm run build`. Testes dirigidos: `node --test tests/recovery-r9-four-fronts.test.mjs`.

## 7. Limites e backlog
Chromium NOT_RUN nesta revisão, devido ao bloqueio documentado na R7; sem capturas antes/depois, OAuth real, dispositivos, medições ou validação de acessibilidade. Dados reais e produção intactos. Não declaro qualquer das quatro frentes concluída integralmente: as alterações resolvem casos delimitados. Próximo bloco de quatro frentes: ciclo de vida PWA/memória, desacoplamento da autenticação, consolidação controlada de tokens e revisão transversal de UX, com prioridade a persistência de rascunhos e à separação de gravação nas operações restantes se a investigação revelar riscos P0. Não publicar sem validação autorizada.
