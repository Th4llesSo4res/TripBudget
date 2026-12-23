# Login com Google

## Configuração do projeto

1. Configure o [banco e a autenticação](docs/guia.md#supabase-opcional-para-uma-instalação-nova). Em **Authentication → Sign In / Providers**, habilite **Allow manual linking** se houver viagens de sessões anônimas antigas. Copie a **Callback URL** do provedor Google.
2. No Google Auth Platform, configure a identificação do app e crie um cliente OAuth para **Aplicativo da Web**. Use apenas as permissões básicas de identificação, e-mail e perfil.
3. Em **Origens JavaScript autorizadas**, cadastre a origem do app sem barra final. Use `http://localhost:5173` para desenvolvimento se essa for a porta indicada pelo Vite. Em produção, adicione a origem HTTPS do app.
4. Em **URIs de redirecionamento autorizados**, cole a URL de callback do Supabase, terminada em `/auth/v1/callback`.
5. No Supabase, habilite o provedor Google e salve o ID e o segredo do cliente. Não inclua o segredo no repositório, no navegador ou nas variáveis do Vite.
6. Em **Authentication → URL Configuration**, defina **Site URL** como o endereço do app publicado. Inclua em **Redirect URLs** o endereço HTTPS completo com barra final. Para desenvolvimento, adicione também `http://localhost:5173/` se usar essa porta.

## Primeiro acesso

Se tiver uma viagem de uma sessão anônima antiga, exporte um backup privado no navegador que já contém a viagem. Em **Minha conta**, use **Vincular Google** e confira se as viagens continuam visíveis. Se o e-mail já estiver associado a outra conta, as viagens não serão mescladas.

No domínio publicado ou em outro aparelho sem dados, escolha **Continuar com Google** com a mesma conta. Confira se o roteiro aparece antes de criar viagens ou restaurar backups. Recarregue ao alternar dispositivos.

[Configuração oficial do Google no Supabase](https://supabase.com/docs/guides/auth/social-login/auth-google)
