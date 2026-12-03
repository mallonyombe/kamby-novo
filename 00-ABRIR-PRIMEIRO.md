# Kamby — Pilot Handoff (nova conta)

**Não é Release Candidate nem uma implantação já executada.** Esta entrega é código-fonte preparado para instalação limpa, com evidência local. Não há `dist` pronto a publicar nem credenciais da nova conta. Não abrir `frontend/index.html` directamente, nem reaproveitar um `dist` antigo.

1. Extrai numa pasta vazia. Executa `python3 iniciar-kamby.py --verificar` **antes de editar**. Se falhar, pára. Regista o SHA-256 do ZIP e o da árvore.
2. Lê `AGENTS.md` e `docs/release-handoff/01-GUIA-DO-AGENTE.md` integralmente. As regras de migração novas prevalecem sobre instruções históricas de deploy.
3. Consulta `docs/release-handoff/02-ROADMAP-E-ACEITACAO.md`: cada gate tem estado explícito. Não confundir compilação com lançamento.
4. Executa a suite local e reproduz as 43 migrações numa base vazia, sem seed. Nunca usa a conta de teste antiga. Só depois, com autorização explícita e o novo project ref, prepara a migração remota.
5. Configura Auth, SMTP, Storage, MFA e URLs. A publicação depende dos gates de QA, operação e validação jurídica. O plano é Free, sem compras ou serviços pagos.

**Proveniência:** R23-Consolidacao-Parcial (R20 + Efficiency + Free Tier), recuperada da Library. Não foi encontrada a fonte integral da R21/R22. Se tens código mais recente, compara-o e integra estas alterações antes de substituir qualquer pasta. A base original mantém-se intacta.

**Pasta histórica:** `docs/release-handoff/history/` e `supabase/migration-archive/` não são fontes executáveis. Contêm evidência e instruções antigas, nunca scripts para executar automaticamente. O `README.md` histórico foi actualizado com esta precedência.
