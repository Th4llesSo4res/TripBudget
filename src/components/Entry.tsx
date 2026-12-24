import { useState, useEffect, type ReactNode } from "react";
import { Eye, EyeOff, ArrowRight } from "lucide-react";
import {
  authClient,
  configured,
  cachedSession,
  local,
} from "../repositories/storage";
import { intent } from "../repositories/google";
import "./entry.css";

const titles = {
  login: "Entrar",
  signup: "Criar conta",
  forgot: "Recuperar senha",
  reset: "Definir nova senha",
};
type Mode = keyof typeof titles;
const messages: Record<string, string> = {
  invalid_credentials: "E-mail ou senha incorretos.",
  email_not_confirmed: "Confirme seu e-mail antes de entrar.",
  email_address_not_authorized:
    "O envio para este endereço ainda não está liberado. Tente entrar com Google.",
  weak_password: "Escolha uma senha mais forte.",
  same_password: "Escolha uma senha diferente da anterior.",
  over_email_send_rate_limit:
    "Limite de e-mails atingido. Tente novamente mais tarde.",
  over_request_rate_limit: "Muitas tentativas. Aguarde um pouco.",
  signup_disabled: "O cadastro está temporariamente indisponível.",
};
async function initialScreen() {
  const params = new URLSearchParams(location.search);
  const code = params.get("code");
  const linking = !!intent();
  if (code || params.has("error") || location.hash.includes("error=")) {
    history.replaceState(null, "", location.pathname);
    if (code) {
      const db = await authClient();
      let recovery = false;
      const {
        data: { subscription },
      } = db.auth.onAuthStateChange((event) => {
        if (event === "PASSWORD_RECOVERY") recovery = true;
      });
      try {
        const { data, error } = await db.auth.exchangeCodeForSession(code);
        if (!error && data.session) return recovery ? "reset" : "app";
      } finally {
        subscription.unsubscribe();
      }
    }
    if (!linking) throw Error();
  }
  if (linking) return "app";
  const cached = cachedSession();
  if (!cached) return "login";
  if (!cached.anonymous) return "app";
  // Keep pre-login guest trips available for linking, including offline edits.
  const key = "tripbudget.v1." + cached.id;
  if (localStorage.getItem(key + ".pending") || local.read(key).trips.length)
    return "app";
  if (navigator.onLine) {
    const db = await authClient();
    const { data, error } = await db
      .from("budgets")
      .select("body")
      .eq("owner", cached.id)
      .maybeSingle();
    if (error || data?.body?.trips?.length) return "app";
  }
  return "login";
}

