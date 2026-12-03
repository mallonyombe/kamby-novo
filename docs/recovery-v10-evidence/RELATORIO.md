# Kamby Recovery & Stabilisation — R10

Base: ZIP R9 exacto, SHA-256 `996bea5f6d346fb3fc6d49924d87deadf7b8fbdb32ef76ac528395ddcf40333f`. Cópia isolada. Escopo: quatro frentes autorizadas, intervenções delimitadas. Foram consultados AGENTS.md, docs/product/00 a 06 e os documentos técnicos CORRECTION-BRIEF, MERCHANT-WORKSPACE, PRODUCT-CREATION e REVIEW-END-TO-END. Critérios P13, P14, P16, P24 e P32; Jakob, Zeigarnik, consistência e redução de fricção. Sem publicação, novas dependências ou alterações ao Supabase remoto.

## 1. PWA e resiliência de armazenamento

`frontend/sw.js`: erros ao abrir, ler ou escrever no Cache Storage podiam impedir o retorno de uma resposta HTTP válida. Em particular, uma falha de quota durante cache.put podia converter um carregamento bem-sucedido num erro. As operações opcionais da cache de runtime passam a degradar para a rede, preservando a resposta original. Sem rede nem cache, a navegação continua a devolver Response.error. A instalação mantém pré-cache estrita: uma escrita falhada não autoriza um shell incompleto. Não foram modificados os limites de origem, âmbito, paths privados, Authorization ou no-store, nem o mecanismo de activação. Seis regressões reproduzidas (três tipos de falha, shell e asset). Dois controlos adicionais verificam erro offline e rejeição da instalação incompleta. Não equivale a validação de instalação/actualização em browser, nem a medição de memória. A pré-cache ainda retém respostas de downloads simultâneos; estudar orçamento/concurrency e limpeza de recursos num próximo ciclo.

## 2. Autenticação: separar criação da sessão e carregamento da conta

`frontend/account-auth.js`: a confirmação do login por palavra-passe e a hidratação do perfil partilhavam o mesmo bloco de tratamento de erros. Se o login era confirmado e uma operação de leitura posterior rejeitava a promessa, o controlador indicava falha de login. O tratamento posterior distingue esses resultados e mantém a libertação dos controlos. Mensagem contextual indica que a sessão iniciou mas a conta não foi carregada; não apresenta sucesso de perfil nem incentiva nova autenticação indevidamente. Dois testes de controlador com SDK e DOM simulados (erro posterior e credenciais inválidas). A leitura actual dos perfis tem ainda tratamento de erro interno; a nova protecção cobre a rejeição do contrato de hidratação. Não alterada marcação, formulário, OAuth, senha ou recuperação. O controlador é partilhado pelos dois editores; o desacoplamento integral da inicialização comercial não está concluído. Não testado com sessão real.

## 3. Design System: estado de disponibilidade da loja

`frontend/design-tokens.css`, `frontend/buyer-polish.css`, `frontend/index.html`: o estado de loja aberta repetia cores fixas em mais de uma camada. Uma regra de tema de maior especificidade podia sobrepor a cor da folha de polimento. O novo token semântico `--ui-store-open` centraliza os valores previamente aprovados (#267353 claro; #74D99E escuro manual e automático). Cor, borda e fundo passam a usar a mesma referência; não se alteram valores, espaçamentos, dimensões nem rótulos. Um teste estrutural verifica a centralização. Auditoria visual em browser ainda necessária; não inferir equivalência de todos os estilos computados apenas da análise estática. A consolidação do resto dos tokens permanece pendente.

## 4. UX: protecção de formulários administrativos

`frontend/modal-dismiss.js`: uma confirmação assíncrona podia descartar uma edição posterior, fechar um diálogo reaberto ou actuar sobre um diálogo já removido. Alterações notificadas apenas via change também não eram protegidas. A decisão fica associada a uma revisão do formulário; fecho invalida a decisão e a resolução só actua sobre uma revisão actual, ligada ao DOM, aberta e não ocupada. O finally de uma decisão antiga não desbloqueia outra. Quatro testes novos reproduzem os casos. Os testes anteriores de Escape, recusa, confirmação e bloqueio durante submissão mantêm-se. A recuperação durável de rascunhos não faz parte desta alteração. Necessário validar eventos reais de diálogo (incluindo browser sem beforetoggle) e gestão de foco. Aplicação de Jakob e Zeigarnik: decisão respeita a intenção actual e preserva trabalho incompleto; não adiciona diálogos nem escolhas.

## 5. Evidências

| Verificação | Resultado |
|---|---|
| Baseline R9 | 268/268 frontend |
| 15 testes dirigidos na R9 | 3 aprovados, 12 falhados |
| Mesmos 15 testes na R10 | 15/15 |
| Suite frontend final | 283/283; 0 falhas, cancelamentos ou skips |
| SQL local | 45 linhas PASS; DELETE API alojada explicitamente NOT_RUN |
| Build | 47 recursos essenciais; 527 KiB pré-cache |
| Integridade | 16/18 CSS intactos; 80/80 Supabase; 61/61 testes e fixtures anteriores; lockfile; marcação do login e corpo HTML intactos; nenhum ficheiro de origem removido |

Os casos novos são testes comportamentais Node com mocks e uma verificação estrutural CSS, não E2E em browser. Os 12 casos que falhavam não significam 12 causas independentes. Ver logs, patch, inventário e hashes em docs/recovery-v10-evidence/.

## 6. Reprodução e limites

Executar npm ci, npm run test:frontend, npm test e npm run build. Testes dirigidos: node --test tests/recovery-r10-four-fronts.test.mjs. Chromium NOT_RUN nesta revisão (bloqueio ERR_BLOCKED_BY_ADMINISTRATOR documentado em revisões anteriores); sem capturas, avaliação de acessibilidade real, OAuth ou medição de memória/latência. Não foram consultados ou modificados dados de produção. A suite SQL local não substitui auditoria do ambiente alojado. Não é Release Candidate.

Reparei, não mexi: inicialização da conta depende de editor/folhas comerciais; pré-cache pode concentrar downloads; persistência durável dos rascunhos e revisão transversal dos sete princípios de UX continuam abertas. Próximo bloco: desacoplamento progressivo real da conta com testes de ambos os editores; gestão de memória e ciclo PWA; persistência de rascunhos com isolamento por loja/identidade; revisão por superfície dos tokens e UX. Cada passo precisa de regressões reproduzíveis e validação visual antes da publicação.
