import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '@/components/ui/Button'

export function Pagination({ page, hasPrev, hasNext, onPageChange }: { page: number; hasPrev: boolean; hasNext: boolean; onPageChange: (p: number) => void }) {
  if (!hasPrev && !hasNext) return null
  return (
    <div className="flex items-center justify-between gap-4 pt-8">
      <Button variant="outline" size="sm" disabled={!hasPrev} onClick={() => onPageChange(page - 1)}><ChevronLeft className="h-4 w-4" /> Previous</Button>
      <span className="inline-flex items-center rounded-full bg-[var(--surface-alt)] px-4 py-2 text-sm font-medium text-[var(--muted)]">Page {page}</span>
      <Button variant="outline" size="sm" disabled={!hasNext} onClick={() => onPageChange(page + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
    </div>
  )
}