export function Entry({
  renderApp,
}: {
  renderApp: (exit?: () => void) => ReactNode;
}) {
  const [screen, setScreen] = useState<Mode | "app" | "demo" | "wait">(
    configured ? "wait" : "app",
  );
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState("");
  const [visible, toggle] = useState(false),
    [busy, wait] = useState(false);
  const [error, warn] = useState(""),
    [info, notify] = useState("");
  useEffect(() => {
    if (!configured) return;
    initialScreen()
      .then(setScreen)
      .catch(() => {
        setScreen("login");
        warn(
          "Não foi possível confirmar o acesso. Tente de novo no navegador em que iniciou o processo.",
        );
      });
    const resume = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };
    window.addEventListener("pageshow", resume);
    return () => window.removeEventListener("pageshow", resume);
  }, []);
  function change(mode: Mode | "demo", notice = "") {
    setScreen(mode);
    warn("");
    notify(notice);
    toggle(false);
    setPassword("");
  }
  if (screen === "wait")
    return (
      <div role="status" className="app entryPage">
        Abrindo Aonde…
      </div>
    );
  if (screen === "app") return renderApp();
  if (screen === "demo") return renderApp(() => change("login"));
  const mode = screen;
  const login = mode === "login",
    signup = mode === "signup",
    reset = mode === "reset";
  async function submit(google = false) {
    if (busy) return;
    warn("");
    notify("");
    if (!navigator.onLine) return warn("Conecte-se à internet para continuar.");
    wait(true);
    try {
      const { auth } = await authClient();
      const redirectTo = location.origin + "/";
      const credentials = { email: email.trim(), password };
      if (google) {
        const r = await auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo, queryParams: { prompt: "select_account" } },
        });
        if (r.error || !r.data.url) throw r.error;
        return;
      }
      if (mode === "forgot") {
        const r = await auth.resetPasswordForEmail(credentials.email, {
          redirectTo,
        });
        if (r.error) throw r.error;
        change(
          "login",
          "Se houver uma conta para esse e-mail, abra o link recebido neste mesmo navegador para redefinir a senha.",
        );
        return;
      }
      if (reset) {
        const r = await auth.updateUser({ password });
        if (r.error) throw r.error;
      } else {
        const r = signup
          ? await auth.signUp({
              ...credentials,
              options: { emailRedirectTo: redirectTo },
            })
          : await auth.signInWithPassword(credentials);
        if (r.error) throw r.error;
        if (!r.data.session) {
          change(
            "login",
            "Confira sua caixa de entrada e abra o link de confirmação neste mesmo navegador. Se já tem conta, entre abaixo.",
          );
          return;
        }
      }
      setPassword("");
      setScreen("app");
    } catch (e) {
      const code = (e as { code?: string })?.code;
      warn(
        (code && messages[code]) ||
          "Não foi possível concluir. Confira a conexão e tente novamente.",
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="app entryPage">
      <div className="welcome">
        <div className="intro">
          <div className="wordmark">
            <img src="/favicon.svg" alt="" width="34" height="34" />
            <strong>
              Aonde<span>.</span>
            </strong>
          </div>
          <h1>
            Planeje a viagem.
            <br />
            <span>Viaje no orçamento.</span>
          </h1>
          <p>
            Monte seu roteiro, calcule o combustível e acompanhe os gastos em um
            só lugar.
          </p>
        </div>
        <div className="access">
          <h2>{titles[mode]}</h2>
          {mode === "forgot" && (
            <p>Informe seu e-mail para receber um link de recuperação.</p>
          )}
          <fieldset disabled={busy}>
            {(login || signup) && (
              <>
                <button className="social" onClick={() => submit(true)}>
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    width="19"
                    height="19"
                  >
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.74 3.27-8.09Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76C14.73 18.24 13.48 18.63 12 18.63a6.6 6.6 0 0 1-6.16-4.55H2.15v2.84A11 11 0 0 0 12 23Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.08a6.61 6.61 0 0 1 0-4.16V7.08H2.15a11 11 0 0 0 0 9.84Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.37c1.62 0 3.07.56 4.21 1.64l3.15-3.15A10.57 10.57 0 0 0 12 1a11 11 0 0 0-9.85 6.08l3.69 2.84A6.6 6.6 0 0 1 12 5.37Z"
                    />
                  </svg>
                  Continuar com Google
                </button>
                <div className="divider">ou com e-mail</div>
              </>
            )}
            {info && <p role="status">{info}</p>}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              {!reset && (
                <label>
                  E-mail
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    placeholder="voce@exemplo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </label>
              )}
              {mode !== "forgot" && (
                <div className="password">
                  <label>
                    {reset ? "Nova senha" : "Senha"}
                    <input
                      required
                      type={visible ? "text" : "password"}
                      autoComplete={login ? "current-password" : "new-password"}
                      minLength={login ? 1 : 8}
                      placeholder={
                        login ? "Sua senha" : "Pelo menos 8 caracteres"
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
                    onClick={() => toggle(!visible)}
                  >
                    {visible ? <EyeOff /> : <Eye />}
                  </button>
                </div>
              )}
              {login && (
                <button
                  type="button"
                  className="forgot"
                  onClick={() => change("forgot")}
                >
                  Esqueci minha senha
                </button>
              )}
              {error && <p role="alert">{error}</p>}
              <button className="primary">
                {busy
                  ? "Aguarde…"
                  : mode === "forgot"
                    ? "Enviar link"
                    : reset
                      ? "Salvar senha"
                      : titles[mode]}
              </button>
            </form>
            {login ? (
              <>
                <div className="switchAuth">
                  Primeira vez aqui?{" "}
                  <button onClick={() => change("signup")}>Criar conta</button>
                </div>
                <button className="explore" onClick={() => change("demo")}>
                  Explorar demonstração <ArrowRight />
                </button>
              </>
            ) : reset ? (
              <button className="explore" onClick={() => setScreen("app")}>
                Continuar sem alterar
              </button>
            ) : (
              <button className="explore" onClick={() => change("login")}>
                Voltar para entrar
              </button>
            )}
          </fieldset>
        </div>
      </div>
    </div>
  );
}
