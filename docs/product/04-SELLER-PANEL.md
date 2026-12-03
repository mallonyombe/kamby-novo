# 04 — Painel do lojista

Contrato de preservação derivado de `../MERCHANT-WORKSPACE.md`, `../PRODUCT-CREATION.md`, `../MERCHANT-ACTIVATION.md` e `../adr-002-managed-stores.md`. As decisões detalhadas permanecem nos documentos de origem.

- A gestão cria/atribui lojas; o lojista gere apenas lojas autorizadas. Não acrescentar registo público de lojista.
- Preservar resumo, catálogo/produtos, actividade, loja, editor, categorias atribuídas, variantes, fotografias, preço, stock e promoção.
- Usar as RPCs e políticas existentes; autorização real no backend, não apenas ocultação de controlos.
- A autenticação do comprador não pode depender de qual editor comercial é escolhido. Não criar formulários duplicados.
- Preservar a sidebar e cabeçalhos actuais. Não esconder campos nem remover capacidade do backend com base nesta síntese.

Aceitação: testar loja atribuída, não atribuída, estados de loja, edição, upload, erro, cancelamento, rascunho e publicação com fixtures e conta autorizada. Dados reais nunca são escritos por ensaios automáticos.
