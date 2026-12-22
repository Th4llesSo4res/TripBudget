export const br = (n: number) =>
  (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const fmt = (n: number) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
export const today = () => new Date().toLocaleDateString("sv-SE");
export const dt = (s: string) => s.split("-").reverse().join("/");
export function download(name: string, s: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([s], {
      type: name.endsWith("json")
        ? "application/json"
        : "text/csv;charset=utf-8",
    }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
import type { Trip } from "../types/model.ts";
export const csv = (t: Trip) =>
  "\ufeffData;Descrição;Categoria;Valor (R$);Pagamento;Observação\r\n" +
  t.expenses
    .map((e) =>
      [
        dt(e.date),
        e.title,
        e.cat,
        (e.value / 100).toFixed(2).replace(".", ","),
        e.method,
        e.note,
      ]
        .map(
          (v) =>
            '"' +
            (/^\s*[=+@-]/.test(v) ? "'" : "") +
            v.replaceAll('"', '""') +
            '"',
        )
        .join(";"),
    )
    .join("\r\n");
