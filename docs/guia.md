# Guia do TripBudget

## Como usar

1. Selecione **Criar viagem**. Os dados da demonstração são temporários e ficam separados. Para explorar novamente use **Backup**.
2. Use ida e volta iguais, trechos separados ou total manual. O último já inclui a volta. Adicionais e margem são somados uma única vez.
3. Confira o carro e informe os consumos reais. O modo simples usa a média informada, inicialmente preenchida com o consumo de estrada quando disponível. No modo misto, informe a parte urbana do total com margem. O restante é rodoviário. A divisão de custos por trecho usa a média ponderada. O total manual não presume divisão entre ida e volta.
4. Em **Planejamento**, defina limites independentes e use **+** para prever um valor. A estimativa de combustível pode ser incluída como uma previsão fixa. Atualize-a se alterar o cálculo. Registre o pagamento na própria previsão ou vincule uma despesa. Cada previsão recebe um pagamento. Excluir a previsão preserva o lançamento real.
5. O alerta geral começa em 85%. Selecione um gasto para editar ou excluir. A média diária usa todos os dias da viagem, inclusive saída e retorno, e inclui pagamentos antecipados.
6. Em **Relatório**, oculte nomes e datas e selecione **Imprimir / PDF**. Escolha salvar como PDF no navegador. Confira também os cabeçalhos de impressão. O CSV e o JSON contêm dados completos, inclusive observações. Não compartilhe esses arquivos sem revisá-los.

## Roteiro por dia

Em **Meu roteiro**, registre a hospedagem com datas de entrada e saída. Se o anúncio público do Airbnb usar um endereço com `/rooms/` e um número, o app tenta carregar a capa. Se o site não disponibilizar a imagem, escolha uma foto própria ou deixe o campo vazio. Evite links de reserva, códigos de acesso e dados privados.

Use **+ Lugar** para cadastrar passeios e refeições. Ajuste a ordem com as setas. A visão geral mostra até três paradas e a hospedagem. Durante a viagem, a data segue o aparelho. Fora do período, a prévia usa o dia inicial.

Confira a localização de cada parada antes de calcular o percurso. Ao somar os quilômetros do dia ao combustível, verifique se já entraram na distância principal. Para um pagamento previsto, use a própria previsão e evite lançar a despesa duas vezes.

## Dados e recuperação

O navegador guarda as viagens deste endereço em localStorage sem criptografia adicional. Evite aba anônima, aparelhos compartilhados e edição simultânea. A sessão anônima é específica do navegador. Com Google vinculado, recarregue a página para ler alterações de outro dispositivo. Use **Backup → Exportar JSON** antes de trocar de navegador, limpar dados ou mudar o backend. Faça cópias regulares. Restaure pelo seletor de arquivos após conferir a contagem. A operação validada substitui o conjunto pessoal completo. Um backup exportado na demo contém apenas o exemplo.

## Supabase opcional para uma instalação nova

1. Crie um projeto vazio exclusivo para esta versão. Habilite autenticação anônima no painel de Authentication. Revise limites e proteção contra abuso antes de expor o serviço.
2. No editor SQL desse projeto execute uma vez `supabase/migrations/001_initial.sql` e depois `supabase/seed.sql`. Para gerar o seed novamente use `npm run seed`. O navegador lê o catálogo JSON empacotado.
3. Copie .env.example para .env.local e preencha VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY com a URL e a chave publicável do mesmo projeto. Nunca use service_role ou uma chave secreta. Reinicie o Vite ou faça novo build.
4. Crie uma viagem e aguarde o indicador de sessão anônima. Em outro perfil de navegador confirme que ela não aparece. Confira as tabelas e teste também perda de conexão e restauração antes do uso real. A sessão anônima depende dos dados desse navegador.
5. Se a conexão falhar ao abrir, o espaço local separado fica disponível. Exporte antes de reconectar e restaure manualmente quando necessário. Uma falha de envio durante a sessão deixa a cópia marcada como pendente. Após recarregar, confira o backup antes de confirmar a próxima gravação. Não há mesclagem automática.

## Mapa e Rotas

Na tela da viagem, escolha **Definir distância no mapa após salvar** ou abra **Mapa e Rotas** em uma viagem existente. Busque pelo nome e UF ou marque o local no mapa. Confira os resultados, adicione paradas antes ou depois do destino e escolha se quer voltar à origem. Até cinco pontos contando a volta. O traçado é uma estimativa para carro sem trânsito ao vivo. Os links externos são opcionais e os navegadores podem recalcular o percurso.

**Salvar rota na viagem** substitui os trechos manuais e preserva quilômetros extras, margem, lançamentos e previsões. Revise a divisão urbana e as previsões de combustível antigas. A miniatura abre a rota salva. Para desfazer, edite a viagem e escolha remover o mapa mantendo as distâncias. A posição ao vivo requer permissão e HTTPS ou localhost. O app não grava o histórico do GPS. O mapa base carrega imagens da região visível. As buscas enviam texto ao Photon, o roteamento envia coordenadas ao OSRM. Os locais e a linha da rota integram o backup e, se configurado, o documento privado do Supabase. Evite dados pessoais nas pesquisas.

Versão para uso ocasional. Leaflet (BSD-2-Clause, licença em public), [mapas e dados © contribuidores OpenStreetMap](https://www.openstreetmap.org/copyright) sob ODbL, [política das imagens](https://operations.osmfoundation.org/policies/tiles/), [Photon](https://github.com/komoot/photon) e [OSRM por FOSSGIS](https://routing.openstreetmap.de/about.html). A demonstração usa uma resposta simplificada da rota Brasília–Pirenópolis. Não há downloads offline ou busca a cada tecla. As chamadas de consulta usam fila por aba com intervalo mínimo de 1,1 s e cache em memória. Serviços compartilhados não garantem disponibilidade. Antes de ampliar o tráfego, configure infraestrutura dedicada com limites globais para consultas, busca e mapas. As variáveis opcionais VITE_PHOTON_URL e VITE_ROUTER_URL aceitam endpoints equivalentes terminados em /api/ e /route/v1/driving/. Nunca use segredos em variáveis VITE_.
