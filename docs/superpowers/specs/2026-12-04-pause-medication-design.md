# Pausar e retomar remédio

## Problema
Quem para um remédio por um tempo só tinha a opção de excluir, o que apaga
configurações e histórico. Excluir continua existindo para quem parou de vez.

## Decisões
- Nova tabela `medication_pauses` (`medication_id`, `user_id`, `paused_at`,
  `resumed_at` nulo enquanto pausado). Índice único parcial garante no máximo
  uma pausa em aberto por remédio. RLS habilitado sem policies, como as demais.
- O remédio e sua agenda não mudam ao pausar. A pausa só remove doses esperadas.
- Doses previstas dentro de uma pausa não contam como esperadas nem perdidas:
  resumo do tratamento, histórico/heatmap, faixa "Hoje" e `/stats`.
- Enquanto pausado: sem lembrete por e-mail, `nextDoseAt` nulo, `POST /take`
  responde 409, e o tratamento não é marcado como concluído.
- Retomar não mexe na data de fim: um tratamento com duração continua
  terminando na mesma data (dá para estender pelo Editar).

## API
- `POST /medications/:id/pause` → 200, 404, 409 se já pausado.
- `POST /medications/:id/resume` → 200, 409 se não está pausado.
- `GET /medications` devolve `pausedAt` (ISO da pausa em aberto ou null).

## Front
- Menu do card na lista: "Pausar" / "Retomar"; card mostra "Pausado desde dd/mm".
- Dashboard, agenda de hoje e Progresso tratam o pausado como fora da rotina;
  na faixa Hoje ele aparece apagado com o rótulo "Pausado".
- Diálogo de exclusão avisa que o histórico some e sugere pausar.
