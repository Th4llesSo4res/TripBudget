import test from "node:test";
import assert from "node:assert/strict";
import { decideSync, cachedOwner } from "../src/services/sync.ts";
import { readFileSync } from "node:fs";
import vm from "node:vm";
test("envia edição offline somente na revisão esperada", () => {
  assert.equal(decideSync("0", 0, "novo", "antigo"), "send");
  assert.equal(decideSync("7", 8, "local", "remoto"), "conflict");
  assert.equal(decideSync(null, 3, "local", "remoto"), "conflict");
});
test("confirma resposta perdida sem repetir a escrita", () => {
  assert.equal(decideSync("8", 9, "mesmo", "mesmo"), "confirmed");
});
test("cache exige uma sessão identificável", () => {
  const id = "12345678-abcd-4000-8000-123456789019";
  assert.equal(cachedOwner(null), null);
  assert.equal(cachedOwner("{"), null);
  assert.equal(cachedOwner('{"user":{"id":"x"}}'), null);
  assert.deepEqual(
    cachedOwner(JSON.stringify({ user: { id, is_anonymous: true } })),
    { id, anonymous: true },
  );
});
test("worker ignora APIs, OAuth, terceiros e requisições autenticadas", async () => {
  const events = {},
    origin = "https://example.org";
  const self = {
    location: { origin },
    addEventListener: (n, f) => (events[n] = f),
  };
  vm.runInNewContext(readFileSync("scripts/worker.js", "utf8"), {
    self,
    URL,
    version: "test",
    files: ["/", "/assets/test.js"],
    caches: { open: async () => ({ match: async (path) => "cache " + path }) },
    fetch: async () => {
      throw Error();
    },
    AbortSignal,
  });
  const intercept = (path, options) => {
    let response;
    events.fetch({
      request: new Request(new URL(path, origin), options),
      respondWith: (p) => (response = p),
    });
    return response;
  };
  assert.equal(await intercept("/"), "cache /");
  assert.equal(await intercept("/assets/test.js"), "cache /assets/test.js");
  for (const url of [
    "/?code=test",
    "/api/airbnb?id=7",
    "https://example.net/",
    "/rest/v1/budgets",
  ])
    assert.equal(intercept(url), undefined);
  assert.equal(intercept("/", { method: "POST" }), undefined);
  assert.equal(
    intercept("/", { headers: { Authorization: "test" } }),
    undefined,
  );
});
