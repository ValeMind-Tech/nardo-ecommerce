"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { headers } from "next/headers";
import { authenticate, checkCurrentPassword } from "@/lib/admin-security";
import {
  adminConfigured,
  createSession,
  destroySession,
  deviceContext,
  ensureAdminUser,
  requireAdminAction,
  revokeOtherSessions,
} from "@/lib/auth";
import { clientIp } from "@/lib/client-ip";
import type { Campaign, Category, Product, Promo, OpeningHours } from "@/lib/catalog-types";
import { hashPassword } from "@/lib/password";
import {
  deleteCampaign,
  deleteCategory,
  deleteProduct,
  deletePromo,
  deleteReel,
  findOrderById,
  findProductById,
  findReelById,
  insertCategory,
  insertProduct,
  isCampaignPhotoInUse,
  isProductImageInUse,
  isReelMediaInUse,
  listCampaigns,
  listCampaignsWithMeta,
  listCategories,
  listPromosWithStatus,
  listReels,
  nextProductId,
  productSlugExists,
  readSettings,
  recordPaymentEvent,
  reorderProducts,
  updateAdminUserPassword,
  updateCategory,
  updateOrderPayment,
  updateProduct,
  upsertCampaign,
  upsertPromo,
  upsertReel,
  updateOrderStatus,
  writeAppearance,
  writePayments,
  writeSettings,
  writeStorefront,
} from "@/lib/db";
import { getMercadoPagoConfig, isMercadoPagoConfigured } from "@/lib/payments/config";
import { MAX_ITEM_QTY } from "@/lib/cart";
import { parseBrNumber } from "@/lib/number-br";
import { cancelMercadoPagoPayment, refundMercadoPagoPayment, testMercadoPagoConnection } from "@/lib/payments/mercadopago";
import { applyMercadoPagoPayment } from "@/lib/payments/service";
import { removeImageUpload, removeUpload, saveImage, uploadExists } from "@/lib/uploads";
import { isVideoUploadPath } from "@/lib/video-files";

export type ActionState = { error?: string; success?: string } | null;

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const number = (form: FormData, key: string) => parseBrNumber(text(form, key));
const amount = (message: string) => z.number({ error: message });
const checked = (form: FormData, key: string) => form.get(key) === "on" || form.get(key) === "true";
const fileOf = (form: FormData, key: string): File | null => {
  const value = form.get(key);
  return value instanceof File && value.size > 0 ? value : null;
};
const lines = (form: FormData, key: string) =>
  text(form, key)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

function refresh() {
  revalidatePath("/", "layout");
  for (const path of ["/", "/catalogo", "/videos", "/checkout", "/lista"]) revalidatePath(path);
}

function fail(error: unknown): ActionState {
  if (error instanceof Error) {
    if (error.message.includes("products.sku")) return { error: "Já existe um produto com esse SKU. Use outro código." };
    if (error.message.includes("UNIQUE constraint")) return { error: "Já existe um cadastro com esses dados." };
    return { error: error.message };
  }
  return { error: "Não foi possível salvar. Tente novamente." };
}

/* ---------- Acesso ---------- */

export async function loginAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  ensureAdminUser();
  if (!adminConfigured()) {
    return {
      error: "O painel ainda não está configurado. Defina ADMIN_USERNAME, ADMIN_PASSWORD e ADMIN_SECRET no servidor.",
    };
  }
  const username = String(form.get("username") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!username || !password) return { error: "Informe usuário e senha." };
  const result = authenticate(username, password, clientIp(await headers()), Date.now(), await deviceContext());
  if (!result.ok) {
    return {
      error: result.blocked
        ? "Muitas tentativas. Aguarde um pouco e tente de novo."
        : "Usuário ou senha incorretos.",
    };
  }
  await createSession(result.user.id);
  redirect("/admin");
}

export async function logoutAction() {
  await destroySession();
  redirect("/admin/login");
}

export async function changePasswordAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireAdminAction();
  const current = String(form.get("currentPassword") ?? "");
  const next = String(form.get("newPassword") ?? "");
  const confirmation = String(form.get("confirmPassword") ?? "");

  const check = checkCurrentPassword(user.id, current);
  if (check === "blocked") return { error: "Muitas tentativas. Aguarde um pouco e tente de novo." };
  if (check === "wrong") return { error: "A senha atual está incorreta." };
  if (next.length < 8) return { error: "A nova senha precisa ter pelo menos 8 caracteres." };
  if (next.length > 128) return { error: "A nova senha é longa demais." };
  if (next === current) return { error: "Escolha uma senha diferente da atual." };
  if (next !== confirmation) return { error: "A confirmação não confere com a nova senha." };

  updateAdminUserPassword(user.id, hashPassword(next));
  await revokeOtherSessions(user.id);
  redirect("/admin/conta?salvo=1");
}

