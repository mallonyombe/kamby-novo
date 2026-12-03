# Actualização Kamby — 3 de Dezembro de 2026

Base GitHub: e5e99d39c0a3fda890d5ee3d5444169bd1cdbc1d (main, 28 de Novembro).
Base local: Kamby-Pilot-Handoff(1).zip, manifesto original verificado (762 ficheiros).

## Alterações desta revisão

Integração da fonte local. Acrescentada persistência transaccional do pedido de gravação do editor avançado antes de chamar kg_save_catalogue_product. O pedido preserva identificador, documento, produto e versão esperada; recupera-se ao reabrir o editor, sem envio automático. Sucesso só após resposta compatível e limpeza do registo local. Falha de armazenamento impede o envio. Há isolamento por backend, conta e loja e protecção contra outro handle obsoleto. Limpeza explícita do dispositivo remove também os pedidos pendentes e informa essa consequência.

Não alterado o controlador Google da entrega local nem as migrações históricas. As decisões locais de categorias, ausência de presets, analytics e marketing foram preservadas. Nenhuma migração remota aplicada. As 37 migrações da main permanecem idênticas; a cadeia local contém 43.

## Evidência local

- Integridade do ZIP original: 762 ficheiros verificados.
- Frontend: 456 testes, zero falhas (inclui 9 novos cenários de recuperação).
- SQL histórico: 45 PASS.
- Reprodução limpa: 43 migrações e 8 verificações finais PASS, em PGlite.
- Build fixture e local: sucesso; 11 verificações de distribuição PASS, 10 verificações de isolamento, 8 auditorias SQL e validação das referências PASS.
- Navegador real para IndexedDB: NOT_RUN; servidor de teste não acessível pelo navegador remoto.
- Configuração Google inspeccionada no Dashboard; login interactivo completo, SMTP, Storage HTTP e jornadas reais ainda não verificados nesta revisão.

## Infraestrutura observada

Vercel: projecto kamby-novo, domínio kambymz.vercel.app; produção publicada no commit e5e99d3. Três variáveis Production presentes: KAMBY_EXPECTED_PROJECT_REF, KAMBY_SUPABASE_URL e KAMBY_SUPABASE_PUBLISHABLE_KEY (valores write-only, não lidos). A ligação Vercel não lista este projecto, mas o painel do navegador mostra-o.

Supabase Conta 2 verificado no navegador: projecto wbjhhkjriqeloiinvbii na organização Orbion, Healthy; Google e Email ENABLED, confirmação de email activa, sem hooks configurados. Existem utilizadores com provedor Google. A organização reporta Log Ingestion 2,18 / 1 GB no ciclo; DB 38 / 500 MB e 9 MAU. Health Advisor sem erros/avisos; Security Advisor 0 erros, 17 avisos (16 avisos sobre execução de funções SECURITY DEFINER e protecção de passwords comprometidas desactivada). Os avisos das funções exigem análise de autorização, não revogação indiscriminada. Não alterados provedores, hooks, grants, dados ou plano.

O destino novo naveilvmcmywnvtvecbu devolve falta de acesso nesta conta. Aguardar decisão do titular sobre conservar Conta 2 ou concluir mudança para outra conta. A preview do commit f1ec028 falhou pelo guard de configuração sem variáveis Preview; produção não alterada. Confirmado que mudar o redeploy para Production atribuiria os domínios públicos, pelo que não foi executado antes de resolver o destino.

Estado: revisão em validação, sem publicação de produção. A cadeia fresh não é autorização para aplicar migrações a uma base com dados. O novo manifesto deste checkout substitui o manifesto do ZIP apenas para esta revisão; o original mantém-se intacto na pasta da entrega recebida.
