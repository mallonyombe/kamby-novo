# Kamby R23 — Consolidação e integridade (base disponível)

Orbion Technology · 1 de Dezembro de 2026

**Estado: avanço local validado; integração final R21+ bloqueada por ausência da base. Não é Release Candidate.**

## Proveniência e escopo
- Base: `Kamby-R20-CONSOLIDADO-AUDITADO.zip` + `Kamby-Eficiencia.patch` + `Kamby-Free-Tier.patch`.
- Em pasta separada, `git apply --check` e `git apply` dos dois patches passaram na ordem acima. O segundo patch tem um aviso de whitespace não funcional. Os 87 ficheiros de frontend, 80 de Supabase, 9 de scripts e 80 de testes do resultado coincidiram byte a byte com os respectivos ficheiros no ZIP Free Tier anterior à intervenção R23.
- Procurou-se R21/R22 na Library e no runtime; não se obteve código posterior para a integração. Não substituir uma cópia mais recente por esta. Não afirmar que todas as revisões posteriores estão incluídas.
- Não foram contactados GitHub, Vercel ou Supabase remoto nesta revisão; nenhuma migração, publicação, compra ou alteração de conta.

## Intervenção R23
- Acrescentado `scripts/check-environments-r23.mjs`: dez verificações offline dos builds alojado/local. Confirma origem e chave local de fixture, correspondência do marcador, ausência da origem/chave alojada em JS/HTML local, ausência da fixture no build alojado, versões diferentes de cache, shell HTML idêntica e configuração Vercel de output `dist`.
- `.github/workflows/ci.yml` passa a executar a auditoria SQL adicional, gates do build alojado, build local de fixture, gates do build local e novo gate de ambientes. CI foi reproduzido localmente nos comandos relevantes; workflow remoto não foi publicado/executado.
- 87 ficheiros de frontend, 80 ficheiros de Supabase e 99 de dist idênticos ao ZIP Free Tier. Sem mudanças no design ou nas políticas de segurança. O build alojado foi reproduzido byte a byte.

## Validação executada
| Verificação | Resultado |
|---|---|
| npm run test:frontend | 444/444, zero falhas |
| npm test | 45 linhas PASS; DELETE real no provider NOT_RUN |
| node scripts/audit-local-db-r18.mjs | 8/8 verificações PASS |
| npm run build | sucesso, 48 recursos, 545 KiB precache |
| node scripts/check-release-r20.mjs | 11/11 |
| npm run build:local (fixture, sem backend) | sucesso |
| node scripts/check-release-r20.mjs dist-local | 11/11 |
| node scripts/check-environments-r23.mjs | 10/10 |
| Controlo negativo local com origem alojada | rejeitado correctamente |
| Controlo negativo alojado com chave fixture | rejeitado correctamente |
| python3 reference/orbion-kamby-v7/tests/validate.py | duas verificações PASS |
| python3 iniciar-kamby.py --verificar | 186/186 ficheiros |

Node 22.16.0; dependências existentes recuperadas da cópia local. Não se executou nova instalação npm ci (nem Docker). Não foi testada a autenticação real ou o Storage remoto, nem fluxos visuais E2E. Fixture local não contém dados reais e não deve ser publicada. O ZIP não inclui dist-local nem node_modules. Evidência agregada nos JSON adjacentes; não inclui chaves nem logs de utilizadores.

## Gate para fechar R23
1. Obter ZIP/branch exacta da R21 ou revisão posterior; comparar migrações e contratos, aplicar patches por fluxo, resolver conflitos sem retroceder identidade, carrinho ou segurança.
2. Executar novamente todos os gates e testar smoke local com Docker/Supabase real. Confirmar aceitação visual em dispositivo real; a R23 não mudou interface.
3. Medir os pedidos por fluxo com fixtures; smoke alojado curto só com autorização. Medir os bytes de ingestão, não apenas contagem de eventos; não pressupor redução de 76%.
4. Só depois avançar para R24, optimização por perfil de tráfego. Manter feature freeze. Nenhuma mudança de plano pago.

## Reproduzir os gates (Linux)
```sh
npm ci
npm ci --prefix supabase/tests
npm run test:frontend
npm test
npm run build
node scripts/check-release-r20.mjs
node scripts/audit-local-db-r18.mjs
KAMBY_SUPABASE_URL=http://127.0.0.1:54321 KAMBY_SUPABASE_PUBLISHABLE_KEY=sb_publishable_fixture npm run build:local
node scripts/check-release-r20.mjs dist-local
node scripts/check-environments-r23.mjs
python3 reference/orbion-kamby-v7/tests/validate.py
```
O gate R23 usa intencionalmente uma chave fictícia conhecida e não se destina a validar credenciais reais de backend. Para iniciar o desenvolvimento com backend local, seguir `00-ABRIR-PRIMEIRO.md` com a chave pública local real. `dist` ainda contém configuração da conta de teste alojada, não de produção.
