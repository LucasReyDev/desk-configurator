/** Third-party 3D models shipped in public/models, all CC BY 4.0: attribution is required. */
export interface ModelCredit {
  file: string
  title: string
  author: string
  source: string
  /** What was changed, as CC BY asks. */
  changes?: string
}

export const CC_BY = 'https://creativecommons.org/licenses/by/4.0/'

export const MODEL_CREDITS: ModelCredit[] = [
  {
    file: 'macbook-pro-14.glb',
    title: 'MacBook Pro 14" (2021+)',
    author: 'Jonas Silva',
    source: 'https://sketchfab.com/3d-models/macbook-pro-14-2021-silver-space-black-9570218619514f0988a0d25a16137939',
    changes: 'écran et angle du couvercle modifiés à l’exécution',
  },
  {
    file: 'keychron-k8.glb',
    title: 'Keychron K8',
    author: 'MozzarellaARC',
    source: 'https://sketchfab.com/3d-models/keychron-k8-b00c531f3d8f4fd39c636eae56f23c0f',
    changes: 'pièce isolée retirée',
  },
  {
    file: 'logitech-g502-x.glb',
    title: 'Logitech G502 X Lightspeed',
    author: 'EREMA_GEP',
    source: 'https://sketchfab.com/3d-models/logitech-g502-x-lightspeed-cda7107cc1444b4788d747f0361f7d40',
    changes: 'matériaux convertis en metal/roughness',
  },
  {
    file: 'iphone-13-pro.glb',
    title: 'iPhone 13 Pro',
    author: 'DatSketch',
    source: 'https://sketchfab.com/3d-models/iphone-13-pro-0c34a039d50e42f4b46738ec26929c15',
    changes: 'recoloré en Graphite, écran éteint',
  },
]
