'use client'

import { useEffect, useState } from 'react'
import { useApp } from '@/lib/store'
import { AuthScreen } from '@/components/auth-screen'
import { Navbar } from '@/components/navbar'
import { BottomNav } from '@/components/bottom-nav'
import { GuestBar } from '@/components/guest-bar'
import { Catalog } from '@/components/catalog'
import { VendeurAccueil } from '@/components/vendeur-accueil'
import { Parametres } from '@/components/parametres'
import { BoutiquePage } from '@/components/boutique-page'
import { Orders } from '@/components/orders'
import { Espace } from '@/components/espace'
import { MessagesPage } from '@/components/messages-page'
import { CourierHome } from '@/components/courier-home'
import { BandeauInstallation } from '@/components/pwa'
import { CartDrawer } from '@/components/cart-drawer'
import { CartPage } from '@/components/cart-page'
import { Spinner } from '@/components/glass'
import { ToastProvider } from '@/components/toast'

// Onglets selon le rôle actif
const TABS_BY_ROLE = {
  acheteur: [
    { id: 'accueil', label: 'Accueil' },
    { id: 'panier', label: 'Panier' },
    { id: 'commandes', label: 'Commandes' },
    { id: 'messages', label: 'Messages' },
    { id: 'espace', label: 'Profil' },
  ],
  vendeur: [
    { id: 'accueil', label: 'Accueil' },
    { id: 'commandes', label: 'Commandes' },
    { id: 'messages', label: 'Messages' },
    { id: 'espace', label: 'Mes produits' },
  ],
  livreur: [
    { id: 'accueil', label: 'Carte' },
    { id: 'espace', label: 'Missions' },
    { id: 'messages', label: 'Messages' },
    { id: 'commandes', label: 'Historique' },
  ],
}

