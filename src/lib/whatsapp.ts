import type { DeliverySettings, StoreInfo } from "./catalog-types";
import { formatBRL } from "./catalog.ts";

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
  address?: string;
  fulfillment: FulfillmentMethod;
  payment: PaymentPreference;
  notes: string;
}

export interface AppliedPromo {
  code: string;
  discount: number;
}

function fulfillmentLabel(method: FulfillmentMethod, store: StoreInfo, delivery?: DeliverySettings): string {
  if (method === "retirada") return `Retirada na loja (${store.addressShort})`;
  if (method === "delivery") return `Delivery regional (${(delivery?.cities ?? []).join(" / ") || store.city})`;
  return `Envio para outra cidade (${delivery?.shippingNote ?? "consultar frete"})`;
}

export function buildOrderSummaryText(
  store: StoreInfo,
  items: CartItem[],
  customer: OrderCustomerDetails,
  promo?: AppliedPromo,
  delivery?: DeliverySettings,
): string {
  const subtotal = Math.round(items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100;
  const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);
  const meetsMinimum = subtotal >= store.wholesaleMinOrder;

  const lines: string[] = [
    `*Novo pedido: ${store.name}*`,
    "",
    "*Itens do pedido:*",
    ...items.map(
      (item, idx) =>
        `${idx + 1}. ${item.name} (${item.variant}) · SKU ${item.sku}\n   ${item.quantity}x ${formatBRL(item.price)} = *${formatBRL(item.price * item.quantity)}*`,
    ),
    "",
    `*Total de peças:* ${totalUnits}`,
    `*Subtotal estimado:* ${formatBRL(subtotal)}`,
    ...(promo
      ? [
          `*Cupom ${promo.code}:* -${formatBRL(promo.discount)}`,
          `*Total com cupom:* ${formatBRL(Math.round((subtotal - promo.discount) * 100) / 100)} (desconto confirmado no atendimento)`,
        ]
      : []),
    meetsMinimum
      ? `Condição atacado atingida (mínimo ${formatBRL(store.wholesaleMinOrder)})`
      : `Pedido abaixo do mínimo de atacado (${formatBRL(store.wholesaleMinOrder)}), confirmar condição no atendimento`,
    "",
    "*Dados do cliente:*",
    `• Nome: ${customer.name.trim()}`,
    `• WhatsApp: ${customer.phone.trim()}`,
    customer.city.trim() ? `• Cidade/Bairro: ${customer.city.trim()}` : "",
    customer.fulfillment !== "retirada" && customer.address?.trim() ? `• Endereço: ${customer.address.trim()}` : "",
    `• Recebimento: ${fulfillmentLabel(customer.fulfillment, store, delivery)}`,
    `• Pagamento preferido: ${customer.payment}`,
    customer.notes.trim() ? `• Observações: ${customer.notes.trim()}` : "",
  ].filter(Boolean);

  return lines.join("\n");
}

export function buildWhatsAppUrl(message: string, store: StoreInfo): string {
  return `https://wa.me/${store.whatsappDigits}?text=${encodeURIComponent(message)}`;
}

export function buildProductQuestionUrl(store: StoreInfo, productName: string, sku: string): string {
  const text = `Olá, ${store.name}! Tenho interesse no produto *${productName}* (SKU ${sku}) que vi no site. Pode me confirmar disponibilidade e condição no atacado?`;
  return buildWhatsAppUrl(text, store);
}

export function buildGeneralWhatsAppUrl(store: StoreInfo): string {
  const text = `Olá, ${store.name}! Vim pelo site e gostaria de tirar uma dúvida sobre compras no atacado.`;
  return buildWhatsAppUrl(text, store);
}
