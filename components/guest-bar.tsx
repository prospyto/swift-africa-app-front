import { Truck } from 'lucide-react'

/** Barre du haut d'un visiteur. Panier et connexion sont dans les onglets du bas. */
export function GuestBar() {
  return (
    <header className="sticky top-0 z-40 px-3 pt-3 md:px-6 md:pt-4">
      <div className="glass-strong mx-auto flex max-w-7xl items-center gap-2.5 rounded-3xl px-4 py-3 md:px-5">
        <div className="glass-cta flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <Truck className="size-5" />
        </div>
        <span className="text-lg font-bold tracking-tight">Swift Africa</span>
      </div>
    </header>
  )
}