/* ---------- Produtos ---------- */

const UPLOADED_IMAGE_PATH = (folder: string) =>
  new RegExp(`^/media/${folder}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.webp$`);
const UPLOADED_PRODUCT_IMAGE = UPLOADED_IMAGE_PATH("products");
const UPLOADED_CAMPAIGN_PHOTO = UPLOADED_IMAGE_PATH("campaigns");

/** Remove a foto antiga de produto só se for um arquivo enviado pelo painel e nenhum produto usar mais. */
async function removeUnusedProductImage(publicPath: string): Promise<void> {
  if (!UPLOADED_PRODUCT_IMAGE.test(publicPath) || isProductImageInUse(publicPath)) return;
  try {
    await removeImageUpload(publicPath);
  } catch {
    // Falha ao limpar a foto antiga não pode impedir o salvamento ou a exclusão do produto.
  }
}

/** Remove a foto antiga de campanha só se for um arquivo enviado pelo painel e nenhuma campanha usar mais. */
async function removeUnusedCampaignPhoto(publicPath: string): Promise<void> {
  if (!UPLOADED_CAMPAIGN_PHOTO.test(publicPath) || isCampaignPhotoInUse(publicPath)) return;
  try {
    await removeImageUpload(publicPath);
  } catch {
    // Falha ao limpar a foto antiga não pode impedir o salvamento ou a exclusão da campanha.
  }
}

const productFields = z.object({
  id: z.string().optional(),
  name: z.string().min(2, "Informe o nome do produto."),
  slug: z.string().regex(/^[a-z0-9-]+$/, "O endereço deve usar apenas letras minúsculas, números e hífen."),
  sku: z.string().min(1, "Informe o SKU."),
  categorySlug: z.string().min(1, "Escolha uma categoria."),
  price: amount("Informe um preço válido, como 29,90 ou 1.500,00.").min(0.01, "O preço deve ser maior que zero."),
  compareAtPrice: amount("Informe um preço de varejo válido, como 49,90, ou deixe vazio.").optional(),
  unitLabel: z.string().min(1, "Informe a unidade de venda."),
  minSuggestedQty: amount("A compra sugerida deve ser um número inteiro, como 3.")
    .int("A compra sugerida deve ser um número inteiro, como 3.")
    .min(1, "A compra sugerida deve ser de pelo menos 1 unidade.")
    .max(MAX_ITEM_QTY, `A compra sugerida vai até ${MAX_ITEM_QTY} unidades.`)
    .optional(),
  badge: z.enum(["", "Mais Vendido", "Oferta", "Novidade"]),
  shortDescription: z.string().min(1, "Escreva a descrição curta."),
  description: z.string().min(1, "Escreva a descrição completa."),
  variants: z.array(z.string().max(80, "Cada opção de compra pode ter até 80 letras.")).min(1, "Inclua ao menos uma opção de compra."),
});

const PRODUCT_CHANGED =
  "Este produto foi alterado em outra aba. Abra o produto de novo para ver a versão atual antes de salvar.";

