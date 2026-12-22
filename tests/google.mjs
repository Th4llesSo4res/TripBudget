import test from "node:test";
import assert from "node:assert/strict";
import {
  startGoogle,
  finishGoogle,
  intent,
} from "../src/repositories/google.ts";
const store = new Map();
Object.defineProperty(globalThis, "sessionStorage", {
  value: {
    setItem: (k, v) => store.set(k, v),
    getItem: (k) => store.get(k) ?? null,
    removeItem: (k) => store.delete(k),
  },
  configurable: true,
});
globalThis.location = new URL("http://localhost:5173/");
const guest = { id: "owner", is_anonymous: true };
const linked = {
  ...guest,
  is_anonymous: false,
  identities: [{ provider: "google" }],
};
const getSession = async () => ({ data: { session: { user: guest } } });
const success = async ({ provider, options }) => {
  assert.equal(provider, "google");
  assert.equal(options.redirectTo, "http://localhost:5173/");
  return { data: { url: "https://example.com" } };
};
test("vincula a viagem sem trocar de usuário", async () => {
  await startGoogle({ getSession, linkIdentity: success }, "owner", true);
  assert.equal(intent(), "owner");
  assert.match(finishGoogle(linked), /vinculado à conta/);
  assert.equal(intent(), null);
});
test("entra em outro dispositivo sem vincular o visitante vazio", async () => {
  await startGoogle({ getSession, signInWithOAuth: success }, "owner", false);
  assert.match(finishGoogle({ ...linked, id: "other" }), /entrou/);
});
test("não anuncia sucesso após cancelamento", async () => {
  await startGoogle({ getSession, linkIdentity: success }, "owner", true);
  assert.match(finishGoogle(guest), /não conectado/);
});
test("recusa troca de sessão antes de iniciar", async () => {
  await assert.rejects(
    startGoogle({ getSession }, "other", true),
    /Recarregue/,
  );
});
test("avisa sobre retorno com usuário divergente", async () => {
  await startGoogle({ getSession, linkIdentity: success }, "owner", true);
  assert.match(finishGoogle({ ...linked, id: "other" }), /conta mudou/);
});
test("limpa tentativa após erro do provedor", async () => {
  await assert.rejects(
    startGoogle(
      { getSession, linkIdentity: async () => ({ error: true }) },
      "owner",
      true,
    ),
    /vinculação manual/,
  );
  assert.equal(intent(), null);
});
