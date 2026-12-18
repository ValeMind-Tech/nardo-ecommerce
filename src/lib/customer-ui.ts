/**
 * Funções puras das telas da área do cliente: validação no navegador, textos de espera,
 * formatação e o destino seguro depois do login. Sem acesso a banco nem a rede.
 * A validação aqui só adianta o aviso para a pessoa; o servidor continua sendo quem decide.
 */

export const UF_LIST = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA",
  "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
] as const;

export const MESSAGES = {
  network: "Não foi possível conectar. Verifique sua internet e tente de novo.",
  sessionEnded: "Sua sessão terminou. Entre de novo para continuar.",
  generic: "Algo deu errado do nosso lado. Tente de novo em instantes.",
  loginWrong: "E-mail ou senha incorretos.",
  unverified: "Falta confirmar seu e-mail. Enviamos um novo link para você.",
  signedOut: "Você saiu da sua conta.",
} as const;

/* ---------- Destino depois do login (sem redirecionamento aberto) ---------- */

/**
 * Aceita só caminhos internos da loja, como "/conta/pedidos?pagina=2".
 * Recusa endereços completos, "//outro-site", barras invertidas, caracteres de controle e a API.
 */
export function safeReturnPath(raw: string | null | undefined, fallback = "/conta"): string {
  if (typeof raw !== "string") return fallback;
  const value = raw.trim();
  if (!value || value.length > 300) return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return fallback;
  if (/^\/api(\/|$|\?)/i.test(value)) return fallback;
  try {
    const url = new URL(value, "https://loja.invalid");
    if (url.origin !== "https://loja.invalid") return fallback;
    return `${url.pathname}${url.search}`;
  } catch {
    return fallback;
  }
}

export function loginHref(returnTo?: string, reason?: "sessao"): string {
  const params = new URLSearchParams();
  const target = returnTo ? safeReturnPath(returnTo, "") : "";
  if (target && target !== "/conta") params.set("voltar", target);
  if (reason) params.set("motivo", reason);
  const query = params.toString();
  return query ? `/conta/entrar?${query}` : "/conta/entrar";
}

/* ---------- Espera (429) ---------- */

export function parseRetryAfter(header: string | null | undefined): number | null {
  if (!header) return null;
  const seconds = Number(header.trim());
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  return Math.min(Math.ceil(seconds), 24 * 60 * 60);
}

export function formatWait(seconds: number | null | undefined): string {
  if (!seconds || seconds <= 0) return "alguns minutos";
  if (seconds < 60) return seconds === 1 ? "1 segundo" : `${seconds} segundos`;
  const minutes = Math.ceil(seconds / 60);
  return minutes === 1 ? "1 minuto" : `${minutes} minutos`;
}

export function tooManyAttempts(seconds: number | null | undefined): string {
  return `Muitas tentativas. Aguarde ${formatWait(seconds)} e tente de novo.`;
}

/* ---------- Força da senha ---------- */

export interface PasswordStrength {
  /** 0 = curta demais, 1 = fraca, 2 = razoável, 3 = boa, 4 = forte. */
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  tip: string;
}

const COMMON = [
  "12345678", "123456789", "1234567890", "87654321", "11111111", "00000000", "senha123", "senha1234",
  "password", "qwerty", "abc12345", "mudar123", "iloveyou", "brasil", "nardoevera", "atacado",
];

const LABELS = ["Curta demais", "Fraca", "Razoável", "Boa", "Forte"] as const;

