export function PageHeader({
  title,
  description,
  action,
  eyebrow,
}: {
  title: string
  description?: string
  action?: React.ReactNode
  eyebrow?: string
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <span className="section-kicker mb-3">{eyebrow}</span>}
        <h1 className="font-display text-3xl font-bold text-[var(--text)] sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-[0.98rem] text-[var(--muted)]">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}
