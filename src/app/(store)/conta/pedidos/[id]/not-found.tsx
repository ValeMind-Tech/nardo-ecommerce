import Link from "next/link";
import { PackageX } from "lucide-react";
import { AccountFrame, Panel } from "@/components/account/frames";
import { BTN_PRIMARY } from "@/components/account/ui";

export default function PedidoNaoEncontrado() {
  return (
    <AccountFrame active="pedidos" title="Pedido não encontrado">
      <Panel>
        <div className="conta-card px-5 py-9 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mk-action-tint text-cobalt-700">
            <PackageX className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mx-auto mt-3 max-w-[38ch] text-[15px] leading-6 text-mk-soft">
            Não encontramos este pedido.
          </p>
          <div className="mt-5">
            <Link href="/conta/pedidos" className={BTN_PRIMARY}>
              Voltar para meus pedidos
            </Link>
          </div>
        </div>
      </Panel>
    </AccountFrame>
  );
}
