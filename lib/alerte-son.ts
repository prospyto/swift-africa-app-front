// Sonnerie des nouvelles missions, générée avec l'API audio du navigateur (aucun fichier à charger).
// Les navigateurs n'autorisent le son qu'après un geste de l'utilisateur : `armerSon` doit être appelé
// depuis un clic ou un toucher (passage « En ligne », premier toucher de la page).

let ctx: AudioContext | null = null

type FabriqueAudio = typeof AudioContext

export function armerSon() {
  try {
    if (!ctx) {
      const AC: FabriqueAudio | undefined =
        window.AudioContext ?? (window as unknown as { webkitAudioContext?: FabriqueAudio }).webkitAudioContext
      if (!AC) return
      ctx = new AC()
    }
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    // son indisponible : la vibration et l'écran restent là
  }
}

function note(frequence: number, debut: number, duree: number, volume: number) {
  if (!ctx) return
  const t0 = ctx.currentTime + debut
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'triangle'
  osc.frequency.setValueAtTime(frequence, t0)
  gain.gain.setValueAtTime(0.0001, t0)
  gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duree)
  osc.connect(gain).connect(ctx.destination)
  osc.start(t0)
  osc.stop(t0 + duree + 0.05)
}

/** Une sonnerie : deux séries de trois notes montantes (environ 1,3 s). */
export function sonnerieMission(volume = 0.35) {
  if (!ctx || ctx.state !== 'running') return
  for (const decalage of [0, 0.7]) {
    note(784, decalage, 0.16, volume)
    note(988, decalage + 0.14, 0.16, volume)
    note(1319, decalage + 0.28, 0.3, volume)
  }
}

export function vibrerMission() {
  try {
    navigator.vibrate?.([220, 110, 220, 110, 400])
  } catch {
    // non supporté
  }
}

/** Deux notes brèves pour un nouveau message. */
export function sonnerieMessage() {
  if (ctx && ctx.state === 'running') {
    note(988, 0, 0.14, 0.3)
    note(1319, 0.13, 0.22, 0.3)
  }
  try {
    navigator.vibrate?.([180, 90, 180])
  } catch {
    // non supporté
  }
}