export async function productAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdminAction();
  let saved = "";
  try {
    const id = text(form, "id");
    const existing = id ? findProductById(id) : undefined;
    if (id && !existing) return { error: "Produto não encontrado. Atualize a página e tente de novo." };
    // Uma aba antiga não pode desfazer preço, estoque ou foto alterados depois que ela foi aberta.
    if (existing && text(form, "opened") !== JSON.stringify(existing)) {
      return { error: PRODUCT_CHANGED };
    }
    const parsed = productFields.safeParse({
      id: id || undefined,
      name: text(form, "name"),
      slug: slugify(text(form, "slug") || text(form, "name")),
      sku: text(form, "sku"),
      categorySlug: text(form, "categorySlug"),
      price: number(form, "price"),
      compareAtPrice: number(form, "compareAtPrice"),
      unitLabel: text(form, "unitLabel"),
      minSuggestedQty: number(form, "minSuggestedQty"),
      badge: text(form, "badge"),
      shortDescription: text(form, "shortDescription"),
      description: text(form, "description"),
      variants: lines(form, "variants"),
    });
    if (!parsed.success) return { error: parsed.error.issues[0].message };
    const data = parsed.data;
    if (data.compareAtPrice !== undefined && data.compareAtPrice <= data.price) {
      return { error: "O preço de varejo (riscado) precisa ser maior que o preço de venda. Deixe vazio se não houver desconto." };
    }
    if (productSlugExists(data.slug, id || undefined)) return { error: "Já existe um produto com esse endereço." };
    if (!listCategories().some((category) => category.slug === data.categorySlug)) {
      return { error: "Escolha uma categoria válida para o produto." };
    }

    // Na edição vale a foto do banco: outra aba pode ter trocado a foto depois que esta foi aberta.
    const currentImage = existing?.image ?? "";
    const imageFile = fileOf(form, "imageFile");
    if (!imageFile && !currentImage) return { error: "Envie a foto principal do produto." };
    const newImage = imageFile ? await saveImage(imageFile, "products", 1200) : "";
    const image = newImage || currentImage;

    const product: Product = {
      id: id || nextProductId(),
      slug: data.slug,
      sku: data.sku,
      name: data.name,
      categorySlug: data.categorySlug,
      price: Math.round(data.price * 100) / 100,
      compareAtPrice: data.compareAtPrice ? Math.round(data.compareAtPrice * 100) / 100 : undefined,
      unitLabel: data.unitLabel,
      minSuggestedQty: data.minSuggestedQty,
      image,
      badge: data.badge || undefined,
      featured: checked(form, "featured"),
      inStock: checked(form, "inStock"),
      shortDescription: data.shortDescription,
      description: data.description,
      specs: lines(form, "specs"),
      variants: data.variants,
    };

    try {
      // Preparar a foto demora: confere de novo, sem nenhuma espera entre a conferência e a gravação.
      if (id && text(form, "opened") !== JSON.stringify(findProductById(id))) throw new Error(PRODUCT_CHANGED);
      if (id) updateProduct(id, product);
      else insertProduct(product);
    } catch (error) {
      // Não deixa a imagem recém-enviada órfã se o cadastro falhar (ex.: SKU repetido).
      if (newImage) await removeImageUpload(newImage).catch(() => {});
      throw error;
    }
    if (newImage && currentImage && currentImage !== image) {
      await removeUnusedProductImage(currentImage);
    }
    saved = product.name;
  } catch (error) {
    return fail(error);
  }
  refresh();
  redirect(`/admin/produtos?salvo=${encodeURIComponent(saved)}`);
}

export async function deleteProductAction(form: FormData) {
  await requireAdminAction();
  const id = text(form, "id");
  const product = id ? findProductById(id) : undefined;
  // O banco apaga junto as campanhas e os vídeos do produto; os arquivos deles saem aqui.
  const campaigns = listCampaigns().filter((campaign) => campaign.productId === id);
  const reels = listReels().filter((reel) => reel.productId === id);
  if (id) deleteProduct(id);
  if (product) await removeUnusedProductImage(product.image);
  for (const campaign of campaigns) await removeUnusedCampaignPhoto(campaign.photo);
  for (const reel of reels) {
    await removeOldReelFile(reel.src, false);
    await removeOldReelFile(reel.poster, true);
  }
  refresh();
  redirect("/admin/produtos?excluido=1");
}

const reorderProductsSchema = z.array(z.string().min(1)).min(1).max(5000);

/** Salva a ordem de prioridade definida pelos blocos arrastáveis do painel. */
export async function reorderProductsAction(ids: string[]): Promise<{ ok: boolean; error?: string }> {
  await requireAdminAction();
  const parsed = reorderProductsSchema.safeParse(ids);
  if (!parsed.success || new Set(parsed.data).size !== parsed.data.length) {
    return { ok: false, error: "Lista de ordem inválida." };
  }
  try {
    reorderProducts(parsed.data);
    refresh();
    return { ok: true };
  } catch {
    return { ok: false, error: "Não foi possível salvar a ordem. Tente novamente." };
  }
}

export async function duplicateProductAction(form: FormData) {
  await requireAdminAction();
  const source = findProductById(text(form, "id"));
  if (!source) redirect("/admin/produtos");
  const id = nextProductId();
  const suffix = id.replace(/^nv-/, "");
  // Mesmo limite do slugify: um endereço maior seria cortado ao editar e bateria com o do original.
  const slug = `${source.slug.slice(0, 79 - suffix.length)}-${suffix}`;
  const copy: Product = {
    ...source,
    id,
    slug,
    sku: `${source.sku}-${suffix}`,
    name: `${source.name} (cópia)`,
  };
  insertProduct(copy);
  refresh();
  redirect("/admin/produtos?copiado=1");
}

