import test from "node:test";
import assert from "node:assert/strict";
import { googleProfile } from "../src/services/profile.ts";
const picture = "https://lh3.googleusercontent.com/a/sample";
test("identidade Google vinculada tem prioridade", () => {
  assert.deepEqual(
    googleProfile({
      identities: [
        {
          provider: "google",
          identity_data: { name: " Ana Maria Silva ", picture },
        },
      ],
      user_metadata: { name: "Outro" },
    }),
    { name: "Ana Maria Silva", first: "Ana", initials: "AS", photo: picture },
  );
});
test("login direto com metadados", () =>
  assert.equal(
    googleProfile({ user_metadata: { avatar_url: picture } }).photo,
    picture,
  ));
test("sessão anônima mantém o menu original", () =>
  assert.equal(googleProfile({ is_anonymous: true }), null));
test("endereço inválido usa iniciais", () => {
  const p = googleProfile({
    email: "bia@example.org",
    user_metadata: {
      picture: "https://lh3.googleusercontent.com.example.org/a",
    },
  });
  assert.equal(p.photo, undefined);
  assert.equal(p.initials, "B");
});
