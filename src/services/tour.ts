export const steps = [
  {
    target: 0,
    title: "Boas-vindas ao TripBudget!",
    text: "Em sete passos, descubra como planejar uma viagem e acompanhar o que ainda pode gastar. O tutorial não altera suas viagens.",
  },
  {
    target: 1,
    title: "Comece pela viagem",
    text: "Em Nova viagem, escolha o destino, as datas, o número de viajantes e o orçamento. Para simular, experimente um fim de semana com R$ 1.000.",
  },
  {
    target: 7,
    title: "Trace sua rota",
    text: "Use a lupa para selecionar a origem e o destino. Inclua paradas, marque se vai voltar à origem e toque em Calcular rota. Confira a distância antes de salvar.",
  },
  {
    target: 2,
    title: "Estime o combustível",
    text: "Escolha seu veículo, confira o consumo em km/l e informe o preço do litro. Veja quanto separar para abastecer ao longo do percurso.",
  },
  {
    target: 10,
    title: "Monte o roteiro por dia",
    text: "Adicione a hospedagem e selecione um dia. Use + Lugar para incluir uma cachoeira, um restaurante ou outro passeio. Organize as paradas na ordem da visita.",
  },
  {
    target: 3,
    title: "Planeje e registre gastos",
    text: "Crie uma previsão de R$ 80 para alimentação. Depois do almoço, registre o valor pago em Nova despesa e vincule o gasto à previsão.",
  },
  {
    target: 5,
    title: "Confira o resultado",
    text: "Compare o previsto com o gasto por categoria. Se o almoço custou R$ 65, você gastou R$ 15 a menos que o planejado. Confira o saldo na tela inicial.",
  },
];
export function destination(step: number, mobile: boolean) {
  const id = steps[step].target;
  const more = mobile && ![0, 7].includes(id);
  const label = mobile
    ? (
        {
          0: "Início",
          1: "Minhas viagens",
          7: "Mapa",
          5: "Relatórios",
        } as Record<number, string>
      )[id]
    : undefined;
  const name =
    label ??
    (
      {
        0: "Visão geral",
        1: "Viagens",
        7: "Mapa e Rotas",
        2: "Combustível",
        10: "Meu roteiro",
        3: "Planejamento",
        5: "Relatório",
      } as Record<number, string>
    )[id];
  return { more, id, path: more ? "Mais → " + name : name };
}
