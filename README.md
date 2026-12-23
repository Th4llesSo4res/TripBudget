# TripBudget

Planejador de viagens de carro que reúne roteiro diário, rotas e orçamento. Compare quanto a viagem deve custar com o que você já pagou, do primeiro abastecimento até a volta para casa.

**React · TypeScript · Vite · Leaflet · Supabase · PostgreSQL**

[Guia de uso](docs/guia.md) · [Login Google](LOGIN-GOOGLE.md) · [Publicação](#publicar-na-vercel) · [Catálogo e fontes](docs/catalogo.md)

![Demonstração do orçamento e do consumo de combustível em uma viagem para Pirenópolis](docs/1.jpg)

*As imagens e o [vídeo de demonstração](docs/TripBudget.mp4) mostram uma versão anterior com dados fictícios.*

## Experimente uma viagem

Na tela de entrada, escolha **Explorar demonstração** para explorar uma viagem de Brasília a Pirenópolis com dois viajantes e orçamento de R$ 3.000. Os dados da demonstração são temporários.

| Etapa | O que você pode fazer |
| --- | --- |
| Mapa e rotas | Marcar origem, destino e paradas de ida e volta. Abrir o trajeto no Google Maps ou Waze. |
| [Combustível](docs/2.jpg) | Comparar etanol e gasolina com preços e consumo urbano e rodoviário informados. |
| Meu roteiro | Organizar hospedagem e passeios por dia com horários, fotos e distância entre paradas. |
| [Planejamento](docs/3.jpg) e [despesas](docs/4.jpg) | Definir limites por categoria e vincular pagamentos às previsões. |
| [Relatório](docs/5.jpg) | Comparar gastos e previsões, exportar CSV e imprimir em PDF. |

## Executar localmente

Use Node.js 24 e npm na pasta que contém `package.json`. O modo local funciona sem credenciais.

```sh
npm ci
npm run dev
```

Abra o endereço indicado pelo Vite. Para usar outro aparelho, configure o [Supabase](docs/guia.md#supabase-opcional-para-uma-instalação-nova) e entre com a mesma conta por e-mail e senha ou pelo [Google](LOGIN-GOOGLE.md). Recarregue antes de alternar aparelhos. Guarde os backups JSON em local privado.

## Tutorial interativo

No primeiro acesso com uma conta, siga as sete etapas para conhecer os menus. **Concluir** ou **Pular tutorial** salva a preferência nos metadados da conta do Supabase. Para repetir, abra **Minha conta → Rever tutorial** no computador ou **Mais → Configurações → Rever tutorial** no celular. A demonstração pública continua opcional.

## Instalação e uso offline

O TripBudget é uma aplicação web progressiva (PWA). Com a viagem já carregada no aparelho, você pode consultar o roteiro e lançar gastos sem sinal. Ao reconectar com o app aberto, as mudanças pendentes são enviadas ao Supabase. Se houver divergência de revisão, o app interrompe o envio para proteger a versão remota.

[Como instalar, testar em modo avião e tratar conflitos](docs/guia.md#usar-o-tripbudget-sem-sinal)

Para testar o modo offline localmente, execute `npm run build` e depois `npx vite preview` em localhost. O [script de compilação](scripts/offline.mjs) gera o service worker com os nomes dos arquivos da versão atual. O cache exclui autenticação, chamadas de API e imagens de mapas.

## Decisões de implementação

- **Dinheiro e distância.** [Os cálculos](src/services/math.ts) usam valores monetários em centavos. O percurso diário pode entrar na estimativa de combustível sem alterar o desenho da rota principal.
- **Gravação.** [O repositório de dados](src/repositories/storage.ts) mantém uma cópia local e envia a revisão esperada ao banco. A [função SQL](supabase/migrations/001_initial.sql) valida o proprietário e a revisão antes de atualizar as tabelas na mesma transação. A aplicação não mescla edições simultâneas.
- **Mapas.** Leaflet exibe o mapa do OpenStreetMap. Photon localiza endereços e OSRM calcula trajetos sem trânsito ao vivo. Confira os [limites e créditos](docs/guia.md#mapa-e-rotas) antes de ampliar o uso.
- **Hospedagem.** A [função de capa](api/airbnb.mjs) recebe apenas o número do anúncio. A foto pode ser adicionada manualmente se a consulta falhar.

## Testes e compilação

```sh
npm test
npm run build
```

A [suíte](tests/) cobre cálculos, roteiros, perfil, autenticação simulada e persistência. Os testes de banco usam PostgreSQL embarcado via PGlite com papéis simulados. Valide o login real e o acesso em outro dispositivo após o deploy.

## Publicar na Vercel

1. Importe o repositório com a raiz em `package.json`. Escolha Vite, Node.js 24, comando `npm run build` e saída `dist`. Inclua a pasta `api/` na raiz do repositório para a prévia da hospedagem.
2. Para armazenamento em nuvem, configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` na Vercel antes de compilar. O [modelo](.env.example) contém apenas os nomes. Tudo que começa com `VITE_` pode ficar visível no navegador. Mantenha o segredo OAuth exclusivamente na configuração do provedor no Supabase.
3. Após o deploy, cadastre o domínio HTTPS conforme o [guia de login](LOGIN-GOOGLE.md). Se já configurou o banco, reutilize o mesmo projeto e preserve as tabelas existentes.
4. Teste o login, recarregue a viagem e confira a prévia de uma hospedagem. Se alterar variáveis de ambiente, faça um novo deploy.

## Contribuições e licença

Inclua um teste para a alteração e descreva como reproduzir o resultado no pull request. Use exemplos fictícios. Código sob [licença MIT](LICENSE). Veja também os [créditos do catálogo e das bibliotecas](docs/catalogo.md).
