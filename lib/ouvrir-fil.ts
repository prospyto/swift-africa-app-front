// Après une question posée sur une fiche produit : ouvrir l'onglet Messages sur cette discussion.
export const EVENEMENT_OUVRIR_FIL = 'sa:ouvrir-fil'

export interface FilAOuvrir {
  id: number
  produit: { id: number; nom: string }
  interlocuteur: string
}

let enAttente: FilAOuvrir | null = null

export function ouvrirFil(fil: FilAOuvrir) {
  enAttente = fil
  window.dispatchEvent(new CustomEvent(EVENEMENT_OUVRIR_FIL))
}

export const filEnAttente = () => enAttente

export function oublierFil() {
  enAttente = null
}
