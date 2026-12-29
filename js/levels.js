// Six handcrafted climbing routes with Easy-to-Medium progression.
// Hold x is normalized (0.15 - 0.85) of the climbing wall width.
// Hold y is distance in world units from the bottom start pad (0) toward wallHeight.

const LEVELS = [
  {
    id: 1,
    name: 'Sunlit Warmup',
    difficulty: 'Easy',
    theme: {
      skyTop: '#38bdf8',
      skyBottom: '#bae6fd',
      wallBase: '#f59e0b',
      wallLight: '#fbbf24',
      wallDark: '#d97706',
      swatch: 'linear-gradient(90deg, #fbbf24, #38bdf8)'
    },
    wallHeight: 920,
    reach: 195,
    staminaDrain: 1.8,
    parTime: 45,
    holds: [
      { x: 0.50, y: 80, type: 'start' },
      { x: 0.42, y: 190, type: 'jug', color: '#0ea5e9' },
      { x: 0.58, y: 205, type: 'jug', color: '#10b981' },
      { x: 0.48, y: 315, type: 'jug', color: '#ec4899' },
      { x: 0.34, y: 425, type: 'jug', color: '#0ea5e9' },
      { x: 0.62, y: 430, type: 'rest' },
      { x: 0.48, y: 545, type: 'jug', color: '#8b5cf6' },
      { x: 0.36, y: 655, type: 'jug', color: '#10b981' },
      { x: 0.60, y: 670, type: 'jug', color: '#0ea5e9' },
      { x: 0.50, y: 790, type: 'summit' }
    ],
    obstacles: []
  },
  {
    id: 2,
    name: 'Crimson Overhang',
    difficulty: 'Easy',
    theme: {
      skyTop: '#fb7185',
      skyBottom: '#fed7aa',
      wallBase: '#e11d48',
      wallLight: '#f43f5e',
      wallDark: '#9f1239',
      swatch: 'linear-gradient(90deg, #f43f5e, #fb923c)'
    },
    wallHeight: 1080,
    reach: 190,
    staminaDrain: 4.2,
    parTime: 34,
    holds: [
      { x: 0.50, y: 80, type: 'start' },
      { x: 0.36, y: 195, type: 'jug', color: '#facc15' },
      { x: 0.64, y: 205, type: 'jug', color: '#38bdf8' },
      { x: 0.48, y: 315, type: 'crimp', color: '#fb923c' },
      { x: 0.30, y: 425, type: 'jug', color: '#a3e635' },
      { x: 0.58, y: 445, type: 'jug', color: '#38bdf8' },
      { x: 0.44, y: 560, type: 'rest' },
      { x: 0.66, y: 675, type: 'crimp', color: '#fb923c' },
      { x: 0.40, y: 695, type: 'jug', color: '#facc15' },
      { x: 0.55, y: 815, type: 'crimp', color: '#a855f7' },
      { x: 0.48, y: 945, type: 'summit' }
    ],
    obstacles: [
      { kind: 'slideX', y: 380, minX: 0.24, maxX: 0.76, radius: 17, speed: 1.15, phase: 0.5 },
      { kind: 'swing', anchorX: 0.50, anchorY: 790, length: 165, radius: 18, speed: 1.5, maxAngle: 0.72, phase: 0 }
    ]
  },
  {
    id: 3,
    name: 'Breeze Crag',
    difficulty: 'Easy-Med',
    theme: {
      skyTop: '#0ea5e9',
      skyBottom: '#a7f3d0',
      wallBase: '#0d9488',
      wallLight: '#14b8a6',
      wallDark: '#0f766e',
      swatch: 'linear-gradient(90deg, #14b8a6, #38bdf8)'
    },
    wallHeight: 1200,
    reach: 188,
    staminaDrain: 4.8,
    parTime: 40,
    holds: [
      { x: 0.50, y: 80, type: 'start' },
      { x: 0.30, y: 195, type: 'jug', color: '#fbbf24' },
      { x: 0.56, y: 220, type: 'crimp', color: '#f97316' },
      { x: 0.72, y: 235, type: 'jug', color: '#ec4899' },
      { x: 0.24, y: 340, type: 'jug', color: '#38bdf8' },
      { x: 0.46, y: 365, type: 'jug', color: '#38bdf8' },
      { x: 0.70, y: 360, type: 'crimp', color: '#ec4899' },
      { x: 0.28, y: 490, type: 'rest' },
      { x: 0.68, y: 515, type: 'jug', color: '#fbbf24' },
      { x: 0.52, y: 590, type: 'sloper', color: '#a855f7' },
      { x: 0.28, y: 695, type: 'jug', color: '#38bdf8' },
      { x: 0.68, y: 705, type: 'jug', color: '#fbbf24' },
      { x: 0.44, y: 745, type: 'crimp', color: '#f97316' },
      { x: 0.30, y: 865, type: 'jug', color: '#38bdf8' },
      { x: 0.56, y: 905, type: 'rest' },
      { x: 0.46, y: 1055, type: 'summit' }
    ],
    obstacles: [
      { kind: 'slideX', y: 430, minX: 0.22, maxX: 0.78, radius: 19, speed: 1.25, phase: 0 },
      { kind: 'slideX', y: 810, minX: 0.22, maxX: 0.78, radius: 19, speed: 1.55, phase: 2.1 }
    ]
  },
  {
    id: 4,
    name: 'Amber Chimney',
    difficulty: 'Medium',
    theme: {
      skyTop: '#f59e0b',
      skyBottom: '#fef08a',
      wallBase: '#c2410c',
      wallLight: '#ea580c',
      wallDark: '#7c2d12',
      swatch: 'linear-gradient(90deg, #ea580c, #facc15)'
    },
    wallHeight: 1340,
    reach: 185,
    staminaDrain: 5.4,
    parTime: 46,
    holds: [
      { x: 0.50, y: 80, type: 'start' },
      { x: 0.40, y: 195, type: 'jug', color: '#22c55e' },
      { x: 0.60, y: 220, type: 'crimp', color: '#38bdf8' },
      { x: 0.48, y: 340, type: 'sloper', color: '#facc15' },
      { x: 0.36, y: 460, type: 'crimp', color: '#ec4899' },
      { x: 0.62, y: 475, type: 'jug', color: '#38bdf8' },
      { x: 0.50, y: 590, type: 'rest' },
      { x: 0.38, y: 715, type: 'sloper', color: '#a855f7' },
      { x: 0.58, y: 750, type: 'crimp', color: '#facc15' },
      { x: 0.64, y: 870, type: 'jug', color: '#22c55e' },
      { x: 0.46, y: 925, type: 'rest' },
      { x: 0.36, y: 1050, type: 'crimp', color: '#ec4899' },
      { x: 0.58, y: 1090, type: 'sloper', color: '#38bdf8' },
      { x: 0.48, y: 1205, type: 'summit' }
    ],
    obstacles: [
      { kind: 'swing', anchorX: 0.50, anchorY: 540, length: 155, radius: 18, speed: 1.75, maxAngle: 0.78, phase: 0.4 },
      { kind: 'slideX', y: 975, minX: 0.20, maxX: 0.80, radius: 20, speed: 1.65, phase: 1.2 }
    ]
  },
  {
    id: 5,
    name: 'Cobalt Spire',
    difficulty: 'Medium',
    theme: {
      skyTop: '#312e81',
      skyBottom: '#60a5fa',
      wallBase: '#1d4ed8',
      wallLight: '#3b82f6',
      wallDark: '#1e3a8a',
      swatch: 'linear-gradient(90deg, #3b82f6, #a855f7)'
    },
    wallHeight: 1480,
    reach: 184,
    staminaDrain: 5.9,
    parTime: 52,
    holds: [
      { x: 0.50, y: 80, type: 'start' },
      { x: 0.66, y: 195, type: 'jug', color: '#facc15' },
      { x: 0.40, y: 240, type: 'crimp', color: '#fb7185' },
      { x: 0.26, y: 365, type: 'jug', color: '#34d399' },
      { x: 0.54, y: 400, type: 'sloper', color: '#f97316' },
      { x: 0.70, y: 520, type: 'rest' },
      { x: 0.44, y: 635, type: 'crimp', color: '#facc15' },
      { x: 0.26, y: 760, type: 'sloper', color: '#a855f7' },
      { x: 0.52, y: 820, type: 'jug', color: '#34d399' },
      { x: 0.68, y: 945, type: 'crimp', color: '#fb7185' },
      { x: 0.42, y: 995, type: 'rest' },
      { x: 0.26, y: 1125, type: 'crimp', color: '#facc15' },
      { x: 0.56, y: 1180, type: 'sloper', color: '#f97316' },
      { x: 0.34, y: 1255, type: 'rest' },
      { x: 0.48, y: 1365, type: 'summit' }
    ],
    obstacles: [
      { kind: 'slideX', y: 465, minX: 0.22, maxX: 0.78, radius: 19, speed: 1.7, phase: 0 },
      { kind: 'swing', anchorX: 0.48, anchorY: 880, length: 160, radius: 18, speed: 1.9, maxAngle: 0.8, phase: 1.1 },
      { kind: 'slideX', y: 1235, minX: 0.24, maxX: 0.76, radius: 18, speed: 1.85, phase: 2.4 }
    ]
  },
  {
    id: 6,
    name: 'Summit Crown',
    difficulty: 'Medium+',
    theme: {
      skyTop: '#7c3aed',
      skyBottom: '#fb7185',
      wallBase: '#4c1d95',
      wallLight: '#7e22ce',
      wallDark: '#2e1065',
      swatch: 'linear-gradient(90deg, #a855f7, #facc15)'
    },
    wallHeight: 1620,
    reach: 184,
    staminaDrain: 6.3,
    parTime: 58,
    holds: [
      { x: 0.50, y: 80, type: 'start' },
      { x: 0.34, y: 195, type: 'jug', color: '#38bdf8' },
      { x: 0.62, y: 230, type: 'crimp', color: '#facc15' },
      { x: 0.48, y: 355, type: 'sloper', color: '#fb7185' },
      { x: 0.26, y: 475, type: 'crimp', color: '#34d399' },
      { x: 0.66, y: 495, type: 'rest' },
      { x: 0.42, y: 615, type: 'sloper', color: '#38bdf8' },
      { x: 0.26, y: 745, type: 'jug', color: '#facc15' },
      { x: 0.58, y: 785, type: 'crimp', color: '#fb7185' },
      { x: 0.70, y: 910, type: 'sloper', color: '#34d399' },
      { x: 0.44, y: 980, type: 'rest' },
      { x: 0.26, y: 1105, type: 'crimp', color: '#facc15' },
      { x: 0.56, y: 1155, type: 'sloper', color: '#38bdf8' },
      { x: 0.70, y: 1280, type: 'jug', color: '#34d399' },
      { x: 0.42, y: 1350, type: 'rest' },
      { x: 0.50, y: 1475, type: 'summit' }
    ],
    obstacles: [
      { kind: 'swing', anchorX: 0.48, anchorY: 560, length: 155, radius: 18, speed: 1.85, maxAngle: 0.78, phase: 0 },
      { kind: 'slideX', y: 840, minX: 0.20, maxX: 0.80, radius: 19, speed: 1.9, phase: 0.9 },
      { kind: 'swing', anchorX: 0.50, anchorY: 1245, length: 150, radius: 18, speed: 2.0, maxAngle: 0.75, phase: 1.8 }
    ]
  }
];
