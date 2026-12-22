import test from "node:test";
import assert from "node:assert/strict";
import cover from "../api/airbnb.mjs";
for (const [id, host, status, calls] of [
  ["123", "a0.muscache.com", 200, 2],
  ["bad", "", 400, 0],
  ["123", "example.org", 404, 1],
  ["123", "", 404, 1],
]) {
  test("Airbnb " + id + " " + host, async (t) => {
    const mock = t.mock.method(globalThis, "fetch", async (url, opts) => {
      assert.equal(opts.redirect, "error");
      if (String(url) === "https://www.airbnb.com/rooms/123")
        return new Response(
          '<meta content="https://' +
            host +
            '/im/pictures/test.jpg" property="og:image">',
          { headers: { "Content-Type": "text/html" } },
        );
      assert.equal(
        String(url),
        "https://a0.muscache.com/im/pictures/test.jpg?im_w=720",
      );
      return new Response("fixture", {
        headers: { "Content-Type": "image/jpeg" },
      });
    });
    const res = {
      statusCode: 200,
      setHeader() {},
      end(data) {
        this.body = data;
      },
    };
    await cover({ url: "/api/airbnb?id=" + id, method: "GET" }, res);
    assert.equal(res.statusCode, status);
    assert.equal(mock.mock.callCount(), calls);
    if (status === 200) assert.equal(res.body.toString(), "fixture");
  });
}