/* ---------- Categorias ---------- */

const categoryFields = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/, "O endereço deve usar apenas letras minúsculas, números e hífen."),
  name: z.string().min(2, "Informe o nome da categoria."),
  shortName: z.string().min(1, "Informe o nome curto."),
  description: z.string().min(1, "Escreva a descrição."),
  icon: z.enum(["smartphone", "sparkles", "speaker", "droplets", "baby", "palette", "wrench", "cup"]),
  parentSlug: z.string().optional(),
});

export async function categoryAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdminAction();
  let saved = "";
  try {
    const original = text(form, "originalSlug");
    const parentSlug = text(form, "parentSlug");
    const categories = listCategories();
    const parsed = categoryFields.safeParse({
      slug: original || slugify(text(form, "slug") || text(form, "name")),
      name: text(form, "name"),
      shortName: text(form, "shortName"),
      description: text(form, "description"),
      icon: text(form, "icon"),
      parentSlug: parentSlug || undefined,
    });
    if (!parsed.success) return { error: parsed.error.issues[0].message };
    const data = parsed.data;
    if (original && data.slug !== original) {
      return { error: "O endereço de uma categoria existente não pode ser alterado. Crie outra categoria." };
    }
    if (!original && categories.some((item) => item.slug === data.slug)) {
      return { error: "Já existe uma categoria com esse endereço." };
    }
    const category: Category = {
      slug: data.slug,
      name: data.name,
      shortName: data.shortName,
      description: data.description,
      icon: data.icon,
    };
    if (data.parentSlug) {
      const parent = categories.find((item) => item.slug === data.parentSlug);
      if (!parent) return { error: "Escolha uma categoria principal válida como pai." };
      if (parent.slug === data.slug) return { error: "Uma categoria não pode ser subcategoria dela mesma." };
      if (parent.parentSlug) return { error: "Só existe um nível de subcategoria: escolha uma categoria principal." };
      if (original && categories.some((item) => item.parentSlug === original)) {
        return { error: "Esta categoria tem subcategorias. Exclua ou mova as subcategorias antes de transformá-la em subcategoria." };
      }
      category.parentSlug = parent.slug;
    }
    if (original) updateCategory(original, category);
    else insertCategory(category);
    saved = category.name;
  } catch (error) {
    return fail(error);
  }
  refresh();
  redirect(`/admin/categorias?salvo=${encodeURIComponent(saved)}`);
}

export async function deleteCategoryAction(form: FormData) {
  await requireAdminAction();
  const slug = text(form, "slug");
  try {
    if (slug) deleteCategory(slug);
  } catch (error) {
    const reason = error instanceof Error && error.message === "CATEGORY_HAS_CHILDREN" ? "subcategorias" : "produtos";
    redirect(`/admin/categorias?erro=${reason}`);
  }
  refresh();
  redirect("/admin/categorias?excluida=1");
}

/* ---------- Cupons ---------- */

const promoFields = z.object({
  code: z.string().min(2, "Informe o código do cupom.").max(30, "O código do cupom pode ter até 30 letras."),
  label: z.string().min(2, "Escreva a descrição do cupom."),
  kind: z.enum(["percent", "fixed"]),
  value: amount("Informe um desconto válido, como 10 ou 20,00.").min(0.01, "O desconto deve ser maior que zero."),
  minSubtotal: amount("Informe um pedido mínimo válido, como 300,00, ou deixe vazio.").min(0).optional(),
});