/** Estimativa simples e local. Não substitui a regra do servidor (mínimo de 8 caracteres). */
export function passwordStrength(password: string, context: { email?: string; name?: string } = {}): PasswordStrength {
  const pick = (score: PasswordStrength["score"], tip: string): PasswordStrength => ({ score, label: LABELS[score], tip });
  if (password.length < 8) return pick(0, "Use pelo menos 8 caracteres.");

  const lower = password.toLowerCase();
  const compact = lower.replace(/[\s._-]+/g, "");
  const personal = [context.email?.split("@")[0], ...(context.name ?? "").split(/\s+/)]
    .map((part) => part?.toLowerCase().trim() ?? "")
    .filter((part) => part.length >= 3);

  if (/^(.)\1+$/.test(password) || COMMON.some((word) => compact.includes(word)) || /^(0123|1234|2345|abcd|qwer)/.test(compact)) {
    return pick(1, "Evite sequências e senhas muito usadas.");
  }
  if (personal.some((part) => compact.includes(part))) return pick(1, "Evite usar seu nome ou e-mail na senha.");

  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9\s]/].filter((re) => re.test(password)).length;
  const words = password.trim().split(/\s+/).filter((word) => word.length >= 3).length;

  let score = password.length >= 16 ? 3 : password.length >= 12 ? 2 : 1;
  if (classes >= 3 || words >= 3) score += 1;
  const final = Math.min(4, score) as PasswordStrength["score"];
  const tip =
    final >= 3 ? "Boa escolha. Guarde num lugar seguro." : "Uma frase fácil de lembrar, com 12 caracteres ou mais, deixa a senha mais forte.";
  return pick(final, tip);
}

/* ---------- Validação dos formulários ---------- */

export type FieldErrors = Record<string, string>;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// eslint-disable-next-line no-control-regex
const FORBIDDEN_TEXT = /[\u0000-\u001f\u007f<>\u200e\u200f\u202a-\u202e\u2066-\u2069]/;
export const CLEAN_TEXT_MESSAGE = "Use só letras, números e pontuação comum (sem < ou >).";

export const digitsOnly = (value: string) => value.replace(/\D/g, "");

export function isEmail(value: string): boolean {
  const email = value.trim();
  return email.length <= 254 && EMAIL_RE.test(email);
}

/** O telefone vazio é aceito; preenchido, precisa de DDD (10 ou 11 números, com ou sem 55). */
export function isPhoneOk(value: string): boolean {
  const digits = digitsOnly(value).replace(/^55(?=\d{10,11}$)/, "");
  return digits.length === 0 || digits.length === 10 || digits.length === 11;
}

export interface SignupInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
  acceptPrivacy: boolean;
}

export function validatePasswordConfirmation(password: string, confirm: string): string | null {
  if (!confirm) return "Confirme sua senha.";
  if (confirm !== password) return "As duas senhas não são iguais.";
  return null;
}

export function validateSignup(input: SignupInput): FieldErrors {
  const errors: FieldErrors = {};
  const name = input.name.trim();
  if (name.length < 2) errors.name = "Informe seu nome.";
  else if (name.length > 80) errors.name = "O nome pode ter no máximo 80 caracteres.";
  else if (FORBIDDEN_TEXT.test(name)) errors.name = "O nome tem caracteres não permitidos.";
  if (!isEmail(input.email)) errors.email = "Informe um e-mail válido.";
  if (!isPhoneOk(input.phone)) errors.phone = "Informe o WhatsApp com DDD (10 ou 11 números).";
  const passwordError = validateNewPassword(input.password);
  if (passwordError) errors.password = passwordError;
  const confirmError = validatePasswordConfirmation(input.password, input.confirmPassword);
  if (confirmError) errors.confirmPassword = confirmError;
  if (!input.acceptTerms || !input.acceptPrivacy) errors.acceptTerms = "É preciso aceitar os Termos de Uso e a Política de Privacidade.";
  return errors;
}

