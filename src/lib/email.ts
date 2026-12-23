import { connect } from "node:net";

/**
 * Envio de e-mail por UMA função. O transporte vem de variáveis de ambiente:
 *  - EMAIL_TRANSPORT=smtp    -> SMTP local (Mailpit em 127.0.0.1:1025) para desenvolvimento/teste.
 *  - EMAIL_TRANSPORT=resend  -> API do Resend (RESEND_API_KEY) para produção.
 *  - EMAIL_TRANSPORT=memory  -> guarda na memória (testes automáticos; recusado em produção).
 *  - sem valor               -> não envia (registra só que o e-mail está desligado).
 * Nenhuma chave fica no código. O corpo e os destinatários nunca vão para o log.
 */
export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export type EmailResult = { ok: true } | { ok: false; reason: string };

const outboxStore: EmailMessage[] = [];

/** Só para testes (transporte memory). */
export function emailOutbox(): readonly EmailMessage[] {
  return outboxStore;
}

export function clearEmailOutbox(): void {
  outboxStore.length = 0;
}

const ADDRESS = /^[^\s@<>",;:\\]+@[^\s@<>",;:\\]+\.[^\s@<>",;:\\]+$/;

function transportName(): string {
  return process.env.EMAIL_TRANSPORT?.trim().toLowerCase() || "none";
}

/** Remetente "Nome <endereço>" ou só o endereço. Recusa quebra de linha (injeção de cabeçalho). */
function parseFrom(raw: string | undefined): { header: string; address: string } | null {
  if (!raw || /[\r\n]/.test(raw)) return null;
  const match = raw.match(/^(?:(.*?)\s*)?<([^<>]+)>$/);
  const address = (match ? match[2] : raw).trim();
  if (!ADDRESS.test(address)) return null;
  const name = match?.[1]?.trim().replace(/^"|"$/g, "");
  return { address, header: name ? `${encodeWord(name)} <${address}>` : address };
}

function encodeWord(value: string): string {
  return /^[\x20-\x7e]*$/.test(value) ? value.replace(/[\\"]/g, "") : `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

function wrapBase64(value: string): string {
  return Buffer.from(value, "utf8").toString("base64").replace(/(.{76})/g, "$1\r\n");
}

/** Monta a mensagem MIME (texto, e HTML opcional) já pronta para o comando DATA. */
export function buildMime(from: string, message: EmailMessage): string {
  const headers = [
    `From: ${from}`,
    `To: ${message.to}`,
    `Subject: ${encodeWord(message.subject)}`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
  ];
  if (!message.html) {
    return [...headers, 'Content-Type: text/plain; charset="utf-8"', "Content-Transfer-Encoding: base64", "", wrapBase64(message.text)].join("\r\n");
  }
  const boundary = `nv-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  return [
    ...headers,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="utf-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrapBase64(message.text),
    `--${boundary}`,
    'Content-Type: text/html; charset="utf-8"',
    "Content-Transfer-Encoding: base64",
    "",
    wrapBase64(message.html),
    `--${boundary}--`,
  ].join("\r\n");
}

const LOOPBACK = new Set(["127.0.0.1", "localhost", "::1"]);

/** Cliente SMTP mínimo, sem login nem TLS: só aceita servidor na própria máquina (Mailpit). */
function sendViaSmtp(from: { address: string; header: string }, message: EmailMessage): Promise<EmailResult> {
  const host = process.env.SMTP_HOST?.trim() || "127.0.0.1";
  const port = Number(process.env.SMTP_PORT || 1025);
  if (!LOOPBACK.has(host)) {
    return Promise.resolve({ ok: false, reason: "SMTP sem criptografia só é aceito em 127.0.0.1; use o Resend em produção" });
  }
  const mime = buildMime(from.header, message).replace(/^\./gm, "..");
  const steps: Array<{ send: string; expect: number }> = [
    { send: "EHLO nardoevera.local", expect: 250 },
    { send: `MAIL FROM:<${from.address}>`, expect: 250 },
    { send: `RCPT TO:<${message.to}>`, expect: 250 },
    { send: "DATA", expect: 354 },
    { send: `${mime}\r\n.`, expect: 250 },
  ];

  return new Promise((resolve) => {
    const socket = connect({ host, port });
    let buffer = "";
    let index = -1; // -1 = esperando a saudação 220
    let done = false;
    const finish = (result: EmailResult) => {
      if (done) return;
      done = true;
      if (result.ok) socket.end("QUIT\r\n");
      else socket.destroy();
      resolve(result);
    };
    socket.setTimeout(10_000, () => finish({ ok: false, reason: "tempo esgotado no SMTP" }));
    socket.on("error", () => finish({ ok: false, reason: "falha de conexão com o SMTP" }));
    socket.on("data", (chunk) => {
      if (done) return;
      buffer += chunk.toString("utf8");
      // Resposta completa = última linha começa com "NNN " (sem hífen).
      const lines = buffer.split("\r\n");
      const last = lines.filter(Boolean).at(-1) ?? "";
      if (!buffer.endsWith("\r\n") || !/^\d{3} /.test(last)) return;
      const code = Number(last.slice(0, 3));
      buffer = "";
      const expected = index === -1 ? 220 : steps[index].expect;
      if (code !== expected) return finish({ ok: false, reason: `SMTP respondeu ${code}` });
      index += 1;
      if (index === steps.length) return finish({ ok: true });
      socket.write(`${steps[index].send}\r\n`);
    });
  });
}

async function sendViaResend(from: { header: string }, message: EmailMessage): Promise<EmailResult> {
  const key = process.env.RESEND_API_KEY?.trim();
  if (!key) return { ok: false, reason: "RESEND_API_KEY não configurada" };
  const url = process.env.RESEND_API_URL?.trim() || "https://api.resend.com/emails";
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: from.header, to: [message.to], subject: message.subject, text: message.text, html: message.html }),
      signal: AbortSignal.timeout(10_000),
    });
    return response.ok ? { ok: true } : { ok: false, reason: `Resend respondeu ${response.status}` };
  } catch {
    return { ok: false, reason: "falha de conexão com o Resend" };
  }
}

/** Envia um e-mail. Nunca lança erro: devolve o resultado para quem chamou decidir. */
export async function sendEmail(message: EmailMessage): Promise<EmailResult> {
  const transport = transportName();
  if (!ADDRESS.test(message.to) || /[\r\n]/.test(message.subject) || message.to.length > 254) {
    return { ok: false, reason: "destinatário ou assunto inválido" };
  }
  if (transport === "none") return { ok: false, reason: "envio de e-mail desligado (EMAIL_TRANSPORT não definido)" };
  if (transport === "memory") {
    if (process.env.NODE_ENV === "production") return { ok: false, reason: "transporte memory não é permitido em produção" };
    outboxStore.push({ ...message });
    return { ok: true };
  }
  const from = parseFrom(process.env.EMAIL_FROM);
  if (!from) return { ok: false, reason: "EMAIL_FROM ausente ou inválido" };
  if (transport === "smtp") return sendViaSmtp(from, message);
  if (transport === "resend") return sendViaResend(from, message);
  return { ok: false, reason: "EMAIL_TRANSPORT desconhecido" };
}
