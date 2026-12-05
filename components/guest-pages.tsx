import Link from 'next/link'
import { ChevronRight, ClipboardList, Info, User } from 'lucide-react'

const principal =
  'flex h-12 w-full items-center justify-center rounded-2xl bg-primary text-base font-semibold text-primary-foreground transition hover:bg-primary/90'
const secondaire =
  'flex h-12 w-full items-center justify-center rounded-2xl border border-black/10 bg-white text-base font-semibold transition hover:border-black/25'

/** Onglet Commandes d'un visiteur. */
export function CommandesVisiteur({ onLogin }: { onLogin: () => void }) {
  return (
    <section className="mx-auto max-w-xl px-3 py-10 md:px-6">
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-black/15 bg-white/60 px-6 py-14 text-center">
        <ClipboardList className="size-9 text-muted-foreground/60" />
        <div>
          <p className="font-semibold">Vos commandes</p>
          <p className="mt-1 text-sm text-muted-foreground">Connectez-vous pour les suivre.</p>
        </div>
        <button type="button" onClick={onLogin} className={`${principal} max-w-56`}>
          Se connecter
        </button>
      </div>
    </section>
  )
}

/** Onglet Profil d'un visiteur : connexion, inscription, présentation du service. */
export function ProfilVisiteur({ onLogin, onRegister }: { onLogin: () => void; onRegister: () => void }) {
  return (
    <section className="mx-auto grid max-w-xl gap-3 px-3 py-6 md:px-6">
      <div className="mb-2 flex flex-col items-center gap-2 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-accent text-primary">
          <User className="size-7" />
        </span>
        <h1 className="text-xl font-bold tracking-tight">Bienvenue</h1>
        <p className="text-sm text-muted-foreground">Acheter, vendre ou livrer avec Swift Africa.</p>
      </div>
      <button type="button" onClick={onLogin} className={principal}>
        Se connecter
      </button>
      <button type="button" onClick={onRegister} className={secondaire}>
        Créer un compte
      </button>
      <Link
        href="/a-propos"
        className="mt-3 flex items-center gap-3 rounded-2xl border border-black/[0.06] bg-white px-4 py-4 text-sm font-semibold"
      >
        <Info className="size-5 text-primary" />
        À propos de Swift Africa
        <ChevronRight className="ml-auto size-4 text-muted-foreground" />
      </Link>
    </section>
  )
}
