# Kamby — Estratégia de eficiência e operação Free Tier

**Orbion Technology · Research & Engineering**  
1 de Dezembro de 2026 · Base R20 + Efficiency Hotfix. Revisão incremental local, não publicada.

## 1. Evidência e diagnóstico

Amostra inicial do projecto de teste Kamby (Conta #2), 24 horas: 3.367 eventos; gateway 2.157; PgBouncer 722; Storage 308; Auth 100; Postgres 54; auth audit 25; Realtime 1. Foram identificados 254 GET `/storage/v1undefined`, todos 404 com origem local. A versão exacta que emitiu os pedidos ainda não foi determinada. O hotfix anterior valida e agrupa URLs assinadas, sem armazenar tokens permanentemente.

Nova amostra móvel de 24 horas: gateway 2.172 eventos; 2.076 com referer local (95,58%), dos quais 837 OPTIONS e 269 respostas >=400; 93 com referer Vercel, 44 OPTIONS e 1 erro; 3 sem referer. Total 881 OPTIONS (40,56%). O referer é um indicador, não uma identificação infalível de actividade. Os dados referem-se a contagem de eventos, **não a bytes de ingestão**. Não extrapolar o ciclo de 2,07 GB a partir da amostra. Conservar só contagens agregadas; não copiar IPs, JWTs nem dados pessoais.

A origem local da maioria dos pedidos indica que a melhor intervenção é isolamento da rede de desenvolvimento, seguida de redução de requisições no produto. A infraestrutura Free tem quotas por organização; medir após a nova versão e comparar actividade equivalente.

## 2. Implementado nesta revisão

- **Autenticação:** `createAccountRequests.refreshIfStale` partilha pedidos em curso e reutiliza uma verificação da mesma identidade, geração e estado ready durante 30 segundos, exclusivamente para eventos passivos. Identity change, USER_UPDATED, PASSWORD_RECOVERY e verificações explícitas continuam a consultar o servidor. RLS e RPCs continuam a autorizar cada operação. A versão de termos pode ser actualizada dentro da janela, como acontece com qualquer interface; não é uma alteração da autorização no servidor.
- **Contexto da conta:** se o contrato actual, validado no servidor, devolve zero IDs de lojas atribuídas, não consulta `kg_my_managed_stores`. O caminho legado continua a consultar, pois não dispõe da lista de IDs.
- **Disponibilidade:** deduplicação em curso e reaproveitamento positivo por até cinco segundos somente para apresentação. Limite de 64 entradas na memória; respostas de erro e fechamento não são reutilizadas. O checkout e o envio do pedido continuam a consultar `requireStoreOpen` directamente, com preço, stock e disponibilidade actualizados.
- **Isolamento:** build local separado `dist-local`, aceita apenas URL loopback e chave publicável/anon. Verificação da ausência da origem Supabase alojada em JS/HTML. Arranque local por defeito, CSP local e opção remota explicitamente sinalizada. Testes frontend bloqueiam fetch externo; isto não é um sandbox de rede a nível do sistema operativo. Teste de integração com escrita exige backend local, ou consentimento explícito para o ambiente de teste alojado. Não utilizar dados reais.
- **Protecção:** sem mudanças de esquema, migrações, RLS, regras de termos, design ou segredos. O build alojado preserva a configuração de teste antiga. Não integra R21+ indisponíveis.

## 3. Critérios de orçamento

O alvo é **0,5 GB/ciclo** em Logs Ingest; margem até 1 GB. Para um ciclo de 31 dias: 16,13 MB/dia (alvo), 32,26 MB/dia (limite), em unidades decimais. O alvo é orçamento, não promessa. Alertas internos: 50%, 75%, 90% do limite. Em 75%, investigar crescimento e projeção; em 90%, suspender testes alojados, analisar erros/abuso e conter só operações opcionais, sem remover segurança nem impor interrupção arbitrária aos compradores. Não criar tráfego artificial para evitar pausa de projecto. Não comprar plano, adicionar cartão ou mudar plano automaticamente. Verificar também Storage, egress, DB, MAU, Auth, Log Query, Vercel e limites de e-mail/OAuth. Caso o volume de clientes exceda a capacidade real do Free, reavaliar o orçamento, não prometer escala ilimitada.

## 4. Gate de produção

- Testes local sem requisições alojadas: frontend completo, PGlite, compilação, gates. Teste Docker/CLI completo e QA de dispositivos ainda necessários.
- Smoke test curto no ambiente de teste alojado com catálogo real autorizado: 0 URLs inválidas, assinatura em lote válida, zero ciclos repetitivos; obter contagem e proporção de chamadas via DevTools/Logs. Testar compra/contacto, login, recuperação, atualização de stock, produtos favoritos, isolamento de lojas e recusa de acessos.
- Comparar períodos de actividade equivalente (mesmo percurso e volume de tráfego); comparar bytes reais no Usage no início/fim; não executar queries frequentes de logs. Confirmar pelo menos sete dias de tendência durante uso controlado. Não atribuir poupança total à assinatura em lote; o teste de 60 imagens mostra 3 assinaturas de lote, não contabiliza todos os pedidos (download/preflight/etc.).
- Antes de migrar, reconciliar migrações locais com schema alojado; criar projecto oficial limpo apenas após autorização, copiar só dados legítimos necessários, reconfigurar OAuth/Auth/SMTP/Storage; executar gates e rever Usage/quotas da organização oficial. Não utilizar conta nova para contornar quotas. Não copiar contas fictícias, sessões, chaves secretas ou logs de teste. Rollback para versão/código testado, sem reactivar tráfego antigo de forma automática; manter plano de backup/restauro.
- A aprovação de lançamento também depende da revisão de privacidade, termos, enquadramento jurídico e aceite visual do piloto. Google Analytics e medição opcional permanecem como no código base: a decisão de desactivação exige aprovação explícita conforme docs/product/03-COPY-AND-LEGAL.md e revisão coerente dos documentos e indicadores. Não anunciar remoção que não ocorreu.

## 5. Próximas investigações

- Perfil: deduplicar Google sign-in settings negativo e fotografias de perfil após verificar comportamento do SDK e sem guardar autorização em cache persistente.
- Catálogo: medir preflight e consultas por percurso; não aplicar cache persistente a respostas privadas ou a preço/stock usados na confirmação; avaliar lote de leitura de carrinho, paginação e queries com evidência de tamanho/tempo.
- Backend: medir planos e índices em ambiente local; auditoria R18 encontrou FKs sem índice líder, mas não se demonstrou carga relevante; não executar DDL remoto sem evidência e autorização.
- Desactivar telemetria de desenvolvimento por isolamento; avaliar remoção de Analytics e métricas não essenciais no piloto, com aprovação de privacidade. Não confundir visitas/cliques com vendas.
- Documentação oficial: https://supabase.com/docs/guides/platform/manage-your-usage/logs-ingest (actualizada em 16/11/2026); https://supabase.com/changelog/50925-logs-usage-based-pricing (tolerância anunciada até início de 2027, verificar elegibilidade da nova conta); https://supabase.com/docs/guides/local-development/cli-workflows ; https://supabase.com/docs/guides/platform/manage-your-usage/logs-query . A tolerância não é garantia de gratuidade perpétua.

## 6. Provas locais

444 testes frontend aprovados (433 da base e 11 adicionais), 45 SQL/gerador alojado (DELETE real NOT_RUN), oito auditorias adicionais, 11 gates em cada build (alojado e local). Build local testado com chave fictícia apenas para provar isolamento; não incluído no ZIP. Teste de 20 gatilhos passivos mantém uma verificação inicial; teste de 20 chamadas de apresentação concorrentes mantém um pedido; a confirmação final independente faz novo pedido. Não medimos redução total da ingestão, não executámos o editor live, não testámos Auth real/Docker/Storage em lote alojado nesta revisão, nem capturas visuais; não se alterou o desenho. Não publicar sem validação.