export async function promoAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdminAction();
  let saved = "";
  try {
    const parsed = promoFields.safeParse({
      code: text(form, "code").toUpperCase().replace(/\s+/g, ""),
      label: text(form, "label"),
      kind: text(form, "kind"),
      value: number(form, "value"),
      minSubtotal: number(form, "minSubtotal"),
    });
    if (!parsed.success) return { error: parsed.error.issues[0].message };
    const data = parsed.data;
    if (data.kind === "percent" && data.value > 100) return { error: "O desconto em porcentagem vai até 100." };
    const original = text(form, "originalCode").toUpperCase();
    if (original !== data.code && listPromosWithStatus().some((item) => item.promo.code === data.code)) {
      return { error: `Já existe um cupom com o código ${data.code}. Edite o cupom existente ou use outro código.` };
    }
    const promo: Promo =
      data.kind === "percent"
        ? {
            code: data.code,
            label: data.label,
            kind: "percent",
            percent: data.value,
            ...(data.minSubtotal ? { minSubtotal: data.minSubtotal } : {}),
          }
        : {
            code: data.code,
            label: data.label,
            kind: "fixed",
            amount: Math.round(data.value * 100) / 100,
            ...(data.minSubtotal ? { minSubtotal: data.minSubtotal } : {}),
          };
    upsertPromo(promo, checked(form, "active"));
    if (original && original !== promo.code) deletePromo(original);
    saved = promo.code;
  } catch (error) {
    return fail(error);
  }
  refresh();
  redirect(`/admin/cupons?salvo=${encodeURIComponent(saved)}`);
}

export async function deletePromoAction(form: FormData) {
  await requireAdminAction();
  const code = text(form, "code");
  if (code) deletePromo(code);
  refresh();
  redirect("/admin/cupons?excluido=1");
}

/* ---------- Campanhas ---------- */

const campaignFields = z.object({
  id: z.string().optional(),
  productId: z.string().min(1, "Escolha o produto da campanha."),
  title: z.string().min(2, "Informe o título."),
  line: z.string().min(2, "Informe a linha de apoio."),
  sortOrder: amount("A ordem deve ser um número inteiro, como 1.")
    .int("A ordem deve ser um número inteiro, como 1.")
    .min(0)
    .optional(),
});

export async function campaignAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdminAction();
  let saved = "";
  try {
    const id = text(form, "id");
    const existing = id ? listCampaignsWithMeta().find((item) => item.campaign.id === id)?.campaign : undefined;
    if (id && !existing) return { error: "Campanha não encontrada. Atualize a página e tente de novo." };
    const parsed = campaignFields.safeParse({
      id: id || undefined,
      productId: text(form, "productId"),
      title: text(form, "title"),
      line: text(form, "line"),
      sortOrder: number(form, "sortOrder"),
    });
    if (!parsed.success) return { error: parsed.error.issues[0].message };
    const data = parsed.data;
    const currentPhoto = existing?.photo ?? "";
    const photoFile = fileOf(form, "photoFile");
    if (!photoFile && !currentPhoto) return { error: "Envie a foto da campanha." };
    const newPhoto = photoFile ? await saveImage(photoFile, "campaigns", 1920) : "";
    const photo = newPhoto || currentPhoto;
    const videos = form.getAll("videos").map(String).filter(Boolean);
    const campaign: Campaign = {
      id: id || `camp-${slugify(data.title)}-${Date.now().toString(36)}`,
      productId: data.productId,
      photo,
      title: data.title,
      line: data.line,
      ...(videos.length ? { videos } : {}),
    };
    const order = data.sortOrder ?? listCampaigns().length;
    try {
      upsertCampaign(campaign, order, checked(form, "active"));
    } catch (error) {
      if (newPhoto) await removeImageUpload(newPhoto).catch(() => {});
      throw error;
    }
    if (newPhoto && currentPhoto && currentPhoto !== photo) {
      await removeUnusedCampaignPhoto(currentPhoto);
    }
    saved = campaign.title;
  } catch (error) {
    return fail(error);
  }
  refresh();
  redirect(`/admin/campanhas?salvo=${encodeURIComponent(saved)}`);
}

export async function deleteCampaignAction(form: FormData) {
  await requireAdminAction();
  const id = text(form, "id");
  const campaign = id ? listCampaignsWithMeta().find((item) => item.campaign.id === id)?.campaign : undefined;
  if (id) deleteCampaign(id);
  if (campaign) await removeUnusedCampaignPhoto(campaign.photo);
  refresh();
  redirect("/admin/campanhas?excluida=1");
}

/* ---------- Vídeos ---------- */

async function removeOldReelFile(publicPath: string, image: boolean): Promise<void> {
  if (!publicPath || isReelMediaInUse(publicPath)) return;
  try {
    if (image) await removeImageUpload(publicPath);
    else await removeUpload(publicPath);
  } catch {
    // Falha ao limpar um arquivo antigo não pode impedir o salvamento do vídeo.
  }
}

