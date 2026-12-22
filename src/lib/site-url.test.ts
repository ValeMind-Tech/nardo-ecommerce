import { test } from "node:test";
import assert from "node:assert/strict";
import { siteUrlFromRequest } from "./site-url.ts";

function requestWith(headers: Record<string, string>): Request {
  return new Request("http://internal.local/", { headers });
}

test("siteUrlFromRequest usa SITE_URL quando definido", () => {
  const previous = process.env.SITE_URL;
  process.env.SITE_URL = " https://nardoevera.valemind.tech/ ";
  try {
    assert.equal(siteUrlFromRequest(requestWith({ host: "localhost:3000" })), "https://nardoevera.valemind.tech");
  } finally {
    if (previous === undefined) delete process.env.SITE_URL;
    else process.env.SITE_URL = previous;
  }
});

test("siteUrlFromRequest respeita o scheme repassado pelo proxy", () => {
  const previous = process.env.SITE_URL;
  delete process.env.SITE_URL;
  try {
    // Produção: proxy entrega HTTPS e repassa x-forwarded-proto=https.
    assert.equal(
      siteUrlFromRequest(
        requestWith({ host: "nardoevera.valemind.tech", "x-forwarded-host": "nardoevera.valemind.tech", "x-forwarded-proto": "https" }),
      ),
      "https://nardoevera.valemind.tech",
    );
    // Host público sem cabeçalho de proxy assume HTTPS.
    assert.equal(siteUrlFromRequest(requestWith({ host: "nardoevera.valemind.tech" })), "https://nardoevera.valemind.tech");
    // Desenvolvimento local usa HTTP.
    assert.equal(siteUrlFromRequest(requestWith({ host: "localhost:3010" })), "http://localhost:3010");
    assert.equal(siteUrlFromRequest(requestWith({ host: "127.0.0.1:3010" })), "http://127.0.0.1:3010");
    // Valores inesperados de proto caem no padrão do host em vez de ir para a URL.
    assert.equal(
      siteUrlFromRequest(requestWith({ host: "nardoevera.valemind.tech", "x-forwarded-proto": "javascript" })),
      "https://nardoevera.valemind.tech",
    );
    assert.equal(
      siteUrlFromRequest(requestWith({ host: "localhost:3000", "x-forwarded-proto": "https, http" })),
      "https://localhost:3000",
    );
  } finally {
    if (previous !== undefined) process.env.SITE_URL = previous;
  }
});
