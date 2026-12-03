# 06 — Checklist de revisão antes de entregar

Consolidação operacional de `AGENTS.md`, `00-PRINCIPLES.md` e `01-DESIGN-SYSTEM.md`, não uma nova especificação.

- [ ] Escopo e causa documentados; alterações mínimas e reversíveis.
- [ ] Login original preservado; nenhuma tela paralela criada.
- [ ] Logótipo, paleta, componentes, fluxos comerciais e contratos mantidos.
- [ ] Nenhum campo, texto decorativo, ícone ou funcionalidade inventado.
- [ ] Dados reais, chaves e migrações não alterados sem autorização.
- [ ] Erros de rede e armazenamento tratados sem falso sucesso.
- [ ] Testes antigos e novos passam; build regenerado.
- [ ] Capturas antes/depois comparadas e QA de navegação executada nos temas e larguras aplicáveis.
- [ ] Segurança e privacidade verificadas; logs sem credenciais.
- [ ] Limitações e casos NOT_RUN explícitos. Não confundir teste simulado com produção.
- [ ] Entrega de ZIP reproduzível com relatório e diff; publicação só após validação.

## Critérios UX da revisão R7 (sete leis)

- [ ] Acções primárias distinguíveis e controlos medidos com alvo mínimo de 44 × 44 CSS px; alternativas preservadas (Fitts, Von Restorff).
- [ ] Sem novas escolhas, duplicação de caminhos ou informação desnecessária; agrupar por intenção, não pelo número sete (Hick, Miller).
- [ ] Etapas e rascunhos representam o que está efectivamente concluído; erro não avança progresso (Zeigarnik, gradiente de meta).
- [ ] Teclado, foco, Voltar e cancelamento seguem padrões familiares; respostas obsoletas não alteram o contexto (Jakob).
- [ ] Sem progresso artificial, sem manipulação de urgência, sem acrescentar campos ou telemetria; confirmar as tarefas em navegador e dispositivo.
