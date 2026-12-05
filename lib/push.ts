// Alertes sur le téléphone : abonnement de ce navigateur au compte connecté.
import { apiFetch } from './api'

export const alertesPossibles = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

function octets(base64: string) {
  const b = atob((base64 + '='.repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(b, (c) => c.charCodeAt(0))
}

const memeCle = (a: ArrayBuffer | null | undefined, b: Uint8Array) =>
  !!a && a.byteLength === b.length && new Uint8Array(a).every((v, i) => v === b[i])

/** Abonne ce téléphone (l'autorisation doit déjà être accordée). */
export async function abonner(): Promise<void> {
  const { cle } = await apiFetch<{ cle: string }>('push/cle/', { auth: false })
  const serveur = octets(cle)
  const sw = await navigator.serviceWorker.ready
  let abo = await sw.pushManager.getSubscription()
  if (abo && !memeCle(abo.options.applicationServerKey, serveur)) {
    await abo.unsubscribe() // la clé du serveur a changé
    abo = null
  }
  abo ??= await sw.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: serveur })
  await apiFetch('push/abonnement/', { method: 'POST', body: abo.toJSON() })
}

/** À la déconnexion : ce téléphone ne reçoit plus les alertes du compte. */
export async function desabonner(jeton: string | null): Promise<void> {
  if (!jeton || !alertesPossibles()) return
  const sw = await navigator.serviceWorker.getRegistration()
  const abo = await sw?.pushManager.getSubscription()
  if (!abo) return
  // le jeton est passé en argument : la session est déjà effacée quand la requête part
  await apiFetch('push/abonnement/', {
    method: 'DELETE',
    body: { endpoint: abo.endpoint },
    auth: false,
    headers: { Authorization: `Bearer ${jeton}` },
  }).catch(() => {})
  await abo.unsubscribe().catch(() => {})
}
