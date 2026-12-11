/**
 * Ícone de Explorar: bússola num círculo, cheio quando a página está ativa.
 * Cores da marca por padrão; em fundo azul, defina --explore-fill (círculo) e --explore-hole (agulha).
 */
export function ExploreIcon({ active = false, className = "h-7 w-7" }: { active?: boolean; className?: string }) {
  const fill = "var(--explore-fill, var(--color-cobalt-700))";
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      {active ? (
        <circle cx="16" cy="16" r="14" fill={fill} />
      ) : (
        <circle cx="16" cy="16" r="12.5" fill="none" stroke="currentColor" strokeWidth="2.5" />
      )}
      <path
        d="M20.6 11.4 17.9 18a1.7 1.7 0 0 1-.9.9l-6.6 2.7 2.7-6.6a1.7 1.7 0 0 1 .9-.9z"
        fill={active ? "var(--explore-hole, #ffffff)" : "currentColor"}
      />
      {active ? <circle cx="16" cy="16" r="1.4" fill={fill} /> : null}
    </svg>
  );
}
