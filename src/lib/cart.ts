import type { Product } from "./catalog-types";
import type { CartItem } from "./whatsapp";

export const MAX_ITEM_QTY = 999;

/**
 * O carrinho fica salvo no aparelho e pode ter dias. Preço, nome e foto vêm sempre do catálogo atual;
 * o que saiu da loja, ficou sem estoque ou perdeu a opção escolhida sai do pedido.
 */
export function reconcileCart(stored: readonly CartItem[], products: readonly Product[]): { items: CartItem[]; unavailable: CartItem[] } {
  const byId = new Map(products.map((product) => [product.id, product]));
  const items: CartItem[] = [];
  const unavailable: CartItem[] = [];
  for (const line of stored) {
    const product = byId.get(line.productId);
    const variants = product?.variants.length ? product.variants : ["Padrão"];
    if (!product?.inStock || !variants.includes(line.variant)) {
      unavailable.push(line);
      continue;
    }
    const { slug, sku, name, price, image } = product;
    items.push({ ...line, quantity: Math.min(MAX_ITEM_QTY, line.quantity), slug, sku, name, price, image });
  }
  return { items, unavailable };
}
