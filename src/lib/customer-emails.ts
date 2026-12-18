import type { EmailMessage } from "./email.ts";

const STORE = "Atacado Nardo e Vera";

export function siteUrl(): string {
  return (process.env.SITE_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");
}

function wrap(to: string, subject: string, lines: string[]): EmailMessage {
  const text = [...lines, "", `${STORE}`].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#222">${lines
    .map((line) => (/^https?:\/\//.test(line) ? `<p><a href="${line}">${line}</a></p>` : `<p>${line.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>`))
    .join("")}<p style="color:#666">${STORE}</p></div>`;
  return { to, subject, text, html };
}

export function verifyEmailMessage(to: string, token: string): EmailMessage {
  return wrap(to, `Confirme seu e-mail - ${STORE}`, [
    "Olá!",
    "Para confirmar seu e-mail e ativar sua conta, abra o link abaixo (vale por 24 horas). Você vai digitar a senha que escolheu no cadastro:",
    `${siteUrl()}/conta/verificar-email?token=${token}`,
    "Se você não criou uma conta, ignore esta mensagem.",
  ]);
}

export function resetPasswordMessage(to: string, token: string): EmailMessage {
  return wrap(to, `Crie uma nova senha - ${STORE}`, [
    "Olá!",
    "Recebemos um pedido para criar uma nova senha. Abra o link abaixo (vale por 30 minutos e só funciona uma vez):",
    `${siteUrl()}/conta/redefinir-senha?token=${token}`,
    "Se não foi você, ignore esta mensagem: sua senha continua a mesma.",
  ]);
}

export function existingAccountMessage(to: string): EmailMessage {
  return wrap(to, `Você já tem uma conta - ${STORE}`, [
    "Alguém tentou criar uma conta com este e-mail, mas ele já está cadastrado.",
    `Para entrar, acesse ${siteUrl()}/conta/entrar. Se esqueceu a senha, use a opção "Esqueci minha senha".`,
    "Se não foi você, pode ignorar esta mensagem.",
  ]);
}
