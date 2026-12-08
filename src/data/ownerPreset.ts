import type { SavedPreset } from '../store/useSetupStore'

/**
 * The owner's own setup ("Setup v2", saved in the app), shipped with the
 * demo: the first visit opens on it and it is listed under Presets.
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
    "armHeight": 0.13,
    "screenBrightness": 3,
    "macbookMode": "closedVertical",
    "dockOrientation": "flat",
    "phoneScreenOn": true,
    "chairModel": "eames",
    "speakersOn": true,
    "speakerAutoHeight": true,
    "speakerStandHeight": 0.85,
    "speakerStandStyle": "pillar",
    "speakerMirror": true,
    "speakerAutoAim": true,
    "hueOn": true,
    "hueColor": "#ff7b3a",
    "hueIntensity": 1.05,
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
    "showDimensions": false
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
    }
  }
} as unknown as SavedPreset