export function validateNewPassword(password: string, confirm?: string): string | null {
  if (password.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  if (password.length > 128) return "A senha pode ter no máximo 128 caracteres.";
  if (confirm !== undefined) return validatePasswordConfirmation(password, confirm);
  return null;
}

/** Retorna, na ordem do formulário, só as chaves que realmente têm erro (para focar o primeiro campo inválido). */
export function errorKeysInOrder(keys: readonly string[], errors: FieldErrors): string[] {
  return keys.filter((key) => Boolean(errors[key]));
}

export interface AddressForm {
  label: string;
  recipient: string;
  phone: string;
  zip: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
  isDefault: boolean;
}

export const EMPTY_ADDRESS: AddressForm = {
  label: "",
  recipient: "",
  phone: "",
  zip: "",
  street: "",
  number: "",
  complement: "",
  district: "",
  city: "",
  state: "",
  isDefault: false,
};

/** Mesmas regras e textos do servidor (addressSchema). */
export function validateAddress(form: AddressForm): FieldErrors {
  const errors: FieldErrors = {};
  const limits: Array<[keyof AddressForm, number, number, string]> = [
    ["label", 0, 40, "O apelido pode ter até 40 letras."],
    ["recipient", 2, 120, "Informe o nome de quem recebe."],
    ["street", 2, 160, "Informe a rua."],
    ["number", 0, 20, "O número pode ter até 20 caracteres."],
    ["complement", 0, 80, "O complemento pode ter até 80 caracteres."],
    ["district", 0, 80, "O bairro pode ter até 80 caracteres."],
    ["city", 2, 80, "Informe a cidade."],
  ];
  for (const [key, min, max, message] of limits) {
    const value = String(form[key]).trim();
    if (value.length < min || value.length > max) errors[key] = message;
    else if (FORBIDDEN_TEXT.test(value)) errors[key] = CLEAN_TEXT_MESSAGE;
  }
  if (digitsOnly(form.zip).length !== 8) errors.zip = "Informe o CEP com 8 números.";
  if (!isPhoneOk(form.phone)) errors.phone = "Informe o telefone com DDD (10 ou 11 números).";
  if (!(UF_LIST as readonly string[]).includes(form.state.trim().toUpperCase())) errors.state = "Informe a sigla do estado, como MG.";
  return errors;
}

/* ---------- Formatação ---------- */

export function formatZip(value: string): string {
  const digits = digitsOnly(value).slice(0, 8);
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

export function formatPhone(value: string | null | undefined): string {
  const digits = digitsOnly(value ?? "").replace(/^55(?=\d{10,11}$)/, "");
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return value ?? "";
}

/** "ped-mabc12-x9k2" vira "MABC12-X9K2", o código curto que a pessoa cita no WhatsApp. */
export function orderCode(id: string): string {
  return id.replace(/^ped-/, "").toUpperCase();
}

const TIME_ZONE = "America/Sao_Paulo";

export function formatDate(value: string | number, withTime = false): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TIME_ZONE,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(date);
}

export function formatMonthYear(value: string | number): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TIME_ZONE, month: "long", year: "numeric" }).format(date);
}

export function fulfillmentText(kind: string): string {
  if (kind === "retirada") return "Retirada na loja";
  if (kind === "delivery") return "Entrega regional";
  if (kind === "envio") return "Envio para outra cidade";
  return kind;
}

export interface AddressLike {
  label: string;
  recipient: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
  zip: string;
}

/** Linhas para o cartão do endereço: rua e número, complemento e bairro, cidade/UF e CEP. */
export function addressLines(address: AddressLike): string[] {
  const street = [address.street, address.number].filter(Boolean).join(", ");
  const extra = [address.complement, address.district].filter(Boolean).join(" · ");
  const city = `${address.city}/${address.state} · CEP ${formatZip(address.zip)}`;
  return [street, extra, city].filter(Boolean);
}

export function addressTitle(address: AddressLike): string {
  return address.label.trim() || [address.street, address.number].filter(Boolean).join(", ");
}

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

/** Número da página vindo da URL: inteiro de 1 a 10.000; qualquer outra coisa vira 1. */
export function pageFromQuery(raw: string | string[] | undefined): number {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || !/^\d{1,5}$/.test(value)) return 1;
  const page = Number(value);
  return page >= 1 && page <= 10_000 ? page : 1;
}
