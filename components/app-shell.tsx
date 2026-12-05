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
import { MessagesPage, MessagesVisiteur } from '@/components/messages-page'
import { CommandesVisiteur, ProfilVisiteur } from '@/components/guest-pages'
import { CourierHome } from '@/components/courier-home'
import { BandeauInstallation } from '@/components/pwa'
import { EVENEMENT_OUVRIR_FIL } from '@/lib/ouvrir-fil'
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
  // Visiteur : l'écran de connexion s'ouvre sur demande. `fromCart` sert à
  // revenir au panier juste après la connexion.
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const [fromCart, setFromCart] = useState(false)
  // Boutique ouverte (page publique), au-dessus de l'onglet courant
  const [boutiqueId, setBoutiqueIdBrut] = useState<number | string | null>(initialBoutique ?? null)
  const setBoutiqueId = (v: number | string | null) => {
    setBoutiqueIdBrut(v)
    // en quittant une boutique ouverte par son adresse, on revient à l'application
    if (v === null && initialBoutique && typeof window !== 'undefined' && window.location.pathname.startsWith('/boutique/')) {
      window.history.replaceState(null, '', '/')
    }
  }
  // Page Paramètres (⚙), au-dessus de l'onglet courant
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [openConversationFor, setOpenConversationFor] = useState<{ commandeId: number; avecRole: string } | null>(null)

  // Sans compte, toujours les onglets de l'acheteur (même juste après la déconnexion d'un vendeur).
  const activeRole = user ? mode || user.role : 'acheteur'
  const tabs = TABS_BY_ROLE[activeRole] ?? TABS_BY_ROLE.acheteur

  // Onglet par défaut selon le rôle
  const defaultTab = tabs[0].id
  const [tab, setTab] = useState(defaultTab)

  // Quand le rôle change, revenir au premier onglet
  // L'écran de recherche s'ouvre depuis la barre de l'accueil : il n'a pas d'onglet à lui.
  const currentTab =
    tabs.some((t) => t.id === tab) || (tab === 'recherche' && activeRole === 'acheteur') ? tab : tabs[0].id

  // Lien venant de la page « À propos » : /?auth=login ou /?auth=register ouvre directement l'écran voulu.
  useEffect(() => {
    const demande = new URLSearchParams(window.location.search).get('auth')
    if (demande === 'login' || demande === 'register') {
      setAuthMode(demande)
      setAuthOpen(true)
      // on nettoie l'adresse pour qu'un rechargement ne rouvre pas l'écran
      window.history.replaceState(null, '', window.location.pathname)
    }
  }, [])

  // Ouvrir Messages : après une question envoyée, ou en touchant une alerte.
  useEffect(() => {
    const allerAuxMessages = () => {
      setBoutiqueIdBrut(null)
      setSettingsOpen(false)
      setTab('messages')
    }
    const duServiceWorker = (e: MessageEvent) => {
      if (e.data?.type === 'ouvrir-messages') allerAuxMessages()
    }
    if (new URLSearchParams(window.location.search).get('onglet') === 'messages') {
      allerAuxMessages()
      window.history.replaceState(null, '', window.location.pathname)
    }
    window.addEventListener(EVENEMENT_OUVRIR_FIL, allerAuxMessages)
    navigator.serviceWorker?.addEventListener('message', duServiceWorker)
    return () => {
      window.removeEventListener(EVENEMENT_OUVRIR_FIL, allerAuxMessages)
      navigator.serviceWorker?.removeEventListener('message', duServiceWorker)
    }
  }, [])

  // Après connexion : retour au panier si elle venait d'une commande, sinon à l'accueil.
  useEffect(() => {
    if (user && authOpen) {
      setTab(fromCart && user.role === 'acheteur' ? 'panier' : 'accueil')
      setBoutiqueId(null)
      setFromCart(false)
      setAuthOpen(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authOpen, fromCart])

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner className="size-8 text-primary" />
      </div>
    )
  }

  const surTab = (t: string) => { setBoutiqueId(null); setSettingsOpen(false); setTab(t) }
  const libre = !settingsOpen && boutiqueId == null

  if (!user) {
    const connexion = (m: 'login' | 'register', depuisPanier = false) => {
      setAuthMode(m)
      setFromCart(depuisPanier)
      setAuthOpen(true)
    }
    if (authOpen) {
      return (
        <AuthScreen
          initialMode={authMode}
          roleImpose={fromCart ? 'acheteur' : undefined}
          onClose={() => { setAuthOpen(false); setFromCart(false) }}
        />
      )
    }
    return (
      <div className="min-h-screen pb-28">
        <GuestBar />
        {boutiqueId != null && <BoutiquePage id={boutiqueId} onBack={() => setBoutiqueId(null)} />}
        {boutiqueId == null && currentTab === 'accueil' && (
          <Catalog variant="accueil" onOpenBoutique={setBoutiqueId} onOpenSearch={() => setTab('recherche')} />
        )}
        {boutiqueId == null && currentTab === 'recherche' && (
          <Catalog variant="recherche" onOpenBoutique={setBoutiqueId} />
        )}
        {boutiqueId == null && currentTab === 'panier' && (
          <CartPage
            onOrdered={() => {}}
            onBrowse={() => setTab('accueil')}
            onOpenBoutique={setBoutiqueId}
            onLoginRequired={() => connexion('register', true)}
          />
        )}
        {boutiqueId == null && currentTab === 'messages' && <MessagesVisiteur onBrowse={() => setTab('accueil')} />}
        {boutiqueId == null && currentTab === 'commandes' && <CommandesVisiteur onLogin={() => connexion('login')} />}
        {boutiqueId == null && currentTab === 'espace' && (
          <ProfilVisiteur onLogin={() => connexion('login')} onRegister={() => connexion('register')} />
        )}
        <BandeauInstallation />
        <BottomNav tabs={tabs} tab={currentTab === 'recherche' ? 'accueil' : currentTab} onTab={surTab} role="acheteur" />
      </div>
    )
  }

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
