import type { SavedPreset } from '../store/useSetupStore'

/**
 * The owner's own setup ("Setup v2", saved in the app), shipped with the
 * demo: the first visit opens on it.
 */
export const OWNER_PRESET = {
  "name": "Setup v2",
  "savedAt": 1796738755202,
  "config": {
    "width": 1.6,
    "depth": 0.8,
    "thickness": 0.019,
    "height": 0.74,
    "topMaterial": "inox",
    "legStyle": "compass",
    "legInset": 0.15,
    "legMaterial": "walnut",
    "monitorMount": "arm",
    "armHeight": 0.115,
    "screenBrightness": 3,
    "macbookMode": "closedVertical",
    "dockOrientation": "flat",
    "phoneScreenOn": true,
    "chairModel": "eames",
    "audioInterface": "urx44White",
    "keyboardModel": "node75White",
    "streamDeckColor": "white",
    "speakersOn": true,
    "speakerAutoHeight": true,
    "speakerStandHeight": 0.85,
    "speakerStandStyle": "pillar",
    "speakerMirror": true,
    "speakerAutoAim": true,
    "hueOn": true,
    "hueColor": "#ff7b3a",
    "hueIntensity": 1.05,
    "hueBodyColor": "white",
    "hueBars": {
      "hue1": {
        "on": true,
        "lean": "wall"
      },
      "hue2": {
        "on": true,
        "lean": "wall"
      },
      "hue3": {
        "on": true,
        "lean": "wall"
      },
      "hue4": {
        "on": true,
        "lean": "wall"
      }
    },
    "roomWidth": 3.6,
    "roomDepth": 3.7,
    "roomHeight": 2.6,
    "deskOffsetX": 0,
    "floorType": "parquet",
    "wallGap": 0.46,
    "decorOn": true,
    "windowsOn": true,
    "envIntensity": 0.1,
    "sunIntensity": 0.25,
    "realtimeReflections": true,
    "postFX": true,
    "ambientOcclusion": true,
    "showGrid": false,
    "showDimensions": false,
    "timeOfDay": "night"
  },
  "placements": {
    "monitor": {
      "x": 0.0026,
      "z": -0.21,
      "rotY": 0,
      "visible": true
    },
    "macbook": {
      "x": 0.73,
      "z": -0.23,
      "rotY": 1.5708,
      "visible": true
    },
    "urx44": {
      "x": -0.4468,
      "z": -0.1208,
      "rotY": 0.25,
      "visible": true
    },
    "streamdeck": {
      "x": 0.4793,
      "z": -0.1663,
      "rotY": -0.4036,
      "visible": true
    },
    "keyboard": {
      "x": -0.0085,
      "z": 0.2,
      "rotY": 0,
      "visible": true
    },
    "mouse": {
      "x": 0.27,
      "z": 0.22,
      "rotY": -0.08,
      "visible": true
    },
    "dock": {
      "x": 0.3232,
      "z": -0.21,
      "rotY": 0,
      "visible": true
    },
    "iphone": {
      "x": 0.47,
      "z": 0.27,
      "rotY": -0.2,
      "visible": true
    },
    "xeneon1": {
      "x": 0.0026,
      "z": -0.1738,
      "rotY": 0,
      "visible": true
    },
    "xeneon2": {
      "x": 0.1926,
      "z": -0.07,
      "rotY": 0,
      "visible": false
    },
    "hue1": {
      "x": -0.48,
      "z": -0.345,
      "rotY": 0,
      "visible": true
    },
    "hue2": {
      "x": -0.16,
      "z": -0.345,
      "rotY": 0,
      "visible": true
    },
    "hue3": {
      "x": 0.16,
      "z": -0.345,
      "rotY": 0,
      "visible": true
    },
    "hue4": {
      "x": 0.48,
      "z": -0.345,
      "rotY": 0,
      "visible": true
    },
    "speakerL": {
      "x": -0.9299,
      "z": -0.57,
      "rotY": 0.6396,
      "visible": true
    },
    "speakerR": {
      "x": 0.9299,
      "z": -0.57,
      "rotY": -0.6396,
      "visible": true
    },
    "chair": {
      "x": 0,
      "z": 0.7,
      "rotY": 3.1416,
      "visible": true
    },
    "ps5": {
      "x": -0.73,
      "z": -0.23,
      "rotY": 0,
      "visible": false
    }
  }
} as unknown as SavedPreset

