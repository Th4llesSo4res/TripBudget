import { useEffect, useState } from "react";
type Prompt = Event & { prompt: () => Promise<void> };
let install: Prompt | undefined;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  install = e as Prompt;
  window.dispatchEvent(new Event("install-ready"));
});
window.addEventListener("appinstalled", () => {
  install = undefined;
  window.dispatchEvent(new Event("install-ready"));
});
const supported = import.meta.env.PROD && "serviceWorker" in navigator;
const prepared = supported
  ? navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then(() => navigator.serviceWorker.ready)
      .then(() => true)
      .catch(() => false)
  : Promise.resolve(false);
export function Offline() {
  const [ready, setReady] = useState<boolean>();
  const [available, setAvailable] = useState(!!install);
  useEffect(() => {
    prepared.then(setReady);
    const changed = () => setAvailable(!!install);
    window.addEventListener("install-ready", changed);
    return () => window.removeEventListener("install-ready", changed);
  }, []);
  const standalone =
    matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone;
  return (
    <section>
      <h2>Uso sem internet</h2>
      <p role="status" className={ready ? "green" : ""}>
        {ready === undefined
          ? "Preparando o aplicativo…"
          : ready
            ? "Aplicativo disponível offline"
            : "Use um navegador compatível no site publicado para ativar o modo offline."}
      </p>
      {ready && (
        <small>
          Abra sua viagem neste aparelho com internet antes de sair. Você pode
          consultar o roteiro e registrar gastos sem sinal. Mapas, login e novas
          rotas precisam de conexão.
        </small>
      )}
      {!standalone &&
        (available ? (
          <button
            className="green"
            onClick={async () => {
              const p = install;
              install = undefined;
              setAvailable(false);
              await p?.prompt();
            }}
          >
            Instalar TripBudget
          </button>
        ) : (
          <p>
            Para instalar, procure “Adicionar à Tela de Início” no menu
            Compartilhar ou “Instalar aplicativo” no menu do navegador.
          </p>
        ))}
    </section>
  );
}
