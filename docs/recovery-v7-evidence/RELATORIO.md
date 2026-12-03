# Kamby — Recovery & Stabilisation R7

## Âmbito e base

Revisão incremental sobre o ZIP R6, sem GitHub, publicação ou operações remotas. Três frentes: navegação assíncrona e integridade comercial (fase 03), ergonomia e acessibilidade da folha de compra (fase 04), progresso real e Design System (fase 05). A referência UX é a exposição das sete leis fornecida pelo titular; as regras do produto estão em `AGENTS.md` e `docs/product/00–06`. Foram preservados os componentes existentes. O processo não demonstra aumento de conversão nem conclusão integral das fases.

## 1. Navegação e integridade comercial

**Reprodução:** abrir a folha do produto, confirmar, sair, reabrir a mesma folha e resolver o pedido antigo. R6 permite que um resultado tardio feche a nova folha, que um erro antigo apareça na nova confirmação e que o finally liberte o botão novo. O callback original também podia aplicar preço obsoleto, escrever no carrinho após espera pelo lock ou abrir um contacto externo depois de a folha ter sido abandonada. A igualdade do ID do produto não identifica uma visita (problema ABA).

**Alteração:** geração `visit` no controlador `product-action-sheet.js`. A função `isCurrent()` é passada ao callback real no HTML. Abertura/fecho invalidam o contexto anterior; os efeitos após as leituras assíncronas, a disponibilidade da loja e o lock de carrinho verificam a geração. O callback de confirmação do carrinho também verifica a geração da PDP antes de apresentar feedback. Uma segunda abertura não reinicia uma confirmação activa. O fecho repetido não rouba o foco de um destino posterior.

**Preservação:** confirmação normal, revisão obrigatória do preço actualizado, verificação de disponibilidade, quantidades, analytics de intenção/contacto e integração WhatsApp. Não introduzimos pagamento, etapas adicionais, mudança de RPC ou de preço. Uma escrita já efectivada não é revertida; o pedido HTTP anterior pode completar, mas não deverá produzir novos efeitos de UI ou contacto depois da invalidação.

## 2. Fitts e Jakob — ergonomia da compra

- `commerce.css`: o controlo de quantidade tinha 40 × 44 px; passa a utilizar `--ui-target` (44 px) em ambos os eixos e não encolhe no flex. A alteração não substitui o desenho dos botões. A distância efectiva e o layout em 320 px exigem validação visual.
- `product-action-sheet.js`: ao seleccionar uma variante com teclado, o novo botão recebe foco e é trazido para a área visível da lista. Preserva as setas/Home/End, variantes indisponíveis, preços e escolhas existentes.
- A acção primária e a hierarquia existentes foram preservadas. Não foi acrescentada qualquer opção nem texto decorativo.

## 3. Zeigarnik e gradiente de meta — progresso real

`openSellerSetup` mostrava duas etapas numa grelha de três colunas. Também apresentava «A tua loja» como segunda etapa quando uma loja existente só precisava aceitar termos novos. A etapa corrente e as concluídas tinham a mesma barra preenchida.

- `seller-setup.js`: etapas derivadas do contexto real — loja nova autorizada: Termos → A tua loja; loja já atribuída que requer termos: apenas Termos. A lista anuncia etapa actual e total; a conclusão recebe descrição acessível.
- `seller-setup.css`: grelha adapta-se à quantidade efectiva de etapas; a etapa corrente tem contorno e apenas as concluídas são preenchidas. Usa tokens existentes. Não são acrescentadas etapas, telemetria ou registo público de lojista.
- O avanço só ocorre quando os termos foram confirmados pelo serviço, e uma falha mantém a etapa. A identidade da loja atribuída e os rascunhos existentes permanecem intactos. O fluxo de criação existente não foi ampliado; qualquer decisão futura sobre activar/desactivar esse fluxo está fora deste escopo.

## 4. Aplicação das sete leis

