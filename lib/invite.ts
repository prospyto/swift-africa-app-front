// Jeton du visiteur sans compte : il lui permet de retrouver ses questions aux vendeurs sur ce téléphone.
const CLE = 'sa_invite'

/** Évènement émis quand le jeton apparaît ou disparaît. */
export const EVENEMENT_INVITE = 'sa:invite'

export function lireInvite(): string | null {
  try {
    return localStorage.getItem(CLE)
  } catch {
    return null
  }
}

export function garderInvite(jeton: string | null) {
  try {
    if (jeton) localStorage.setItem(CLE, jeton)
    else localStorage.removeItem(CLE)
    window.dispatchEvent(new CustomEvent(EVENEMENT_INVITE))
  } catch {
    // stockage indisponible : la discussion ne sera pas retrouvée après fermeture
  }
}
