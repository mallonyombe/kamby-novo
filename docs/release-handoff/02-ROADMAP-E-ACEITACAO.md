# Roadmap — evidência de aceitação, não declaração de lançamento

Data: 2 de Dezembro de 2026. Base recuperada: R23-Consolidacao-Parcial (R20 + Efficiency + Free Tier). **Estado: preparação local validada parcialmente; não Release Candidate.**

| Fase | Realizado nesta entrega | Gate que permanece |
|---|---|---|
| R23 — Consolidação | Base R23 recuperada; removidas referências fixas da execução, configurações de ligação antigas e scripts antigos de publicação/fixtures; integridade por SHA. | Confirmar fonte R21/R22 e eventual versão posterior do titular. |
| R24 — Eficiência | Preserva lotes de imagens, deduplicação de conta/disponibilidade; testes de eficiência incluídos; telemetria desactivada; compilação isolada. | Medir custo, rede móvel, bytes, 404 e métricas de desempenho em execução real. |
| R25 — Segurança/privacidade | Sessões por host; URL nova obrigatória; rejeição de chave secreta; bloqueio de telemetry e marketing também na DB; nova minuta legal; RLS e grants testados em PGlite; CSP defensiva adicional. | Advisors, Auth/SMTP/OAuth/MFA, Storage real, política de retenção e validação jurídica/operador. CSP completa de scripts ainda não validada. |
| R26 — Experiência | Login original e tokens/estilos preservados; remoção da medição opcional; indicadores indisponíveis em vez de inventar actividade. | Auditoria CLEAR, todos os ecrãs, acessibilidade, contraste, teclado e percursos em browser real. Dois ensaios browser BLOCKED antes da navegação. |
| R27 — Infraestrutura | 43 migrações activas reproduzidas numa base limpa PGlite, 21 categorias, 0 users/lojas/produtos, buckets privados. Config local CLI, build por ambiente e guia com pré/pós-verificação. | Docker/stack completa, nova conta, aplicação das migrações, Auth/Storage, backup/restauro e deploy. |
| R28 — QA | 447/447 frontend, 45 linhas PASS suite histórica SQL, 8/8 auditorias SQL históricas, 43 migrações fresh + 8 verificações pós-migração, gates de build 11/11 por alvo fixture e local, isolamento 10/10; build alojado sintético passou, sem rede. | E2E integral no browser, concorrência de sessões e operações em stack real, carga local e piloto controlado. |
| Kamby 1.0 RC | NOT_RUN. | Todos os gates obrigatórios + titular aprova. |

## Descobertas e decisões

- O snapshot de produção exigia 256 categorias/154 activas, mas a reprodução limpa tinha 260/158. A migração de arquivo de legado pressupunha tabelas e 135 produtos que não devem existir numa instalação nova. Preservados os dois SQL históricos, criados dois SQL novos via CLI para instalação fresh. Não são aplicáveis a uma base povoada. Sem dados de teste importados.
- Analytics/marketing: decisão de simplificação para o piloto; contratos e históricos de segurança preservados, recolha opcional desligada também por grants. Os 3 testes antigos de opt-in foram arquivados e substituídos por 3 testes de ausência de tracking; outros testes de privacidade foram actualizados para reflectir o novo contrato. O teste de fallback de imagens usa agora um domínio de fixture. 3 novos testes da configuração de build. Total 447, não afirmar que asserções que contradizem o novo contrato permaneceram idênticas.
- Browser: `ERR_BLOCKED_BY_ADMINISTRATOR` tanto em localhost como origem sintética interceptada. Não são erros demonstrados do produto, nem PASS. Scripts para reproduzir no computador do agente estão no pacote. Docker não existe neste ambiente. Auth/Storage HTTP e OAuth reais NOT_RUN.
- A versão 2026-12-02.1 dos termos/privacidade é minuta técnica, não parecer jurídico. O operador não foi identificado juridicamente; não fingir que está aprovado. Não houve contacto com INTIC. Nenhuma conta, base, Vercel ou GitHub foi alterada. Nenhum serviço pago foi contratado.
- Não existe build operacional da conta nova, porque o ref e a chave pública ainda não foram fornecidos. Não foi criado `dist` final. O build sintético validou apenas o mecanismo de configuração e artefactos; não corresponde a um projecto real.

## Resultados e reprodutibilidade

Consultar `evidence/`: `frontend-final.log`, `sql-historical.log`, `sql-security-historical.log`, `fresh-replay.log`, `gates-fixture.json`, `gates-local.json`, `environments.json`, `build-no-config.log`, `build-old-config.log`, `build-hosted-synthetic.log`, `browser-smoke.json` e `browser-isolated/results.json`. `fresh-replay-initial.log` e `frontend-first.log` mantêm as falhas anteriores às correcções. Não omitir erros históricos. Reexecutar os comandos do guia numa pasta limpa. Depois de `npm ci`, os testes e builds fixture não devem consumir quota do Supabase alojado.