export async function reelAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdminAction();
  try {
    const id = text(form, "id");
    const existing = id ? findReelById(id) : undefined;
    if (id && !existing) return { error: "Vídeo não encontrado. Atualize a página e tente de novo." };
    const productId = text(form, "productId");
    if (!productId) return { error: "Escolha o produto do vídeo." };
    if (!findProductById(productId)) return { error: "Escolha um produto válido para o vídeo." };

    const uploadedVideo = text(form, "uploadedVideo");
    let src: string;
    if (uploadedVideo) {
      if (!isVideoUploadPath(uploadedVideo) || !(await uploadExists(uploadedVideo))) {
        return { error: "O vídeo enviado não foi encontrado. Envie o arquivo novamente." };
      }
      src = uploadedVideo;
    } else if (existing) {
      src = existing.src;
    } else {
      return { error: "Envie o vídeo." };
    }

    const posterFile = fileOf(form, "posterFile");
    let poster: string;
    let newPoster = "";
    if (posterFile) {
      poster = await saveImage(posterFile, "videos", 1080);
      newPoster = poster;
    } else if (existing) {
      poster = existing.poster;
    } else {
      return { error: "Envie a capa do vídeo." };
    }

    const reelId = existing?.id ?? (id || `reel-${productId}-${Date.now().toString(36)}`);
    const rawDuration = number(form, "durationSec");
    const duration = Math.min(3600, Math.max(1, Math.round(rawDuration && Number.isFinite(rawDuration) ? rawDuration : 6)));
    try {
      upsertReel({ id: reelId, productId, src, poster, durationSec: duration, active: checked(form, "active") });
    } catch (error) {
      if (newPoster) await removeImageUpload(newPoster).catch(() => {});
      throw error;
    }
    if (existing) {
      if (existing.src !== src) await removeOldReelFile(existing.src, false);
      if (existing.poster !== poster) await removeOldReelFile(existing.poster, true);
    }
  } catch (error) {
    return fail(error);
  }
  refresh();
  redirect("/admin/videos?salvo=1");
}

export async function deleteReelAction(form: FormData) {
  await requireAdminAction();
  const id = text(form, "id");
  const existing = id ? findReelById(id) : undefined;
  if (id) deleteReel(id);
  if (existing) {
    await removeOldReelFile(existing.src, false);
    await removeOldReelFile(existing.poster, true);
  }
  refresh();
  redirect("/admin/videos?excluido=1");
}

/* ---------- Pedidos ---------- */

export async function orderStatusAction(form: FormData) {
  await requireAdminAction();
  const id = text(form, "id");
  const status = text(form, "status");

  if (id && status === "cancelado") {
    const order = findOrderById(id);
    if (order?.paymentStatus === "pago") {
      revalidatePath("/admin");
      revalidatePath("/admin/pedidos");
      redirect(
        `/admin/pedidos?erro=${encodeURIComponent(
          "Este pedido tem pagamento aprovado no Mercado Pago. Estorne o pagamento antes de cancelar o pedido.",
        )}`,
      );
    }
    // Cancela também o pagamento pendente no Mercado Pago, para o cliente não pagar um pedido cancelado.
    if (order && (order.paymentStatus === "pendente" || order.paymentStatus === "em_analise") && order.mpPaymentId) {
      const config = getMercadoPagoConfig();
      if (isMercadoPagoConfigured(config)) {
        try {
          const payment = await cancelMercadoPagoPayment(order.mpPaymentId, config);
          applyMercadoPagoPayment(order, payment, { source: "admin", eventType: "cancelamento" });
        } catch (error) {
          recordPaymentEvent({
            orderId: order.id,
            mpPaymentId: order.mpPaymentId,
            eventType: "cancelamento",
            outcome: "erro",
            message: error instanceof Error ? error.message : "Erro ao cancelar o pagamento pendente no Mercado Pago.",
          });
        }
      }
    }
  }

  if (id && (status === "novo" || status === "concluido" || status === "cancelado")) {
    updateOrderStatus(id, status);
  }
  revalidatePath("/admin");
  revalidatePath("/admin/pedidos");
  revalidatePath("/admin/pagamentos");
  redirect(`/admin/pedidos?atualizado=1${status === "cancelado" ? "&status=cancelado" : ""}`);
}

