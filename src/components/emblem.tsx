/** The rabbit emblem: the logo. Its drawing is the symbol "emb" in index.html, the design reference's own. */
export function Emblem({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <use href="#emb" />
    </svg>
  )
}
