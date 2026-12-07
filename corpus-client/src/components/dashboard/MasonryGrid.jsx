import { useEffect, useRef } from 'react'
import { AnimatePresence } from 'framer-motion'
import ItemCard from './ItemCard.jsx'
import SavingCard from './SavingCard.jsx'
import { useWindowSize } from '../../hooks/useWindowSize.js'

// Same breakpoints as before (Tailwind sm / lg / xl)
const columnsFor = width => (width >= 1280 ? 5 : width >= 1024 ? 4 : width >= 640 ? 3 : 2)

const SAVING = Symbol('saving')

export default function MasonryGrid({ items, onCardClick, onDelete, onLoadMore, hasMore, isLoading, isSaving }) {
  const sentinelRef = useRef(null)
  const columnCount = columnsFor(useWindowSize().width)

  useEffect(() => {
    if (!sentinelRef.current || !hasMore) return
    const observer = new IntersectionObserver(
      entries => { if (entries[0].isIntersecting && !isLoading) onLoadMore() },
      { rootMargin: '400px' }
    )
    observer.observe(sentinelRef.current)
    return () => observer.disconnect()
  }, [hasMore, isLoading, onLoadMore])

  if (!items.length && !isLoading && !isSaving) {
    return (
      <div className="py-24 text-center">
        <p className="font-serif text-[20px] mb-2">Nothing here yet.</p>
        <p className="text-[14px] text-muted">Save your first link, note, or image to begin your archive.</p>
      </div>
    )
  }

  const cells = isSaving ? [SAVING, ...items] : items

  return (
    <div>
      {/* Masonry: each column stacks its cards tightly, so short cards leave no gaps.
          Cards are dealt left → right (1st, 2nd, 3rd… column), so newest stay on top. */}
      <div className="flex gap-4 items-start">
        {Array.from({ length: columnCount }, (_, col) => (
          <div key={col} className="flex-1 min-w-0 flex flex-col gap-4">
            <AnimatePresence mode="popLayout">
              {cells.filter((_, i) => i % columnCount === col).map(cell =>
                cell === SAVING
                  ? <SavingCard key="saving-card-placeholder" />
                  : <ItemCard key={cell._id} item={cell} onClick={onCardClick} onDelete={onDelete} />
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
      {isLoading && (
        <div className="flex justify-center py-8">
          <span className="font-mono text-[11px] text-muted uppercase tracking-wider">loading…</span>
        </div>
      )}
      <div ref={sentinelRef} className="h-1"/>
    </div>
  )
}
