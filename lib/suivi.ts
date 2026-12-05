import { API_BASE_URL, getStoredRole } from '@/lib/api'
import { idVisiteur } from '@/lib/visites'

/** Actions dont on compte les clics. La liste est la même côté serveur : un nom inconnu est refusé. */
export type ActionSuivie =
  | 'ajout_panier'
  | 'commander'
  | 'financer'
  | 'confirmer_code'
  | 'envoyer_message'
  | 'accepter_mission'
  | 'ignorer_mission'
  | 'connexion'
  | 'inscription'
  | 'publier_produit'

// Envoi volontairement simple : un seul essai, sans la logique de réveil du serveur d'apiFetch,
// pour qu'un clic ne déclenche jamais de longues tentatives en arrière-plan.
function envoyer(corps: { type: 'visite' | 'clic'; action?: string }): void {
  if (typeof window === 'undefined') return
  try {
    fetch(`${API_BASE_URL}evenements/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...corps, visiteur: idVisiteur(), role: getStoredRole() ?? 'visiteur' }),
      keepalive: true,
      signal: AbortSignal.timeout(5000),
    }).catch(() => {})
  } catch {
    // le suivi ne doit jamais gêner l'écran
  }
}

/** Un clic sur le bouton d'une action (intention : la réussite se lit côté serveur). */
export function suivreClic(action: ActionSuivie): void {
  envoyer({ type: 'clic', action })
}

/** Une visite de l'application, une seule fois par onglet ouvert. */
export function suivreVisite(): void {
  if (typeof window === 'undefined') return
  try {
    if (sessionStorage.getItem('sa_visite_envoyee')) return
    sessionStorage.setItem('sa_visite_envoyee', '1')
  } catch {
    // sessionStorage indisponible : le serveur ignore de toute façon un doublon sous 30 min
  }
  envoyer({ type: 'visite' })
}
