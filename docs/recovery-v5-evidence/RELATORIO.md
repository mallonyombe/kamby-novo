# Kamby Recovery & Stabilisation — R5

## Escopo e referência

Continuação isolada de `Kamby-Recovery-Stabilisation-R4.zip`, fase 03 (navegação) e estabilidade do fluxo comercial. Intervenção restrita à abertura do carrinho por loja e à confirmação de contacto WhatsApp. Referências: `AGENTS.md`, `docs/product/00-PRINCIPLES.md` (P9, P13, P14, P15, P24, P32), `02-MOTION-FEEDBACK.md`, `03-COPY-AND-LEGAL.md`, `05-SURFACES.md` e documentação do carrinho existente. Nenhuma nova interface, biblioteca, migração ou contrato. A referência R4 tinha 185 testes frontend aprovados.

## Causa-raiz

1. `openStoreCart` alterava `scopedCart` antes de aguardar `loadStores()`. Uma operação antiga podia voltar a alterar o nome da loja ou a reabrir o carrinho. A comparação exclusiva de `location.hash` não distingue visitas diferentes ao mesmo endereço nem operações iniciadas enquanto a rota permanece igual.
2. `dispatchStoreWhatsApp` verificava apenas a loja actualmente apresentada depois das leituras remotas. Sair e voltar à mesma loja durante uma confirmação podia permitir a continuação de uma operação antiga; um erro tardio podia substituir a mensagem de outra loja.
3. A rotina `finally` do botão limpava incondicionalmente o estado de processamento e restaurava o scroll. O mesmo elemento é reutilizado entre visitas; o pedido anterior podia bloquear a nova operação inicialmente, ou modificar o seu estado mais tarde.
4. Uma confirmação pendente no lock do carrinho podia alterar os preços depois de abandonar o fluxo.

## Alteração mínima

- `frontend/index.html`: geração de pedidos de abertura (`storeCartRequest`) e geração de visitas (`storeCartVisit`) independentes. Resolver o nome da loja em variável local; confirmar geração e endereço antes de aplicar estado, DOM ou histórico. Invalidar aberturas pendentes nos pontos de entrada do router, das vistas principais, da PDP e da loja.
- Invalidar a visita ao abrir ou fechar o carrinho, limpar estado ocupado e invalidar verificações de disponibilidade associadas ao botão. Proteger o fluxo de confirmação após leituras remotas, dentro da função de mutação do carrinho (antes de aplicar as alterações comerciais), após a persistência, após a verificação final de disponibilidade, no tratamento de erro e na ligação de continuação. A rotina de limpeza só afecta a visita que a iniciou.
- `tests/store-cart-navigation-races.test.mjs`: executar funções reais extraídas do controlador de `index.html` em Node VM, com DOM, rede, armazenamento e contactos simulados. A função de agrupamento do carrinho é a função real de domínio. Nove ensaios comportamentais e um ensaio estrutural de integração dos pontos de cancelamento. Não foram modificados os testes anteriores.

## Evidência RED/GREEN

| Ensaio | R4 | R5 |
|---|---|---|
| Resposta antiga de directório não substitui a escolha recente | FAIL | PASS |
| Fechar durante leitura cancela abertura mesmo com o mesmo hash | FAIL | PASS |
| Sair e regressar à mesma loja não retoma contacto antigo | FAIL | PASS |
| Erro tardio não modifica a mensagem de outra loja | FAIL | PASS |
| Operação anterior não interfere com novo botão ocupado/scroll | FAIL | PASS |
| Confirmação cancelada enquanto aguarda lock não altera preços | FAIL | PASS |
| Confirmação normal valida catálogo e encaminha para a loja correcta (contacto simulado) | PASS | PASS |
| Preço alterado exige revisão sem abrir WhatsApp | PASS | PASS |
| Loja fechada continua a bloquear confirmação | PASS | PASS |
| Pontos de entrada de navegação invalidam abertura pendente (estático) | FAIL | PASS |

Os dez testes finais foram executados contra o código R4 e R5, sem alteração entre as duas execuções. Resultado R4: 3/10. R5: 10/10. Não houve envio de mensagens, compras, acesso a contas reais ou escrita remota. No quinto caso a R4 falha já na tentativa de iniciar o segundo pedido por manter o botão ocupado; o ensaio R5 verifica adicionalmente que a primeira conclusão não desbloqueia nem reposiciona o segundo.

## Verificação completa

- Baseline: 185/185 testes frontend.
- R5: 195/195 testes frontend; zero falhas, ignorados ou cancelados.
- `npm test`: 45 linhas PASS no ambiente local SQL/PGlite; o teste de DELETE na API alojada continua explicitamente NOT_RUN. Não é uma auditoria remota.
- `npm run build`: concluído; 47 recursos essenciais, aproximadamente 521 KiB de pré-cache.
- Diff de produção restrito a JavaScript incorporado em `frontend/index.html`. A marcação e os estilos anteriores ao módulo principal, 18 folhas CSS, 80 ficheiros Supabase, dependências e testes existentes são comparados por SHA-256 à R4. O build `dist` foi regenerado; documentação e evidências foram adicionadas.
- Referência SHA-256, inventário, patch incremental e logs em `docs/recovery-v5-evidence/`.

## Limites / reparei, não mexi

- Os testes isolados não exercitam o navegador real, a gestão efectiva do histórico Android/iOS, o teclado, a acessibilidade, a disponibilidade do WhatsApp, a rede Supabase em produção ou a integridade visual. Não executei novo ensaio Chromium devido ao bloqueio documentado anteriormente. Não considero as fases 02–08 concluídas.
- A invalidação de uma visita não aborta fisicamente pedidos HTTP já enviados; impede efeitos tardios sobre o fluxo. Uma escrita local já confirmada antes da navegação não é revertida. O leitor de armazenamento pode executar a sua migração legada previamente existente antes de chamar a função de mutação; o ensaio do lock prova a não aplicação de alterações comerciais, não a ausência de qualquer operação de armazenamento.
- A confirmação final continua dependente de snapshots locais e do contrato de catálogo existente. A concorrência de alterações de preço/contacto noutras abas após a validação, as confirmações assíncronas de saída do editor de lojista, a preservação integral de scroll em travessias e a invalidação dos pedidos de produto/loja exigem testes próprios. Não foram reestruturadas nesta revisão.
- A autenticação independente do lojista, a auditoria visual completa, consolidação CSS, auditoria remota, desempenho e PWA em dispositivos continuam no plano.

## Reprodução e rollback

`npm ci`, `npm run test:frontend`, `npm test`, `npm run build`. Para apenas este conjunto: `node --test tests/store-cart-navigation-races.test.mjs`. A distribuição inclui código-fonte e `dist`; exclui `node_modules`. Preservar R4 e verificar o patch antes de integrar. Nenhuma publicação efectuada; não promover esta revisão a Release Candidate sem QA real.