/** The owner's second saved layout ("Current"). */
const CURRENT_PRESET = {
  "name": "Current",
  "savedAt": 1796745496705,
  "config": {
    "width": 1.6,
    "depth": 0.77,
    "thickness": 0.034,
    "height": 0.804,
    "topMaterial": "ikeaWhite",
    "legStyle": "kallax",
    "legInset": 0.13,
    "legMaterial": "walnut",
    "monitorMount": "feet",
    "armHeight": 0.12,
    "screenBrightness": 2.2,
    "macbookMode": "stand",
    "dockOrientation": "flat",
    "phoneScreenOn": true,
    "chairModel": "freedom",
    "keyboardModel": "node75White",
    "streamDeckColor": "white",
    "audioInterface": "ag03White",
    "speakersOn": true,
    "speakerAutoHeight": false,
    "speakerStandHeight": 0.74,
    "speakerStandStyle": "shelf",
    "speakerMirror": true,
    "speakerAutoAim": false,
    "hueOn": true,
    "hueColor": "#ff7b3a",
    "hueIntensity": 1,
    "hueBodyColor": "white",
    "hueBars": {
      "hue1": {
        "on": true,
        "lean": "wall"
      },
      "hue2": {
        "on": true,
        "lean": "wall"
      },
      "hue3": {
        "on": true,
        "lean": "wall"
      },
      "hue4": {
        "on": true,
        "lean": "wall"
      }
    },
    "roomWidth": 3.6,
    "roomDepth": 3.4,
    "roomHeight": 2.6,
    "deskOffsetX": 0,
    "floorType": "parquet",
    "wallGap": 0.05,
    "decorOn": true,
    "windowsOn": true,
    "timeOfDay": "day",
    "envIntensity": 0.55,
    "sunIntensity": 1.6,
    "realtimeReflections": true,
    "postFX": true,
    "ambientOcclusion": true,
    "showGrid": false,
    "showDimensions": false
  },
  "placements": {
    "monitor": {
      "x": 0,
      "z": -0.2,
      "rotY": 0,
      "visible": true
    },
    "macbook": {
      "x": 0.601,
      "z": -0.0742,
      "rotY": -0.45,
      "visible": true
    },
    "urx44": {
      "x": -0.5691711233681751,
      "z": -0.04164597542266783,
      "rotY": -0.011766462599716481,
      "visible": true
    },
    "streamdeck": {
      "x": -0.4190804853951112,
      "z": -0.04721908373141438,
      "rotY": 0.0327,
      "visible": true
    },
    "keyboard": {
      "x": 0,
      "z": 0.2,
      "rotY": 0,
      "visible": true
    },
    "mouse": {
      "x": 0.27,
      "z": 0.22,
      "rotY": -0.08,
      "visible": true
    },
    "dock": {
      "x": 0.2834,
      "z": -0.212,
      "rotY": 0,
      "visible": true
    },
    "iphone": {
      "x": 0.6768,
      "z": 0.2552,
      "rotY": -0.2,
      "visible": true
    },
    "xeneon1": {
      "x": -0.19,
      "z": -0.06,
      "rotY": 0,
      "visible": false
    },
    "xeneon2": {
      "x": 0.19,
      "z": -0.06,
      "rotY": 0,
      "visible": false
    },
    "hue1": {
      "x": -0.48,
      "z": -0.35,
      "rotY": 0,
      "visible": true
    },
    "hue2": {
      "x": -0.16,
      "z": -0.35,
      "rotY": 0,
      "visible": true
    },
    "hue3": {
      "x": 0.16,
      "z": -0.35,
      "rotY": 0,
      "visible": true
    },
    "hue4": {
      "x": 0.48,
      "z": -0.35,
      "rotY": 0,
      "visible": true
    },
    "speakerL": {
      "x": -0.931,
      "z": -0.2,
      "rotY": 0.2,
      "visible": true
    },
    "speakerR": {
      "x": 0.931,
      "z": -0.2,
      "rotY": -0.2,
      "visible": true
    },
    "chair": {
      "x": 0,
      "z": 0.7,
      "rotY": 3.1416,
      "visible": true
    },
    "ps5": {
      "x": -0.7280000000000001,
      "z": -0.25,
      "rotY": 0,
      "visible": true
    }
  }
} as unknown as SavedPreset

/** Presets shipped with the page: listed for every visitor, next to their own. */

