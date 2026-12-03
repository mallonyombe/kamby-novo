# Kamby Recovery & Stabilisation — R20

## Decisão de lançamento

**NÃO É RELEASE CANDIDATE.** A R20 é uma revisão local cumulativa, com quatro frentes parcialmente intervencionadas. Base exacta: `Kamby-Recovery-Stabilisation-R19.zip` (SHA-256 `57747f4a9f16e0d2acbbe1208c0e1f3ef20e9d5fcbcb382c049562e7a4809ba0`). Sem publicação, credenciais reais, dados reais, alterações remotas, dependências novas ou migrações.

## 1. Transaction Integrity

O editor avançado já usa `kg_save_catalogue_product` com identificador idempotente, documento e versão esperada. A migração `20261112054238_merchant_catalogue_editor.sql` valida a autorização **antes** de consultar o registo de pedidos; por isso uma rejeição de autorização num retry não prova que a primeira tentativa falhou. A R19 classificava códigos SQL conhecidos como rejeição definitiva mesmo numa tentativa posterior à perda de resposta, removendo `uncertain`. Isto permitia um novo pedido e, para novos produtos, a restauração indevida do rascunho. A R20 conserva a identidade, o documento e a versão do pedido incerto em memória, incluindo perante rejeição posterior. Rejeições definitivas na primeira tentativa mantêm o fluxo de correcção existente. A resposta também precisa de estado compatível, timestamp não vazio e, quando presente, ID correspondente ao produto. Uma resposta inconsistente mantém a confirmação pendente; não anuncia sucesso nem fecha o editor. O ID ausente continua aceite por compatibilidade com o formato reduzido exercitado pelos testes anteriores; o contrato SQL completo devolve o ID. Não valida ainda o formato temporal completo. Não existe journal durável da submissão; não foi alterada a sequência histórica de limpeza do rascunho antes da RPC. Fechar forçadamente/recarregar pode perder o pedido incerto. Este é um bloqueio para lançamento, não uma capacidade concluída. A permissão revogada pode impedir qualquer retry; deve existir um fluxo posterior de reconciliação autorizada, sem novo envio cego.

## 2. Persistence & Recovery

`frontend/seller-draft.js`: antes da R20, um handle aberto sem registo tinha revisão `null`. Após limpeza do dispositivo, a ausência de registo ainda correspondia a `null`, permitindo ressuscitar dados antigos. Introduzido marcador de geração não pessoal, escrito na mesma transacção IndexedDB que limpa a tabela. Cada leitura/mutação do rascunho obtém a geração dentro da transacção; a alteração da geração impede que um handle anterior escreva ou descarte dados. O isolamento por conta/loja e as revisões anteriores permanecem. Uma nova sessão de edição após limpeza pode guardar normalmente. O marcador não contém dados pessoais. A limpeza é transaccional, mas não garante eliminação física de backups do navegador. As gravações locais continuam sujeitas a quotas, expulsão de dados e falha de disco. O teste de handle usa simulador transaccional; o teste do método de limpeza usa mock do adaptador. IndexedDB real no documento isolado Chromium devolveu `SecurityError`, portanto não está validado no navegador real. Não introduzimos persistência durável do pedido comercial nem recuperação de edição de produto publicado.

## 3. Security Hardening

Adicionado ao `vercel.json` apenas o cabeçalho CSP `base-uri 'none'; object-src 'none'` global. Não altera `script-src`, estilos, ligações ou políticas de autenticação. É reforço parcial, não CSP completa. Chromium com HTML isolado e política equivalente em meta: sem política o `<base>` sintético altera `document.baseURI`; com política o navegador rejeita-o e emite `base-uri`, rejeita o objecto sintético (`object-src`) e mantém o botão interactivo. Nenhum pedido externo permitido. Isto prova a semântica da política no navegador, não a entrega do cabeçalho por Vercel nem compatibilidade integral da aplicação. A futura política `script-src` exige levantamento dos scripts inline, hashes, origens e ensaio report-only. Mantidos nosniff, Referrer-Policy, no-store e DENY administrativos. Não afirmamos que havia exploração de XSS. A auditoria SQL R18 foi repetida localmente: 21 tabelas públicas com RLS, 62 funções SECURITY DEFINER com search_path vazio, 3 funções públicas privilegiadas anónimas previstas; 8 verificações incluindo controlos negativos com rollback. Duas migrações históricas continuam excluídas da reconstrução sintética (ver logs).