| Lei | Intervenção nesta revisão | O que ainda precisa de evidência |
|---|---|---|
| Fitts | Alvo de quantidade corrigido no CSS | Dimensões computadas, distância e ergonomia no dispositivo |
| Hick | Não adicionar escolhas, preservar uma confirmação contextual | Contagem de decisões e hierarquia em todas as telas |
| Zeigarnik | Estado de configuração derivado da confirmação, rascunho preservado | Retoma real após interromper configuração e editor |
| Jakob | Foco, rolagem da variante, fecho e navegação previsíveis | Teclado e Voltar reais em mobile/desktop |
| Gradiente de meta | Uma ou duas etapas reais, sem coluna fantasma nem conclusão falsa | Capturas dos estados; observação de conclusão no piloto |
| Von Restorff | Manter a acção principal existente e distinguir etapa actual de concluída | Contraste e hierarquia visual nos dois temas |
| Miller | Agrupar critérios por tarefa, não impor o número sete | Avaliação de densidade nas Definições, pesquisa e painéis |

`docs/product/00-PRINCIPLES.md` e `06-CHECKLIST-ANTI-IA.md` incluem critérios operacionais permanentes. As leis são heurísticas; não se assume causalidade ou melhoria de conversão sem observação de utilizadores.

## 5. Testes e prova

| Comando / comparação | Resultado |
|---|---|
| `npm run test:frontend` na R6 | 207/207 |
| Novo ficheiro de testes contra fontes R6 | 4/19 passam; 15 falham |
| Novo ficheiro contra R7 | 19/19 |
| Suite completa R7 | 226/226, sem falhas, cancelamentos ou skips |
| `npm test` | exit 0; 45 linhas PASS locais, incluindo migrações e isolamento; API DELETE alojada explicitamente NOT_RUN |
| `npm run build` | exit 0; 47 recursos essenciais, 523 KiB em pré-cache |
| Browser QA existente | NOT_RUN: `ERR_BLOCKED_BY_ADMINISTRATOR` antes da primeira tela |

Os 19 novos testes incluem execução dos controladores reais com DOM e dependências simulados, execução isolada do callback real da PDP e verificações estruturais de CSS/JS. 15 casos falhados não equivalem a 15 defeitos independentes. Os testes de regressão confirmam também os caminhos válidos (fecho e foco, recusa de termos, preço alterado e disponibilidade da loja). Não são testes E2E nem prova de acessibilidade visual. Os logs baseline/red-final/green/frontend/build/sql/browser e o patch estão no directório de evidências. O build foi regenerado depois do ensaio de browser para remover fixtures de QA.

## 6. Alterações e integridade

Cinco ficheiros de frontend: `index.html` (somente callback do produto), `product-action-sheet.js`, `commerce.css`, `seller-setup.js`, `seller-setup.css`. Dois documentos de produto actualizados. Um novo ficheiro de testes `tests/recovery-r7-ux.test.mjs`. Nenhum teste anterior alterado ou retirado. A marcação antes do módulo e depois de `</script>` permanece byte a byte idêntica; login, logótipo e respectivos estilos não mudaram. 16 das 18 folhas CSS permanecem idênticas; as duas modificadas têm escopo da folha de compra e da configuração da loja. 80 ficheiros Supabase idênticos, dependências e lockfile preservados. Dados reais não consultados nem alterados. O inventário SHA-256 acompanha o ZIP.

## 7. Não verificado e próximos passos

- Capturas antes/depois, larguras 320/390/1040, temas, alvos computados, leitura por leitor de ecrã, teclado físico/virtual, movimento reduzido e regressão visual de todas as superfícies: NOT_RUN.
- Fluxos reais de OAuth, email de recuperação, envio WhatsApp e integração remota: NOT_RUN. Nenhum contacto foi aberto pelos testes (efeito simulado).
- A fase 02 ainda precisa da separação completa entre conta e editor comercial; fase 03 precisa de testes reais de navegação; fases 04/05 estão parciais; fases 06/07/08 requerem auditoria e validação adicionais. Não há Release Candidate.
- Reparei, não mexi: o indicador de progresso no restante painel e os formulários de criação/edição precisam de uma auditoria visual e de fluxo própria; não adicionar indicadores a compras simples. Rever agrupamento de Definições, filtros e tarefas do lojista com evidência de utilizadores; o login aprovado permanece intocável.
- Para retomar: `npm ci`, `npm run test:frontend`, `npm test`, `npm run build`; depois executar os fixtures de comprador e lojista num ambiente de navegador autorizado. A pasta `dist` do pacote não contém fixtures de QA.

## Decisão

R7 é uma revisão incremental local, com 19 testes novos e correcções comprováveis de lógica. Não declarar validação visual nem conclusão integral das fases 03–05 antes de passar os critérios de `AGENTS.md` em navegador real. Não publicar automaticamente.