/** Estorna no Mercado Pago o pagamento inteiro de um pedido aprovado. */
export async function refundOrderPaymentAction(form: FormData) {
  await requireAdminAction();
  const id = text(form, "id");
  const order = id ? findOrderById(id) : undefined;
  if (!order) {
    redirect(`/admin/pedidos?erro=${encodeURIComponent("Pedido não encontrado.")}`);
  }
  if (order.paymentStatus !== "pago" || !order.mpPaymentId) {
    redirect(
      `/admin/pedidos?erro=${encodeURIComponent("Só é possível estornar pedidos com pagamento aprovado no Mercado Pago.")}`,
    );
  }
  const config = getMercadoPagoConfig();
  if (!isMercadoPagoConfigured(config)) {
    redirect(`/admin/pedidos?erro=${encodeURIComponent("Mercado Pago não está configurado neste servidor.")}`);
  }

  let refund: { id: string; status: string } | null = null;
  let failure = "";
  try {
    refund = await refundMercadoPagoPayment(order.mpPaymentId, config);
  } catch (error) {
    failure = error instanceof Error ? error.message : "Erro ao estornar no Mercado Pago.";
  }
  if (failure || !refund) {
    const message = failure || "Erro ao estornar no Mercado Pago.";
    recordPaymentEvent({
      orderId: order.id,
      mpPaymentId: order.mpPaymentId,
      eventType: "estorno-admin",
      mpStatus: "refund_error",
      outcome: "erro",
      message,
    });
    revalidatePath("/admin/pedidos");
    revalidatePath("/admin/pagamentos");
    redirect(`/admin/pedidos?erro=${encodeURIComponent(message)}`);
  }

  const done = !refund.status || refund.status === "approved";
  updateOrderPayment(order.id, {
    paymentStatus: done ? "estornado" : "em_analise",
    paymentDetail: done ? "refunded" : "refund_pending",
  });
  recordPaymentEvent({
    orderId: order.id,
    mpPaymentId: order.mpPaymentId,
    eventType: "estorno-admin",
    mpStatus: done ? "refunded" : "refund_pending",
    mpStatusDetail: refund.status,
    amount: order.total,
    outcome: "atualizado",
    message: `Estorno solicitado no painel${refund.id ? ` (estorno ${refund.id})` : ""}.`,
  });
  revalidatePath("/admin");
  revalidatePath("/admin/pedidos");
  revalidatePath("/admin/pagamentos");
  redirect(`/admin/pedidos?estorno=${done ? "1" : "pendente"}`);
}

/* ---------- Pagamentos (Mercado Pago) ---------- */

export async function paymentsSettingsAction(form: FormData) {
  await requireAdminAction();
  writePayments({ onlineEnabled: checked(form, "onlineEnabled") });
  refresh();
  revalidatePath("/admin/pagamentos");
  redirect("/admin/pagamentos?salvo=1");
}

/** Testa o Access Token consultando a conta do Mercado Pago. */
export async function testPaymentsAction() {
  await requireAdminAction();
  const config = getMercadoPagoConfig();
  let destination = `/admin/pagamentos?teste=erro&msg=${encodeURIComponent("Credenciais do Mercado Pago não configuradas.")}`;
  if (isMercadoPagoConfigured(config)) {
    try {
      const account = await testMercadoPagoConnection(config);
      const name = account.nickname || account.email || "conta conectada";
      destination = `/admin/pagamentos?teste=ok&conta=${encodeURIComponent(name)}`;
    } catch (error) {
      destination = `/admin/pagamentos?teste=erro&msg=${encodeURIComponent(
        error instanceof Error ? error.message : "Falha ao consultar o Mercado Pago.",
      )}`;
    }
  }
  revalidatePath("/admin/pagamentos");
  redirect(destination);
}

/* ---------- Vitrine ---------- */

export async function storefrontAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdminAction();
  try {
    const dealProductId = text(form, "dealProductId");
    if (dealProductId && !findProductById(dealProductId)) {
      return { error: "Escolha um produto válido para a oferta do dia." };
    }
    if (text(form, "mode") === "fixa" && !dealProductId) return { error: "Escolha o produto da oferta do dia." };
    writeStorefront({ dealProductId: dealProductId || undefined });
  } catch (error) {
    return fail(error);
  }
  refresh();
  redirect("/admin/vitrine?salvo=1");
}

/* ---------- Aparência ---------- */

const appearanceFields = z.object({
  mode: z.enum(["default", "custom"]),
  background: z.string(),
});

export async function appearanceAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdminAction();
  try {
    const parsed = appearanceFields.safeParse({
      mode: text(form, "mode"),
      background: text(form, "background").toLowerCase(),
    });
    if (!parsed.success) return { error: "Escolha entre o fundo padrão e uma cor personalizada." };
    if (parsed.data.mode === "custom") {
      if (!/^#[0-9a-f]{6}$/.test(parsed.data.background)) {
        return { error: "Informe uma cor válida em hexadecimal, como #f4f0ff." };
      }
      writeAppearance({ background: parsed.data.background });
    } else {
      writeAppearance({});
    }
  } catch (error) {
    return fail(error);
  }
  refresh();
  redirect("/admin/aparencia?salvo=1");
}