function AppShellInner({ initialBoutique }: { initialBoutique?: string }) {
  const { user, ready, mode } = useApp()
  // Panier en tiroir : réservé au visiteur (l'acheteur connecté a l'onglet Panier).
  const [cartOpen, setCartOpen] = useState(false)
  // Visiteur : l'écran de connexion s'ouvre sur demande. `fromCart` sert à
  // rouvrir le panier juste après la connexion.
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [fromCart, setFromCart] = useState(false)
  // Boutique ouverte (page publique), au-dessus de l'onglet courant
  const [boutiqueId, setBoutiqueIdBrut] = useState<number | string | null>(initialBoutique ?? null)
  const setBoutiqueId = (v: number | string | null) => {
    setBoutiqueIdBrut(v)
    // en quittant une boutique ouverte par son adresse, on revient à l'application
    if (v === null && initialBoutique && typeof window !== 'undefined' && window.location.pathname.startsWith('/boutique/')) {
      window.history.replaceState(null, '', '/app')
    }
  }
  // Page Paramètres (⚙), au-dessus de l'onglet courant
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [openConversationFor, setOpenConversationFor] = useState<{ commandeId: number; avecRole: string } | null>(null)

  const activeRole = mode || user?.role || 'acheteur'
  const tabs = TABS_BY_ROLE[activeRole] ?? TABS_BY_ROLE.acheteur

  // Onglet par défaut selon le rôle
  const defaultTab = tabs[0].id
  const [tab, setTab] = useState(defaultTab)

  // Quand le rôle change, revenir au premier onglet
  // L'écran de recherche s'ouvre depuis la barre de l'accueil : il n'a pas d'onglet à lui.
  const currentTab =
    tabs.some((t) => t.id === tab) || (tab === 'recherche' && activeRole === 'acheteur') ? tab : tabs[0].id

  // Lien venant de la page de vente : /app?auth=login ou /app?auth=register ouvre directement l'écran voulu.
  useEffect(() => {
    const demande = new URLSearchParams(window.location.search).get('auth')
    if (demande === 'login' || demande === 'register') {
      setAuthMode(demande)
      setAuthOpen(true)
      // on nettoie l'adresse pour qu'un rechargement ne rouvre pas l'écran
      window.history.replaceState(null, '', window.location.pathname)
    }
  }, [])

  // Après connexion depuis le panier d'un visiteur : l'acheteur retrouve son panier.
  useEffect(() => {
    if (user && fromCart) {
      if (user.role === 'acheteur') setTab('panier')
      setFromCart(false)
      setAuthOpen(false)
    }
  }, [user, fromCart])

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="size-8 text-primary" />
      </div>
    )
  }

  if (!user) {
    if (authOpen) return <AuthScreen initialMode={authMode} onClose={() => setAuthOpen(false)} />
    return (
      <div className="min-h-screen pb-12">
        <GuestBar onOpenCart={() => setCartOpen(true)} onLogin={() => { setAuthMode('login'); setAuthOpen(true) }} />
        {boutiqueId != null ? (
          <BoutiquePage id={boutiqueId} onBack={() => setBoutiqueId(null)} />
        ) : (
          <Catalog variant="accueil" onOpenBoutique={setBoutiqueId} />
        )}
        <CartDrawer
          guest
          open={cartOpen}
          onClose={() => setCartOpen(false)}
          onOrdered={() => {}}
          onLoginRequired={() => { setFromCart(true); setAuthOpen(true) }}
        />
      </div>
    )
  }

  const surTab = (t: string) => { setBoutiqueId(null); setSettingsOpen(false); setTab(t) }
  const libre = !settingsOpen && boutiqueId == null
  const acheteur = activeRole === 'acheteur'

  return (
    <div className="min-h-screen pb-28">
      <Navbar
        onTab={(t) => { setSettingsOpen(false); setTab(t) }}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenConversation={(commandeId, avecRole) => {
          setOpenConversationFor({ commandeId, avecRole })
          setSettingsOpen(false)
          setTab('commandes')
        }}
      />
      {settingsOpen && <Parametres onBack={() => setSettingsOpen(false)} />}
      {!settingsOpen && boutiqueId != null && (
        <BoutiquePage id={boutiqueId} onBack={() => setBoutiqueId(null)} />
      )}

      {activeRole === 'livreur' && (
        // Toujours montée : la position continue d'être envoyée quand on change d'onglet.
        <div className={libre && currentTab === 'accueil' ? '' : 'hidden'}>
          <CourierHome onTab={surTab} />
        </div>
      )}
      {libre && currentTab === 'accueil' && activeRole === 'vendeur' && <VendeurAccueil onTab={setTab} />}
      {libre && currentTab === 'accueil' && activeRole === 'acheteur' && (
        <Catalog variant="accueil" onOpenBoutique={setBoutiqueId} onOpenSearch={() => setTab('recherche')} />
      )}
      {libre && currentTab === 'recherche' && <Catalog variant="recherche" onOpenBoutique={setBoutiqueId} />}
      {libre && currentTab === 'panier' && (
        <CartPage
          onOrdered={(restant) => { if (restant === 0) setTab('commandes') }}
          onBrowse={() => setTab('accueil')}
          onOpenBoutique={setBoutiqueId}
        />
      )}
      {libre && currentTab === 'commandes' && (
        <Orders
          openConversationFor={openConversationFor}
          onConversationOpened={() => setOpenConversationFor(null)}
        />
      )}
      {libre && currentTab === 'messages' && <MessagesPage />}
      {libre && currentTab === 'espace' && <Espace />}
      <BandeauInstallation />
      <BottomNav tabs={tabs} tab={currentTab === 'recherche' ? 'accueil' : currentTab} onTab={surTab} role={activeRole} />
    </div>
  )
}

/** `initialBoutique` : slug d'une boutique à ouvrir directement (adresse /boutique/<slug>). */
export function AppShell({ initialBoutique }: { initialBoutique?: string } = {}) {
  return (
    <ToastProvider>
      <AppShellInner initialBoutique={initialBoutique} />
    </ToastProvider>
  )
}
