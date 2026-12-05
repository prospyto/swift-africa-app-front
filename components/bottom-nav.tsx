'use client'

import { ClipboardList, Home, Map as MapIcon, MessageCircle, Search, ShoppingBag, Store, Truck, User } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useApp } from '@/lib/store'
import { useMessagesNonLus } from '@/lib/use-messages-non-lus'
import type { Role } from '@/lib/types'

interface Tab {
  id: string
  label: string
}

// L'onglet "espace" change de nature selon le rôle : on adapte l'icône.
const ESPACE_ICON: Record<Role, LucideIcon> = {
  acheteur: User,
  vendeur: Store,
  livreur: Truck,
}

function iconFor(tabId: string, role: Role): LucideIcon {
  if (tabId === 'accueil') return role === 'livreur' ? MapIcon : Home
  if (tabId === 'recherche') return Search
  if (tabId === 'panier') return ShoppingBag
  if (tabId === 'commandes') return ClipboardList
  if (tabId === 'messages') return MessageCircle
  return ESPACE_ICON[role]
}

/** Barre d'onglets fixée en bas de l'écran, pour tous les rôles. */
export function BottomNav({
  tabs,
  tab,
  onTab,
  role,
}: {
  tabs: Tab[]
  tab: string
  onTab: (id: string) => void
  role: Role
}) {
  const { cartCount, user } = useApp()
  const nonLus = useMessagesNonLus(tabs.some((t) => t.id === 'messages'), !!user, true)

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-30 px-3 md:px-6"
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
    >
      <div className="glass-strong mx-auto flex max-w-xl rounded-3xl p-1.5 shadow-lg">
        {tabs.map((t) => {
          const active = tab === t.id
          const Icon = iconFor(t.id, role)
          const badge = t.id === 'panier' ? cartCount : t.id === 'messages' ? nonLus : 0
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onTab(t.id)}
              aria-current={active ? 'page' : undefined}
              aria-label={badge > 0 ? `${t.label}, ${badge} ${t.id === 'messages' ? 'non lu' : 'article'}${badge > 1 ? 's' : ''}` : t.label}
              className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-1.5 text-[11px] font-semibold transition-colors ${
                active ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <span
                className={`relative flex h-7 w-12 items-center justify-center rounded-full transition-colors ${
                  active ? 'bg-accent' : ''
                }`}
              >
                <Icon className="size-5 shrink-0" strokeWidth={active ? 2.3 : 1.9} />
                {badge > 0 && (
                  <span className="absolute -right-0.5 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-none text-primary-foreground">
                    {badge > 99 ? '99+' : badge}
                  </span>
                )}
              </span>
              <span className="w-full truncate text-center">{t.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
