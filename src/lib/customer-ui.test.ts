import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import {
  addressLines,
  addressTitle,
  EMPTY_ADDRESS,
  errorKeysInOrder,
  formatPhone,
  formatWait,
  formatZip,
  loginHref,
  orderCode,
  pageFromQuery,
  parseRetryAfter,
  passwordStrength,
  safeReturnPath,
  tooManyAttempts,
  UF_LIST,
  validateAddress,
  validateNewPassword,
  validatePasswordConfirmation,
  validateSignup,
} from "./customer-ui.ts";

describe("safeReturnPath: só caminhos internos", () => {
  it("aceita caminhos da loja com busca", () => {
    assert.equal(safeReturnPath("/conta/pedidos?pagina=2"), "/conta/pedidos?pagina=2");
    assert.equal(safeReturnPath("/conta/enderecos"), "/conta/enderecos");
  });

  it("recusa endereços externos e truques conhecidos", () => {
    for (const raw of [
      "https://mal.example/conta",
      "//mal.example",
      "/\\mal.example",
      "\\\\mal.example",
      "javascript:alert(1)",
      "/conta\n/x",
      " //mal.example",
      "/api/cliente/sair",
      "/API/cliente",
      "",
      "conta",
      "/" + "a".repeat(400),
    ]) {
      assert.equal(safeReturnPath(raw), "/conta", raw);
    }
    assert.equal(safeReturnPath(undefined), "/conta");
    assert.equal(safeReturnPath(null, "/x"), "/x");
  });

  it("monta o link de entrada com o destino e o motivo", () => {
    assert.equal(loginHref(), "/conta/entrar");
    assert.equal(loginHref("/conta"), "/conta/entrar");
    assert.equal(loginHref("/conta/enderecos", "sessao"), "/conta/entrar?voltar=%2Fconta%2Fenderecos&motivo=sessao");
    assert.equal(loginHref("https://mal.example"), "/conta/entrar");
  });
});

describe("espera (429)", () => {
  it("lê o Retry-After em segundos", () => {
    assert.equal(parseRetryAfter("30"), 30);
    assert.equal(parseRetryAfter("2.2"), 3);
    assert.equal(parseRetryAfter("0"), null);
    assert.equal(parseRetryAfter("abc"), null);
    assert.equal(parseRetryAfter(null), null);
  });

  it("escreve o tempo de forma amigável", () => {
    assert.equal(formatWait(1), "1 segundo");
    assert.equal(formatWait(45), "45 segundos");
    assert.equal(formatWait(60), "1 minuto");
    assert.equal(formatWait(61), "2 minutos");
    assert.equal(formatWait(null), "alguns minutos");
    assert.equal(tooManyAttempts(120), "Muitas tentativas. Aguarde 2 minutos e tente de novo.");
  });
});

describe("força da senha", () => {
  it("curta demais vale zero", () => {
    assert.equal(passwordStrength("abc").score, 0);
    assert.equal(passwordStrength("").score, 0);
  });

  it("sequências, repetições e dados pessoais são fracas", () => {
    assert.equal(passwordStrength("12345678").score, 1);
    assert.equal(passwordStrength("aaaaaaaaaa").score, 1);
    assert.equal(passwordStrength("Senha1234!").score, 1);
    assert.equal(passwordStrength("mariana-2027", { name: "Mariana Teste" }).score, 1);
    assert.equal(passwordStrength("joaozinho99x", { email: "joaozinho@exemplo.test" }).score, 1);
  });

  it("frases longas são fortes", () => {
    assert.ok(passwordStrength("feira de domingo cedo").score >= 3);
    assert.equal(passwordStrength("Cafe!Quente#Vale2027").score, 4);
    assert.ok(passwordStrength("xk7pq2mz").score <= 2);
  });
});

