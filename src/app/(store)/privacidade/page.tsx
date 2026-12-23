import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { HEADING, SUBHEADING } from "@/components/account/frames";
import { LINK } from "@/components/account/ui";
import { requireCustomerArea } from "@/lib/customer-page";
import { readSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Política de Privacidade (Rascunho) | Atacado Nardo e Vera",
};

export default function PrivacidadePage() {
  requireCustomerArea();
  const { store } = readSettings();

  return (
    <article className="mx-auto w-full max-w-[48rem] px-2.5 pb-12 pt-3 sm:px-5 sm:pt-6">
      <div className="conta-panel px-5 py-6 sm:px-8 sm:py-8">
        <div
          role="note"
          className="mb-6 flex items-start gap-3 rounded-[16px] border border-[#a36b10]/30 bg-[#fef7e6] px-4 py-3.5 text-[14.5px] leading-6 text-[#6e5110]"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Texto-rascunho, em revisão jurídica.</p>
            <p className="mt-0.5">
              Esta página é um rascunho provisório da Política de Privacidade e será revisada pelo jurídico antes da abertura ao público, incluindo bases legais, prazos de retenção e canal formal de privacidade (LGPD).
            </p>
          </div>
        </div>

        <h1 className={HEADING}>Política de Privacidade</h1>
        <p className="mt-2 text-[14px] text-mk-soft">
          Versão de rascunho · {store.name} ({store.city})
        </p>

        <div className="mt-6 max-w-[66ch] space-y-6 text-[15.5px] leading-7 text-mk-ink">
          <section>
            <h2 className={SUBHEADING}>1. Dados cadastrados na conta</h2>
            <p className="mt-2 text-mk-soft">
              Para usar a área do cliente, coletamos nome, e-mail, senha (armazenada apenas de forma protegida, nunca em texto aberto), WhatsApp opcional, endereços cadastrados por você e o histórico dos pedidos feitos enquanto estiver conectado.
            </p>
          </section>

          <section>
            <h2 className={SUBHEADING}>2. Para que esses dados são usados</h2>
            <p className="mt-2 text-mk-soft">
              Usamos essas informações para autenticar sua conta, enviar links de confirmação de e-mail e recuperação de senha, preencher seus endereços com mais facilidade e mostrar seus pedidos. Cookies essenciais de sessão são usados apenas para manter seu acesso seguro.
            </p>
          </section>

          <section>
            <h2 className={SUBHEADING}>3. Seus direitos (LGPD)</h2>
            <p className="mt-2 text-mk-soft">
              Você tem direito de consultar seus dados, solicitar correção, pedir cópia ou solicitar a exclusão da sua conta. Enquanto o painel automático não está pronto, basta falar com a equipe pelo WhatsApp{" "}
              <span className="tabular-nums font-medium text-mk-ink">{store.whatsappDisplay}</span>.
            </p>
          </section>

          <section>
            <h2 className={SUBHEADING}>4. Contato e Termos</h2>
            <p className="mt-2 text-mk-soft">
              {store.name}, {store.address}. Leia também o rascunho dos{" "}
              <Link href="/termos" className={LINK}>
                Termos de Uso
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </article>
  );
}
