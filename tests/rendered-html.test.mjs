import assert from "node:assert/strict";
import test from "node:test";

async function render() {
  const url = new URL("../dist/server/index.js", import.meta.url);
  url.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(url.href);
  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("renders the Neko Hub collection workspace", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /NEKO HUB/);
  assert.match(html, /Your Fortnite cosmetics, all in one place/);
  assert.match(html, /Browse cosmetics/);
  assert.match(html, /My locker/);
  assert.match(html, /placeholder="Search cosmetics"/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape/);
});