/* ---------- Ajustes ---------- */

const settingsFields = z.object({
  name: z.string().min(2, "Informe o nome da loja."),
  shortName: z.string().min(1, "Informe o nome curto."),
  tagline: z.string().min(1, "Informe a frase da loja."),
  city: z.string().min(2, "Informe a cidade."),
  address: z.string().min(2, "Informe o endereço."),
  addressShort: z.string().min(2, "Informe o endereço curto."),
  landmark: z.string().min(1, "Informe a referência."),
  mapsUrl: z.string().url("Informe um link válido do Google Maps."),
  whatsappDigits: z.string().regex(/^\d{12,13}$/, "WhatsApp deve ter DDI + DDD + número, só dígitos."),
  whatsappDisplay: z.string().min(8, "Informe o WhatsApp como aparece no site."),
  secondaryPhone: z.string().min(8, "Informe o telefone alternativo."),
  instagramHandle: z.string().min(2, "Informe o Instagram."),
  instagramUrl: z.string().url("Informe um link válido do Instagram."),
  wholesaleMinOrder: amount("Informe um pedido mínimo válido, como 150,00.").min(0, "O mínimo não pode ser negativo."),
  deliveryNote: z.string().min(2, "Informe a observação de entrega."),
  deliveryCities: z.string().min(2, "Informe as cidades atendidas."),
  shippingNote: z.string().min(2, "Informe a observação de envio."),
  pickupNote: z.string().min(2, "Informe a observação de retirada."),
});

export async function settingsAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  await requireAdminAction();
  try {
    const parsed = settingsFields.safeParse({
      name: text(form, "name"),
      shortName: text(form, "shortName"),
      tagline: text(form, "tagline"),
      city: text(form, "city"),
      address: text(form, "address"),
      addressShort: text(form, "addressShort"),
      landmark: text(form, "landmark"),
      mapsUrl: text(form, "mapsUrl"),
      whatsappDigits: text(form, "whatsappDigits").replace(/\D/g, ""),
      whatsappDisplay: text(form, "whatsappDisplay"),
      secondaryPhone: text(form, "secondaryPhone"),
      instagramHandle: text(form, "instagramHandle"),
      instagramUrl: text(form, "instagramUrl"),
      wholesaleMinOrder: number(form, "wholesaleMinOrder"),
      deliveryNote: text(form, "deliveryNote"),
      deliveryCities: text(form, "deliveryCities"),
      shippingNote: text(form, "shippingNote"),
      pickupNote: text(form, "pickupNote"),
    });
    if (!parsed.success) return { error: parsed.error.issues[0].message };
    const data = parsed.data;
    const current = readSettings();
    const hours: OpeningHours[] = Array.from({ length: 7 }, (_, day) => ({
      open: Math.min(23, Math.max(0, Math.round(number(form, `open_${day}`) ?? current.hours[day].open))),
      close: Math.min(24, Math.max(1, Math.round(number(form, `close_${day}`) ?? current.hours[day].close))),
    }));
    if (hours.some((hour) => !(hour.close > hour.open))) {
      return { error: "O horário de fechamento precisa ser depois do horário de abertura." };
    }
    writeSettings({
      store: {
        name: data.name,
        shortName: data.shortName,
        tagline: data.tagline,
        city: data.city,
        address: data.address,
        addressShort: data.addressShort,
        landmark: data.landmark,
        mapsUrl: data.mapsUrl,
        whatsappDigits: data.whatsappDigits,
        whatsappDisplay: data.whatsappDisplay,
        secondaryPhone: data.secondaryPhone,
        instagramHandle: data.instagramHandle,
        instagramUrl: data.instagramUrl,
        wholesaleMinOrder: Math.round(data.wholesaleMinOrder * 100) / 100,
        deliveryNote: data.deliveryNote,
      },
      hours,
      delivery: {
        cities: data.deliveryCities.split(",").map((city) => city.trim()).filter(Boolean),
        pickupNote: data.pickupNote,
        shippingNote: data.shippingNote,
      },
    });
  } catch (error) {
    return fail(error);
  }
  refresh();
  redirect("/admin/ajustes?salvo=1");
}