## 4. Release Quality Gates

Novo comando independente `node scripts/check-release-r20.mjs [dist]`. Onze verificações: ausência de fixtures QA; inventário público válido e único; pré-cache subconjunto único com shell; exclusão admin/worker; ícones do manifesto; versão criptográfica do worker coerente com inventário; corpo do worker igual à fonte; entrada de login original; CSP e nosniff; cabeçalhos privados das duas rotas administrativas. O verificador rejeitou uma cópia com `index.html` modificado e outra com `merchant-qa.html` adicionado (ambos exit 1, logs). O hash é uma verificação de coerência de build, não assinatura de autenticidade. O comando não é CI obrigatório nem inspecciona produção. 47 recursos essenciais, 552 483 bytes, iguais à R19. O novo chunk compilado substitui o chunk antigo com hash diferente (não é remoção de código-fonte).

## 5. Evidências e reprodução

- Base: `npm run test:frontend` 415/415.
- `node --test tests/recovery-r20-release.test.mjs`: R19 2/9, 7 falhas; R20 9/9. A verificação CSP estrutural é ausência de nova protecção, não vulnerabilidade explorada.
- R20: `npm run test:frontend` 424/424, sem falhas nem ignorados.
- `npm test`: 45 PASS; hosted API DELETE explicitamente NOT_RUN.
- `node scripts/audit-local-db-r18.mjs`: 8 PASS.
- `npm run build`: sucesso.
- `node scripts/check-release-r20.mjs`: 11/11; dois controlos negativos detectados.
- `python tests/recovery-r20-browser.py`: 5/5 verificações reais CSP em documento isolado; IndexedDB SecurityError.
- `python tests/recovery-r19-browser.py --stage after --output docs/recovery-v20-evidence/component-browser`: 60/60 verificações da folha de compra em 320/390/1040 px, claro/escuro, movimento reduzido. Encoder real também executado; mediana 203,1 ms no cenário sintético, sem alteração no encoder. As 12 capturas comparadas com a R19 são pixel a pixel idênticas. Sem navegação integral.
- Código-fonte modificado: `frontend/product-composer.js`, `frontend/seller-draft.js`, `vercel.json`. Novos testes e script de gate. Login, marcação HTML, 18 CSS, 80 ficheiros Supabase, 75 ficheiros anteriores de testes/fixtures e lockfile preservados. Patch e hashes anexos.

## 6. Gates de prontidão ainda abertos

| Gate | Estado |
|---|---|
| Testes locais frontend/SQL e build | PASS |
| Verificador estático do build | PASS |
| Componente comprador isolado | PASS |
| Política CSP restrita em documento isolado | PASS |
| Jornada completa comprador/lojista/gestor | NOT_RUN: bloqueio de navegação previamente documentado; não repetida |
| IndexedDB real, quotas e multi-aba | NOT_RUN: SecurityError no contexto isolado |
| Journal durável e reconciliação de publicação incerta | PENDENTE |
| OAuth, PWA instalada/offline integral, dispositivos físicos | NOT_RUN |
| CSP integral e validação de headers alojados | PENDENTE |
| Concorrência PostgreSQL entre sessões independentes | PENDENTE |
| Piloto autorizado, recuperação/rollback de produção | PENDENTE |

## 7. Referências e governação

Documentos internos lidos: AGENTS.md; `docs/product/00-PRINCIPLES.md` a `06-CHECKLIST-ANTI-IA.md`, na ordem definida; CORRECTION-BRIEF, MERCHANT-WORKSPACE, PRODUCT-CREATION, REVIEW-END-TO-END. Princípios P13, P14, P24, P36 orientam recuperação, confirmação e idempotência. Referências públicas consultadas:

- OWASP HTML5 Security: https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html
- OWASP CSP: https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html
- MDN CSP: https://developer.mozilla.org/en-US/docs/Web/Security/Practical_implementation_guides/CSP
- MDN IndexedDB: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API/Using_IndexedDB
- MDN transaction complete: https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/complete_event
- Playwright isolation: https://playwright.dev/docs/browser-contexts

Reparei, não mexi: a limpeza anterior à RPC, a falta de journal durável, os limites da validação de receipt reduzido, a CSP inline e as limitações dos ensaios reais. Não reescrever o editor inteiro nem modificar migrações históricas para resolver estes pontos. Próxima revisão deve atacar estes bloqueios antes de introduzir novas funcionalidades. Não se declara RC.
