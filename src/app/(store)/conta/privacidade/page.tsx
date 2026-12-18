import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, FileText, MessageCircle } from "lucide-react";
import { AccountFrame, Panel } from "@/components/account/frames";
import { BTN_SECONDARY, LINK } from "@/components/account/ui";
import { customerProfile } from "@/lib/customer-auth";
import { requireCustomer } from "@/lib/customer-page";
import { formatDate } from "@/lib/customer-ui";
import { getCatalog } from "@/lib/db";
import { buildGeneralWhatsAppUrl } from "@/lib/whatsapp";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Privacidade e aceites | Atacado Nardo e Vera",
};

const CONSENT_LABEL: Record<string, { name: string; href: string }> = {
  terms: { name: "Termos de Uso", href: "/termos" },
  privacy: { name: "Política de Privacidade", href: "/privacidade" },
};

export default async function ContaPrivacidadePage() {
  const customer = await requireCustomer("/conta/privacidade");
  const profile = customerProfile(customer.id);
  const { store } = getCatalog();
  const consents = profile?.consents ?? [];

  return (
    <AccountFrame
      active="privacidade"
      title="Privacidade"
      intro="Veja os aceites registrados na sua conta e como solicitar cópia ou exclusão dos seus dados."
    >
      <div className="space-y-5">
        <Panel title="Aceites registrados" headingId="privacidade-aceites">
          {consents.length === 0 ? (
            <p className="mt-3 text-[14.5px] leading-6 text-mk-soft">Nenhum aceite registrado até o momento.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {consents.map((item) => {
                const info = CONSENT_LABEL[item.kind] ?? { name: item.kind, href: "/privacidade" };
                return (
                  <li key={`${item.kind}-${item.version}-${item.acceptedAt}`} className="conta-card flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                    <div className="flex items-start gap-3">
                      <FileText className="mt-0.5 h-5 w-5 shrink-0 text-cobalt-700" aria-hidden="true" />
                      <p className="text-[14.5px] leading-6 text-mk-ink">
                        Você aceitou {item.kind === "terms" ? "os" : "a"}{" "}
                        <strong className="font-semibold">{info.name}</strong> (versão {item.version}) em{" "}
                        <span className="tabular-nums">{formatDate(item.acceptedAt, true)}</span>.
                      </p>
                    </div>
                    <Link href={info.href} target="_blank" rel="noreferrer" className={`inline-flex min-h-10 items-center gap-1 text-[14px] ${LINK}`}>
                      Ler texto
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          <p className="mt-4 text-[13.5px] leading-5 text-mk-soft">
            Os textos completos de{" "}
            <Link href="/termos" target="_blank" rel="noreferrer" className={LINK}>
              Termos de Uso
            </Link>{" "}
            e{" "}
            <Link href="/privacidade" target="_blank" rel="noreferrer" className={LINK}>
              Política de Privacidade
            </Link>{" "}
            estão marcados como rascunho em revisão jurídica.
          </p>
        </Panel>

        <Panel title="Seus direitos sobre seus dados" headingId="privacidade-direitos">
          <p className="mt-2 max-w-[64ch] text-[15px] leading-6 text-mk-soft">
            Você pode pedir uma cópia dos seus dados cadastrados ou solicitar a exclusão da sua conta. Enquanto essas opções não ficam disponíveis diretamente por aqui, nossa equipe atende sua solicitação pelo WhatsApp.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a href={buildGeneralWhatsAppUrl(store)} target="_blank" rel="noreferrer" className={BTN_SECONDARY}>
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Falar pelo WhatsApp {store.whatsappDisplay}
            </a>
          </div>
        </Panel>
      </div>
    </AccountFrame>
  );
}
