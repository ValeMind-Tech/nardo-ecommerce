import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { HEADING, SUBHEADING } from "@/components/account/frames";
import { LINK } from "@/components/account/ui";
import { requireCustomerArea } from "@/lib/customer-page";
import { readSettings } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Termos de Uso (Rascunho) | Atacado Nardo e Vera",
};

export default function TermosPage() {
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
              Esta página é um espaço provisório para os Termos de Uso da área do cliente e será substituída pela versão revisada pelo jurídico antes da abertura ao público.
            </p>
          </div>
        </div>

        <h1 className={HEADING}>Termos de Uso</h1>
        <p className="mt-2 text-[14px] text-mk-soft">
          Versão de rascunho · {store.name} ({store.city})
        </p>

        <div className="mt-6 max-w-[66ch] space-y-6 text-[15.5px] leading-7 text-mk-ink">
          <section>
            <h2 className={SUBHEADING}>1. Uso do catálogo e da área do cliente</h2>
            <p className="mt-2 text-mk-soft">
              A área do cliente serve para guardar seus endereços de entrega e consultar os pedidos registrados enquanto você estiver conectado neste site. O texto definitivo desta seção detalhará as regras de uso da conta, idade mínima e responsabilidades das partes.
            </p>
          </section>

          <section>
            <h2 className={SUBHEADING}>2. Pedidos, estoque e preços de atacado</h2>
            <p className="mt-2 text-mk-soft">
              Os valores exibidos no catálogo servem como referência para montar seu pedido. A confirmação de disponibilidade em estoque, condições de frete e fechamento do pedido continua sendo feita pela equipe da loja no WhatsApp ({store.whatsappDisplay}).
            </p>
          </section>

          <section>
            <h2 className={SUBHEADING}>3. Conta, senha e segurança</h2>
            <p className="mt-2 text-mk-soft">
              Sua senha é pessoal e intransferível. Em caso de suspeita de acesso indevido, você pode trocar a senha e desconectar outros aparelhos em{" "}
              <Link href="/conta" className={LINK}>
                Minha conta
              </Link>
              . As cláusulas finais de suspensão ou encerramento de conta serão definidas na revisão jurídica.
            </p>
          </section>

          <section>
            <h2 className={SUBHEADING}>4. Contato da loja</h2>
            <p className="mt-2 text-mk-soft">
              {store.name}, {store.address}. Atendimento pelo WhatsApp{" "}
              <span className="tabular-nums font-medium text-mk-ink">{store.whatsappDisplay}</span>. Consulte também o rascunho da{" "}
              <Link href="/privacidade" className={LINK}>
                Política de Privacidade
              </Link>
              .
            </p>
          </section>
        </div>
      </div>
    </article>
  );
}
