# Kamby — correcção de eficiência (base R20 consolidada)

Data: 1 de Dezembro de 2026. Estado: validado localmente, não publicado.

## Evidência do servidor
- Projecto kamby, Conta #2: 3.367 eventos nas últimas 24 horas (2.157 gateway, 722 PgBouncer, 308 Storage, 100 Auth, 54 Postgres, 25 auditoria Auth, 1 Realtime).
- 254 GET /storage/v1undefined, todos HTTP 404, com origem local (localhost/127.0.0.1). Não se demonstrou que fossem causados pela versão R20.
- 150 POST, 152 OPTIONS para assinatura de imagens; 182 GET e 215 OPTIONS de produtos. Contagens, não bytes facturados.
- SDK instalado 2.119.0: createSignedUrl concatena o campo raw signedURL; ausente gera /storage/v1undefined. O teste reproduz o mecanismo, mas não comprova o payload histórico real.

## Alterações
- frontend/storage-efficiency.js: validação de URLs assinados (origem, bucket, objecto, token); compatibilidade com signedUrl; respostas inválidas passam a erro 502 local do SDK; lotes públicos limitados a 24, sem cache persistente de tokens.
- frontend/platform.js: validação de respostas de assinatura individual antes de o SDK construir o URL.
- frontend/index.html: agrupa assinaturas do catálogo através do endpoint oficial de assinatura em lote; normalização paralela da galeria preserva a ordem.
- tests/storage-efficiency.test.mjs: 9 novos testes; fixture ampliado para simular o endpoint em lote, sem remover testes antigos.

## Validação
- Base 424/424 frontend; correcção 433/433; 45 verificações SQL locais (inclui gerador hosted, DELETE alojado NOT_RUN); 8 verificações adicionais de segurança; 11 gates do build; build bem-sucedido, 48 recursos essenciais, 544 KiB em pré-cache.
- Teste simulado: 60 assinaturas concorrentes passam por 3 pedidos (24/24/12). Não é uma medição de redução de bytes nem prova em produção.
- Migrações SQL, chaves, design, termos e contratos de backend preservados. Sem publicação, alterações de base de dados ou contratação de plano.

## Limitações e próximos passos
- R21 não estava disponível no ambiente local; a correcção foi aplicada à R20 consolidada, não é uma R22 cumulativa. Integrar patch na versão mais recente sem substituir revisões posteriores.
- Ainda falta testar o endpoint de assinatura em lote com fotografias autorizadas no ambiente de teste e validar os percursos reais. Não foram medidos os bytes após a mudança.
- Auditar CORS, repetição de hidratação de conta, testes contra backend alojado e frequência de pedidos de disponibilidade. Não reduzir logs de segurança, nem desactivar RLS. Usar fixtures e base local para testes repetitivos; monitorizar consumo em condições comparáveis depois da instalação.
- Meta proposta: menos de 1 GB/ciclo no Free; preferir margem de segurança de 0,5 GB; não garantir antes de medir.
- Não activar Pro. A tolerância oficial anunciada para organizações existentes em 25/09/2026 não deve ser assumida para nova organização: https://supabase.com/changelog/50925-logs-usage-based-pricing . Verificar a regra da conta oficial e o consumo antes do cutover.
- API Storage em lote: https://supabase.com/docs/reference/javascript/file-buckets-createsignedurls .