/** Setup v2 on the La Redoute tubular desk (155 x 60 cm, walnut) with Norstone Stylum 3 stands. */
const SETUP_V3_PRESET = {
  "name": "Setup v3",
  "savedAt": 1797033600000,
  "config": {
    "width": 1.55,
    "depth": 0.6,
    "thickness": 0.022,
    "height": 0.73,
    "topMaterial": "walnut",
    "legStyle": "bauhaus",
    "legInset": 0.15,
    "legMaterial": "walnut",
    "monitorMount": "arm",
    "armHeight": 0.115,
    "screenBrightness": 3,
    "macbookMode": "closedVertical",
    "dockOrientation": "flat",
    "phoneScreenOn": true,
    "chairModel": "eames",
    "audioInterface": "urx44White",
    "keyboardModel": "node75White",
    "streamDeckColor": "white",
    "speakersOn": true,
    "speakerAutoHeight": false,
    "speakerStandHeight": 0.8,
    "speakerStandStyle": "stylum3",
    "speakerMirror": true,
    "speakerAutoAim": true,
    "hueOn": true,
    "hueColor": "#ff7b3a",
    "hueIntensity": 1.05,
    "hueBodyColor": "white",
    "hueBars": {
      "hue1": {
        "on": true,
        "lean": "wall"
      },
      "hue2": {
        "on": true,
        "lean": "wall"
      },
      "hue3": {
        "on": true,
        "lean": "wall"
      },
      "hue4": {
        "on": true,
        "lean": "wall"
      }
    },
    "roomWidth": 3.6,
    "roomDepth": 3.7,
    "roomHeight": 2.6,
    "deskOffsetX": 0,
    "floorType": "parquet",
    "wallGap": 0.56,
    "decorOn": true,
    "windowsOn": true,
    "envIntensity": 0.1,
    "sunIntensity": 0.25,
    "realtimeReflections": true,
    "postFX": true,
    "ambientOcclusion": true,
    "showGrid": false,
    "showDimensions": false,
    "timeOfDay": "night"
  },
  "placements": {
    "monitor": {
      "x": 0.0026,
      "z": -0.1575,
      "rotY": 0,
      "visible": true
    },
    "macbook": {
      "x": 0.73,
      "z": -0.1725,
      "rotY": 1.5708,
      "visible": true
    },
    "urx44": {
      "x": -0.4468,
      "z": -0.0906,
      "rotY": 0.25,
      "visible": true
    },
    "streamdeck": {
      "x": 0.4793,
      "z": -0.1247,
      "rotY": -0.4036,
      "visible": true
    },
    "keyboard": {
      "x": -0.0085,
      "z": 0.2,
      "rotY": 0,
      "visible": true
    },
    "mouse": {
      "x": 0.27,
      "z": 0.22,
      "rotY": -0.08,
      "visible": true
    },
    "dock": {
      "x": 0.3232,
      "z": -0.1575,
      "rotY": 0,
      "visible": true
    },
    "iphone": {
      "x": 0.47,
      "z": 0.21,
      "rotY": -0.2,
      "visible": true
    },
    "xeneon1": {
      "x": 0.0026,
      "z": -0.1303,
      "rotY": 0,
      "visible": true
    },
    "xeneon2": {
      "x": 0.1926,
      "z": -0.0525,
      "rotY": 0,
      "visible": false
    },
    "hue1": {
      "x": -0.48,
      "z": -0.2587,
      "rotY": 0,
      "visible": true
    },
    "hue2": {
      "x": -0.16,
      "z": -0.2587,
      "rotY": 0,
      "visible": true
    },
    "hue3": {
      "x": 0.16,
      "z": -0.2587,
      "rotY": 0,
      "visible": true
    },
    "hue4": {
      "x": 0.48,
      "z": -0.2587,
      "rotY": 0,
      "visible": true
    },
    "speakerL": {
      "x": -0.9299,
      "z": -0.57,
      "rotY": 0.6396,
      "visible": true
    },
    "speakerR": {
      "x": 0.9299,
      "z": -0.57,
      "rotY": -0.6396,
      "visible": true
    },
    "chair": {
      "x": 0,
      "z": 0.6,
      "rotY": 3.1416,
      "visible": true
    },
    "ps5": {
      "x": -0.7,
      "z": -0.15,
      "rotY": 0,
      "visible": false
    }
  }
} as unknown as SavedPreset

export const SHIPPED_PRESETS: SavedPreset[] = [OWNER_PRESET, CURRENT_PRESET, SETUP_V3_PRESET]

/** True for a preset that ships with the page (unchanged): never stored, never deletable. */
export const isShippedPreset = (p: SavedPreset) => SHIPPED_PRESETS.some((s) => s.name === p.name && s.savedAt === p.savedAt)