describe("validação do cadastro", () => {
  const ok = {
    name: "Ana Teste",
    email: "ana@exemplo.test",
    phone: "",
    password: "feira de domingo",
    confirmPassword: "feira de domingo",
    acceptTerms: true,
    acceptPrivacy: true,
  };

  it("dados certos não têm erro", () => {
    assert.deepEqual(validateSignup(ok), {});
    assert.deepEqual(validateSignup({ ...ok, phone: "(12) 99999-0000" }), {});
    assert.deepEqual(validateSignup({ ...ok, phone: "+55 12 99999-0000" }), {});
  });

  it("usa os mesmos textos do servidor e exige confirmação de senha", () => {
    const errors = validateSignup({
      name: " ",
      email: "ana@",
      phone: "1234",
      password: "curta",
      confirmPassword: "",
      acceptTerms: true,
      acceptPrivacy: false,
    });
    assert.equal(errors.name, "Informe seu nome.");
    assert.equal(errors.email, "Informe um e-mail válido.");
    assert.equal(errors.phone, "Informe o WhatsApp com DDD (10 ou 11 números).");
    assert.equal(errors.password, "A senha precisa ter pelo menos 8 caracteres.");
    assert.equal(errors.confirmPassword, "Confirme sua senha.");
    assert.equal(errors.acceptTerms, "É preciso aceitar os Termos de Uso e a Política de Privacidade.");
    assert.equal(validateSignup({ ...ok, name: "Ana <b>" }).name, "O nome tem caracteres não permitidos.");
  });

  it("valida Confirmar senha vazio ou diferente da senha", () => {
    assert.deepEqual(validateSignup({ ...ok, confirmPassword: "" }), {
      confirmPassword: "Confirme sua senha.",
    });
    assert.deepEqual(validateSignup({ ...ok, confirmPassword: "feira de sabado" }), {
      confirmPassword: "As duas senhas não são iguais.",
    });
    assert.equal(validatePasswordConfirmation("feira de domingo", ""), "Confirme sua senha.");
    assert.equal(validatePasswordConfirmation("feira de domingo", "outra senha"), "As duas senhas não são iguais.");
    assert.equal(validatePasswordConfirmation("feira de domingo", "feira de domingo"), null);
  });

  it("confere a confirmação da nova senha", () => {
    assert.equal(validateNewPassword("feira de domingo", "feira de domingo"), null);
    assert.equal(validateNewPassword("feira de domingo", ""), "Confirme sua senha.");
    assert.equal(validateNewPassword("feira de domingo", "feira de sabado"), "As duas senhas não são iguais.");
    assert.equal(validateNewPassword("x".repeat(129)), "A senha pode ter no máximo 128 caracteres.");
  });

  it("filtra só os campos com erro na ordem do formulário (foco no primeiro erro)", () => {
    const order = ["name", "email", "phone", "password", "confirmPassword", "acceptTerms"];
    assert.deepEqual(errorKeysInOrder(order, { confirmPassword: "Confirme sua senha." }), ["confirmPassword"]);
    assert.deepEqual(
      errorKeysInOrder(order, { acceptTerms: "Aceite obrigatório.", password: "Curta demais.", email: "" }),
      ["password", "acceptTerms"],
    );
    assert.deepEqual(errorKeysInOrder(order, {}), []);
  });
});

describe("validação do endereço", () => {
  const valid = { ...EMPTY_ADDRESS, recipient: "Maria Teste", zip: "12570-000", street: "Rua Fictícia", city: "Aparecida", state: "sp" };

  it("aceita o endereço mínimo", () => {
    assert.deepEqual(validateAddress(valid), {});
  });

  it("mostra os textos do servidor nos campos", () => {
    const errors = validateAddress({ ...EMPTY_ADDRESS, zip: "1257000", state: "XX", phone: "123" });
    assert.equal(errors.recipient, "Informe o nome de quem recebe.");
    assert.equal(errors.zip, "Informe o CEP com 8 números.");
    assert.equal(errors.street, "Informe a rua.");
    assert.equal(errors.city, "Informe a cidade.");
    assert.equal(errors.state, "Informe a sigla do estado, como MG.");
    assert.equal(errors.phone, "Informe o telefone com DDD (10 ou 11 números).");
  });

  it("recusa < e > como o servidor", () => {
    assert.equal(validateAddress({ ...valid, complement: "<b>fundos</b>" }).complement, "Use só letras, números e pontuação comum (sem < ou >).");
  });

  it("a lista de estados é a mesma do servidor", async () => {
    process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "nv-ui-test-"));
    const { UFS } = await import("./customer-addresses.ts");
    assert.deepEqual([...UF_LIST], [...UFS]);
  });
});

describe("formatação", () => {
  it("CEP, telefone e código do pedido", () => {
    assert.equal(formatZip("12570000"), "12570-000");
    assert.equal(formatZip("125"), "125");
    assert.equal(formatPhone("12997257113"), "(12) 99725-7113");
    assert.equal(formatPhone("1231234567"), "(12) 3123-4567");
    assert.equal(formatPhone(null), "");
    assert.equal(orderCode("ped-mabc12-x9k2"), "MABC12-X9K2");
  });

  it("linhas e título do endereço", () => {
    const address = { label: "", recipient: "Maria", street: "Rua A", number: "10", complement: "", district: "Centro", city: "Aparecida", state: "SP", zip: "12570000" };
    assert.equal(addressTitle(address), "Rua A, 10");
    assert.equal(addressTitle({ ...address, label: "Loja" }), "Loja");
    assert.deepEqual(addressLines(address), ["Rua A, 10", "Centro", "Aparecida/SP · CEP 12570-000"]);
  });

  it("página da URL", () => {
    assert.equal(pageFromQuery("3"), 3);
    for (const raw of ["0", "-1", "abc", "1.5", "", undefined, "999999"]) assert.equal(pageFromQuery(raw), 1);
    assert.equal(pageFromQuery(["2", "5"]), 2);
  });
});
