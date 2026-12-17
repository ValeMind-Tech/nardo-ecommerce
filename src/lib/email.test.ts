import assert from "node:assert/strict";
import { createServer as createHttp } from "node:http";
import { createServer as createTcp } from "node:net";
import type { AddressInfo } from "node:net";
import { afterEach, describe, it } from "node:test";
import { buildMime, clearEmailOutbox, emailOutbox, sendEmail } from "./email.ts";

const message = { to: "cliente@exemplo.test", subject: "Assunto de teste", text: "Olá, ação de teste.", html: "<p>Olá</p>" };
process.env.EMAIL_TRANSPORT = "memory";
const saved = { ...process.env };

afterEach(() => {
  for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
  Object.assign(process.env, saved);
  clearEmailOutbox();
});

describe("sendEmail", () => {
  it("em teste usa a memória e não envia nada para fora", async () => {
    assert.deepEqual(await sendEmail(message), { ok: true });
    assert.equal(emailOutbox().length, 1);
  });

  it("sem EMAIL_TRANSPORT (fora de teste) não envia", async () => {
    Object.assign(process.env, { NODE_ENV: "development" });
    delete process.env.EMAIL_TRANSPORT;
    const result = await sendEmail(message);
    assert.equal(result.ok, false);
  });

  it("memória é recusada em produção", async () => {
    Object.assign(process.env, { NODE_ENV: "production", EMAIL_TRANSPORT: "memory" });
    assert.equal((await sendEmail(message)).ok, false);
    assert.equal(emailOutbox().length, 0);
  });

  it("recusa destinatário e assunto com quebra de linha (injeção de cabeçalho)", async () => {
    assert.equal((await sendEmail({ ...message, to: "a@b.test\r\nBcc: x@y.test" })).ok, false);
    assert.equal((await sendEmail({ ...message, subject: "oi\r\nBcc: x@y.test" })).ok, false);
    assert.equal(emailOutbox().length, 0);
  });

  it("Resend: chama a API com a chave só no cabeçalho e o corpo esperado", async () => {
    let seen: { auth?: string; body?: Record<string, unknown> } = {};
    const server = createHttp((req, res) => {
      let raw = "";
      req.on("data", (c) => (raw += c));
      req.on("end", () => {
        seen = { auth: req.headers.authorization, body: JSON.parse(raw) };
        res.writeHead(200, { "content-type": "application/json" }).end('{"id":"teste"}');
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    try {
      Object.assign(process.env, {
        EMAIL_TRANSPORT: "resend",
        RESEND_API_KEY: "chave-ficticia-de-teste",
        RESEND_API_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}/emails`,
        EMAIL_FROM: "Nardo e Vera <loja@nardoevera.test>",
      });
      assert.deepEqual(await sendEmail(message), { ok: true });
      assert.equal(seen.auth, "Bearer chave-ficticia-de-teste");
      assert.equal(seen.body?.from, "Nardo e Vera <loja@nardoevera.test>");
      assert.deepEqual(seen.body?.to, ["cliente@exemplo.test"]);
      assert.ok(!JSON.stringify(seen.body).includes("chave-ficticia"));
    } finally {
      server.close();
    }
  });

  it("Resend: sem chave ou com erro da API devolve falha sem lançar exceção", async () => {
    Object.assign(process.env, { EMAIL_TRANSPORT: "resend", EMAIL_FROM: "loja@nardoevera.test" });
    delete process.env.RESEND_API_KEY;
    assert.equal((await sendEmail(message)).ok, false);

    const server = createHttp((_req, res) => res.writeHead(422).end("{}"));
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    try {
      Object.assign(process.env, { RESEND_API_KEY: "k", RESEND_API_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}/` });
      const result = await sendEmail(message);
      assert.deepEqual(result, { ok: false, reason: "Resend respondeu 422" });
    } finally {
      server.close();
    }
  });

  it("SMTP local: conversa completa com um servidor falso e mensagem MIME correta", async () => {
    const received: string[] = [];
    let data = "";
    const server = createTcp((socket) => {
      socket.write("220 fake ESMTP\r\n");
      let inData = false;
      socket.on("data", (chunk) => {
        const text = chunk.toString("utf8");
        if (inData) {
          data += text;
          if (data.endsWith("\r\n.\r\n")) {
            inData = false;
            socket.write("250 ok\r\n");
          }
          return;
        }
        for (const line of text.split("\r\n").filter(Boolean)) {
          received.push(line);
          if (line.startsWith("EHLO")) socket.write("250-fake\r\n250 8BITMIME\r\n");
          else if (line === "DATA") {
            inData = true;
            socket.write("354 go\r\n");
          } else if (line === "QUIT") socket.end("221 bye\r\n");
          else socket.write("250 ok\r\n");
        }
      });
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    try {
      Object.assign(process.env, {
        EMAIL_TRANSPORT: "smtp",
        SMTP_HOST: "127.0.0.1",
        SMTP_PORT: String((server.address() as AddressInfo).port),
        EMAIL_FROM: "Nardo e Vera <loja@nardoevera.test>",
      });
      assert.deepEqual(await sendEmail(message), { ok: true });
      assert.ok(received.includes("MAIL FROM:<loja@nardoevera.test>"));
      assert.ok(received.includes("RCPT TO:<cliente@exemplo.test>"));
      assert.match(data, /Subject: Assunto de teste/);
      assert.match(data, /multipart\/alternative/);
    } finally {
      server.close();
    }
  });

  it("SMTP sem criptografia só vale na própria máquina", async () => {
    Object.assign(process.env, { EMAIL_TRANSPORT: "smtp", SMTP_HOST: "smtp.exemplo.test", EMAIL_FROM: "loja@nardoevera.test" });
    const result = await sendEmail(message);
    assert.equal(result.ok, false);
  });

  it("MIME: acentos em base64 e remetente sem quebra de linha", () => {
    const mime = buildMime("Loja <loja@nardoevera.test>", { ...message, subject: "Redefinição de senha" });
    assert.match(mime, /Subject: =\?UTF-8\?B\?/);
    assert.ok(mime.includes(Buffer.from(message.text).toString("base64")));
  });
});
