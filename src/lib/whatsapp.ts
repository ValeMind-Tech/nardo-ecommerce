import { STORE } from "@/data/store";
import { formatBRL } from "@/lib/catalog";

export interface CartItem {
  productId: string;
  slug: string;
  sku: string;
  name: string;
  price: number;
  image: string;
  variant: string;
  quantity: number;
}

export type FulfillmentMethod = "retirada" | "delivery" | "envio";
export type PaymentPreference = "Pix" | "Cartão" | "Dinheiro" | "A combinar";

export interface OrderCustomerDetails {
  name: string;
  phone: string;
  city: string;
  fulfillment: FulfillmentMethod;
  payment: PaymentPreference;
  notes: string;
}

const FULFILLMENT_LABELS: Record<FulfillmentMethod, string> = {
  retirada: "Retirada na loja (Rua Felipe Pedroso, 130 - Aparecida/SP)",
  delivery: "Delivery regional (Aparecida / Guaratinguetá)",
  envio: "Envio para outra cidade (consultar frete)",
};

export function buildOrderSummaryText(
  items: CartItem[],
  customer: OrderCustomerDetails,
): string {
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);
  const meetsMinimum = subtotal >= STORE.wholesaleMinOrder;

  const lines: string[] = [
    `*NOVO PEDIDO — ${STORE.name.toUpperCase()}*`,
    "",
    "*Itens do pedido:*",
    ...items.map(
      (item, idx) =>
        `${idx + 1}. ${item.name} (${item.variant}) — SKU ${item.sku}\n   ${item.quantity}x ${formatBRL(item.price)} = *${formatBRL(item.price * item.quantity)}*`,
    ),
    "",
    `*Total de peças:* ${totalUnits}`,
    `*Subtotal estimado:* ${formatBRL(subtotal)}`,
    meetsMinimum
      ? `Condição atacado atingida (mínimo ${formatBRL(STORE.wholesaleMinOrder)})`
      : `Pedido abaixo do mínimo de atacado (${formatBRL(STORE.wholesaleMinOrder)}) — confirmar condição no atendimento`,
    "",
    "*Dados do cliente:*",
    `• Nome: ${customer.name.trim()}`,
    `• WhatsApp: ${customer.phone.trim()}`,
    customer.city.trim() ? `• Cidade/Bairro: ${customer.city.trim()}` : "",
    `• Recebimento: ${FULFILLMENT_LABELS[customer.fulfillment]}`,
    `• Pagamento preferido: ${customer.payment}`,
    customer.notes.trim() ? `• Observações: ${customer.notes.trim()}` : "",
  ].filter(Boolean);

  return lines.join("\n");
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/${STORE.whatsappDigits}?text=${encodeURIComponent(message)}`;
}

export function buildProductQuestionUrl(productName: string, sku: string): string {
  const text = `Olá, Atacado Nardo e Vera! Tenho interesse no produto *${productName}* (SKU ${sku}) que vi no site. Pode me confirmar disponibilidade e condição no atacado?`;
  return buildWhatsAppUrl(text);
}

export function buildGeneralWhatsAppUrl(): string {
  const text =
    "Olá, Atacado Nardo e Vera! Vim pelo site e gostaria de tirar uma dúvida sobre compras no atacado.";
  return buildWhatsAppUrl(text);
}
