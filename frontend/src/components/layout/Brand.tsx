import { Link } from 'react-router-dom'

export function Brand({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex shrink-0 items-center gap-1.5 text-[var(--text)] no-underline" aria-label="Happetite home">
      <img src={`${import.meta.env.BASE_URL}happetite-mark.webp`} width="42" height="42" alt=""
        className="h-[42px] w-[42px] shrink-0 object-contain" />
      <span className="font-display text-[1.45rem] font-bold tracking-tight">Happetite</span>
    </Link>
  )
}
