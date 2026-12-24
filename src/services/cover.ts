// Match the city, ignoring accents and state suffixes. Never send destinations to image providers.
const beaches = new Set([
  "ubatuba",
  "ilhabela",
  "santos",
  "guaruja",
  "rio de janeiro",
  "paraty",
  "florianopolis",
  "arraial do cabo",
  "cabo frio",
  "porto seguro",
  "natal",
  "salvador",
  "recife",
  "fortaleza",
  "maceio",
  "joao pessoa",
  "porto de galinhas",
  "balneario camboriu",
  "itapema",
  "bombinhas",
  "maragogi",
  "praia grande",
]);
export function coverFor(destination: string) {
  const city = destination
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[,/]|\s*[-–]\s*(?=[a-z]{2}$)/)[0]
    .trim();
  if (city === "goiania") return "goiania";
  if (city === "pirenopolis") return "pirenopolis";
  return beaches.has(city) ? "litoral" : "serra";
}
