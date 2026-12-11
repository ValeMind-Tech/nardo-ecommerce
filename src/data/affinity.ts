// Quem leva produtos de uma categoria costuma levar também das categorias listadas.
// Regra da loja, editada pelo lojista: não é estatística de venda.
export const CATEGORY_AFFINITY: Record<string, readonly string[]> = {
  "capas-peliculas": ["personalizadas", "eletronicos"],
  personalizadas: ["capas-peliculas"],
  eletronicos: ["capas-peliculas", "verao-utilidades"],
  "perfumes-arabes": ["make-beleza"],
  "make-beleza": ["perfumes-arabes"],
  brinquedos: ["verao-utilidades"],
  ferramentas: ["eletronicos"],
  "verao-utilidades": ["brinquedos", "ferramentas"],
};
