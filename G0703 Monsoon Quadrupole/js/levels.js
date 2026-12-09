(function (global) {
  'use strict';

  /**
   * 10 Distinct Levels for G0703: Monsoon Quadrupole
   * Logical canvas dimensions: 1280 x 720
   *
   * Each quadrupole has:
   * - id: string
   * - hotkey: '1'..'4'
   * - laneIndex: number | 'all' (which lane(s) it influences around its center)
   * - x, y: position on/around the winding tube
   * - radius: influence radius along the tube
   * - leverX, leverY: terrace control lever position (leverY > waterY => submerged!)
   * - tier: 'upper' | 'lower'
   * - initialPolarity: 1 (X-Pinch Cyan) | -1 (Z-Pinch Amber)
   * - strength: focusing/defocusing multiplier
   */
  const LEVELS = [
    // LEVEL 1: Guided starter stage
    {
      id: 1,
      name: 'Calm Terrace Starter',
      subtitle: 'Guided starter stage: master 4-pole alternating focus',
      badge: 'TUTORIAL',
      targetIons: 8,
      maxLosses: 5,
      spawnInterval: 2.35,
      ionSpeed: 132,
      turbulence: 14,
      defocusRate: 1.08,
      curvaturePush: 0.42,
      tidePeriod: 10.0,
      tideLowY: 700,
      tidePeakY: 505, // Gently reaches bottom terrace at 10s
      tideCrestDuration: 2.6,
      hasSplitter: false,
      hasSpillway: false,
      tip: 'Press SPACE (or click a lever) every ~0.7s to alternate Cyan (X-Pinch) & Amber (Z-Pinch)!',
      lanes: [
        {
          id: 'main',
          label: 'COLLECTOR',
          halfWidth: 42,
          points: [
            { x: 85, y: 280 },
            { x: 280, y: 245 },
            { x: 470, y: 315 },
            { x: 670, y: 235 },
            { x: 880, y: 315 },
            { x: 1060, y: 260 },
            { x: 1185, y: 270 }
          ]
        }
      ],
      quadrupoles: [
        {
          id: 'Q1',
          hotkey: '1',
          laneIndex: 0,
          x: 375,
          y: 280,
          radius: 155,
          leverX: 375,
          leverY: 165,
          tier: 'upper',
          initialPolarity: 1,
          strength: 1.05
        },
        {
          id: 'Q2',
          hotkey: '2',
          laneIndex: 0,
          x: 785,
          y: 278,
          radius: 165,
          leverX: 785,
          leverY: 540, // Lower terrace lever: dips underwater briefly every 10s!
          tier: 'lower',
          initialPolarity: 1,
          strength: 1.05
        }
      ],
      runoffs: []
    },

    // LEVEL 2: Complex dual-target challenge (matches prompt Level 2 Focus)
    {
      id: 2,
      name: 'Split-Lane Monsoon',
      subtitle: 'Dual-target challenge: split lanes & 10s submerged lower levers',
      badge: 'DUAL TARGET',
      targetIons: 12,
      maxLosses: 5,
      spawnInterval: 1.95,
      ionSpeed: 152,
      turbulence: 20,
      defocusRate: 0.95,
      curvaturePush: 0.6,
      tidePeriod: 10.0,
      tideLowY: 700,
      tidePeakY: 430,
      tideCrestDuration: 3.4,
      hasSplitter: true,
      splitterX: 340,
      splitterY: 350,
      hasSpillway: false,
      tip: 'Dual Lanes! Pre-align lower levers [2]/[3] before the 10s tide submerges them. [F] steers the splitter!',
      lanes: [
        {
          id: 'upper',
          label: 'UPPER TARGET',
          halfWidth: 36,
          points: [
            { x: 85, y: 350 },
            { x: 240, y: 350 },
            { x: 340, y: 350 },
            { x: 480, y: 225 },
            { x: 690, y: 185 },
            { x: 910, y: 245 },
            { x: 1075, y: 190 },
            { x: 1185, y: 205 }
          ]
        },
        {
          id: 'lower',
          label: 'LOWER TARGET',
          halfWidth: 36,
          points: [
            { x: 85, y: 350 },
            { x: 240, y: 350 },
            { x: 340, y: 350 },
            { x: 480, y: 480 },
            { x: 690, y: 530 },
            { x: 910, y: 470 },
            { x: 1075, y: 525 },
            { x: 1185, y: 510 }
          ]
        }
      ],
      quadrupoles: [
        {
          id: 'Q1',
          hotkey: '1',
          laneIndex: 0,
          x: 640,
          y: 195,
          radius: 175,
          leverX: 640,
          leverY: 108,
          tier: 'upper',
          initialPolarity: 1,
          strength: 1.15
        },
        {
          id: 'Q2',
          hotkey: '2',
          laneIndex: 1,
          x: 640,
          y: 520,
          radius: 175,
          leverX: 640,
          leverY: 595,
          tier: 'lower',
          initialPolarity: -1,
          strength: 1.15
        },
        {
          id: 'Q3',
          hotkey: '3',
          laneIndex: 'all',
          x: 985,
          y: 355,
          radius: 225,
          leverX: 985,
          leverY: 465,
          tier: 'lower',
          initialPolarity: 1,
          strength: 1.15
        }
      ],
      runoffs: [
        {
          laneIndex: 1,
          sNorm: 0.64,
          side: 1,
          radius: 34,
          period: 7.5,
          activeDuration: 2.6,
          phaseOffset: 2.0,
          label: 'RUNOFF OVERFLOW'
        }
      ]
    },

    // LEVEL 3: Horseshoe Bend Monsoon
    {
      id: 3,
      name: 'Horseshoe Bend Sluice',
      subtitle: 'Sharp U-bend centrifugal drift with spillway overflow',
      badge: 'CURVE',
      targetIons: 12,
      maxLosses: 4,
      spawnInterval: 1.85,
      ionSpeed: 162,
      turbulence: 22,
      defocusRate: 0.98,
      curvaturePush: 0.85,
      tidePeriod: 10.0,
      tideLowY: 700,
      tidePeakY: 425,
      tideCrestDuration: 3.5,
      hasSplitter: false,
      hasSpillway: true,
      spillwayX: 835,
      spillwayY: 360,
      tip: 'Use X-Pinch (Cyan) through sharp curves to counter centrifugal drift. [F] diverts spillway runoff!',
      lanes: [
        {
          id: 'horseshoe',
          label: 'COLLECTOR',
          halfWidth: 35,
          points: [
            { x: 95, y: 175 },
            { x: 380, y: 165 },
            { x: 760, y: 170 },
            { x: 1020, y: 235 },
            { x: 1055, y: 375 },
            { x: 920, y: 505 },
            { x: 560, y: 520 },
            { x: 260, y: 485 },
            { x: 120, y: 530 }
          ]
        }
      ],
      quadrupoles: [
        {
          id: 'Q1',
          hotkey: '1',
          laneIndex: 0,
          x: 470,
          y: 168,
          radius: 175,
          leverX: 470,
          leverY: 96,
          tier: 'upper',
          initialPolarity: 1,
          strength: 1.15
        },
        {
          id: 'Q2',
          hotkey: '2',
          laneIndex: 0,
          x: 1030,
          y: 345,
          radius: 185,
          leverX: 1150,
          leverY: 325,
          tier: 'upper',
          initialPolarity: -1,
          strength: 1.25
        },
        {
          id: 'Q3',
          hotkey: '3',
          laneIndex: 0,
          x: 560,
          y: 518,
          radius: 195,
          leverX: 560,
          leverY: 595,
          tier: 'lower',
          initialPolarity: 1,
          strength: 1.2
        }
      ],
      runoffs: [
        {
          x: 740,
          y: 512,
          radius: 44,
          period: 6.5,
          activeDuration: 2.5,
          phaseOffset: 1.0,
          divertible: true,
          altX: 740,
          altY: 340,
          label: 'SPILLWAY SURGE'
        }
      ]
    },

    // LEVEL 4: Twin Terrace Cascade
    {
      id: 4,
      name: 'Twin Terrace Cascade',
      subtitle: 'Staggered flood elevations submerge levers in two waves',
      badge: 'CASCADE',
      targetIons: 14,
      maxLosses: 4,
      spawnInterval: 1.75,
      ionSpeed: 168,
      turbulence: 24,
      defocusRate: 1.15,
      curvaturePush: 0.78,
      tidePeriod: 10.0,
      tideLowY: 700,
      tidePeakY: 385,
      tideCrestDuration: 3.3,
      hasSplitter: false,
      hasSpillway: false,
      tip: 'Lever [3] floods first, then lever [2]! Use upper lever [1] & [4] to rescue ions during peak crest.',
      lanes: [
        {
          id: 'cascade',
          label: 'COLLECTOR',
          halfWidth: 34,
          points: [
            { x: 85, y: 185 },
            { x: 260, y: 260 },
            { x: 430, y: 455 },
            { x: 640, y: 525 },
            { x: 830, y: 410 },
            { x: 990, y: 235 },
            { x: 1185, y: 245 }
          ]
        }
      ],
      quadrupoles: [
        {
          id: 'Q1',
          hotkey: '1',
          laneIndex: 0,
          x: 245,
          y: 255,
          radius: 165,
          leverX: 225,
          leverY: 145,
          tier: 'upper',
          initialPolarity: 1,
          strength: 1.2
        },
        {
          id: 'Q2',
          hotkey: '2',
          laneIndex: 0,
          x: 470,
          y: 475,
          radius: 175,
          leverX: 430,
          leverY: 425,
          tier: 'lower',
          initialPolarity: 1,
          strength: 1.25
        },
        {
          id: 'Q3',
          hotkey: '3',
          laneIndex: 0,
          x: 690,
          y: 500,
          radius: 195,
          leverX: 700,
          leverY: 590,
          tier: 'lower',
          initialPolarity: 1,
          strength: 1.25
        },
        {
          id: 'Q4',
          hotkey: '4',
          laneIndex: 0,
          x: 930,
          y: 290,
          radius: 205,
          leverX: 970,
          leverY: 135,
          tier: 'upper',
          initialPolarity: -1,
          strength: 1.25
        }
      ],
      runoffs: [
        {
          laneIndex: 0,
          sNorm: 0.43,
          side: 1,
          radius: 34,
          period: 6.0,
          activeDuration: 2.3,
          phaseOffset: 0.5,
          label: 'TERRACE RUNOFF'
        },
        {
          laneIndex: 0,
          sNorm: 0.68,
          side: -1,
          radius: 34,
          period: 6.0,
          activeDuration: 2.3,
          phaseOffset: 3.5,
          label: 'SPILL RUNOFF'
        }
      ]
    },

    // LEVEL 5: The Monsoon Bottleneck
    {
      id: 5,
      name: 'The Monsoon Bottleneck',
      subtitle: 'Tight venturi throat requires crisp centered resonance',
      badge: 'PRECISION',
      targetIons: 14,
      maxLosses: 4,
      spawnInterval: 1.7,
      ionSpeed: 175,
      turbulence: 25,
      defocusRate: 1.24,
      curvaturePush: 0.72,
      tidePeriod: 10.0,
      tideLowY: 700,
      tidePeakY: 410,
      tideCrestDuration: 3.8,
      hasSplitter: false,
      hasSpillway: false,
      tip: 'The tube narrows sharply at the center! Alternate rapidly through [1] & [2] before the throat.',
      lanes: [
        {
          id: 'venturi',
          label: 'COLLECTOR',
          halfWidth: 40,
          bottleneck: { sMin: 0.36, sMax: 0.64, minHalfWidth: 21 },
          points: [
            { x: 85, y: 310 },
            { x: 270, y: 215 },
            { x: 470, y: 350 },
            { x: 640, y: 355 },
            { x: 820, y: 350 },
            { x: 1015, y: 470 },
            { x: 1185, y: 340 }
          ]
        }
      ],
      quadrupoles: [
        {
          id: 'Q1',
          hotkey: '1',
          laneIndex: 0,
          x: 295,
          y: 235,
          radius: 170,
          leverX: 295,
          leverY: 120,
          tier: 'upper',
          initialPolarity: 1,
          strength: 1.3
        },
        {
          id: 'Q2',
          hotkey: '2',
          laneIndex: 0,
          x: 560,
          y: 352,
          radius: 175,
          leverX: 560,
          leverY: 475,
          tier: 'lower',
          initialPolarity: 1,
          strength: 1.35
        },
        {
          id: 'Q3',
          hotkey: '3',
          laneIndex: 0,
          x: 925,
          y: 420,
          radius: 185,
          leverX: 925,
          leverY: 565,
          tier: 'lower',
          initialPolarity: 1,
          strength: 1.3
        }
      ],
      runoffs: [
        {
          laneIndex: 0,
          sNorm: 0.48,
          side: 1,
          radius: 26,
          period: 7.0,
          activeDuration: 2.0,
          phaseOffset: 2.2,
          label: 'THROAT SURGE'
        }
      ]
    },

    // LEVEL 6: Cross-Current Switchback
    {
      id: 6,
      name: 'Cross-Current Switchback',
      subtitle: 'S-curve gauntlet with active spillway diverter gate',
      badge: 'SWITCHBACK',
      targetIons: 16,
      maxLosses: 4,
      spawnInterval: 1.6,
      ionSpeed: 182,
      turbulence: 26,
      defocusRate: 1.0,
      curvaturePush: 0.85,
      tidePeriod: 10.0,
      tideLowY: 700,
      tidePeakY: 400,
      tideCrestDuration: 3.3,
      hasSplitter: false,
      hasSpillway: true,
      spillwayX: 640,
      spillwayY: 340,
      tip: 'Watch the runoff warnings! Press [F] to flip the spillway away from approaching ions.',
      lanes: [
        {
          id: 'switchback',
          label: 'COLLECTOR',
          halfWidth: 33,
          points: [
            { x: 90, y: 175 },
            { x: 390, y: 165 },
            { x: 560, y: 270 },
            { x: 420, y: 405 },
            { x: 640, y: 525 },
            { x: 920, y: 455 },
            { x: 840, y: 265 },
            { x: 1050, y: 195 },
            { x: 1185, y: 215 }
          ]
        }
      ],
      quadrupoles: [
        {
          id: 'Q1',
          hotkey: '1',
          laneIndex: 0,
          x: 410,
          y: 180,
          radius: 170,
          leverX: 410,
          leverY: 95,
          tier: 'upper',
          initialPolarity: 1,
          strength: 1.25
        },
        {
          id: 'Q2',
          hotkey: '2',
          laneIndex: 0,
          x: 495,
          y: 445,
          radius: 175,
          leverX: 350,
          leverY: 545,
          tier: 'lower',
          initialPolarity: -1,
          strength: 1.3
        },
        {
          id: 'Q3',
          hotkey: '3',
          laneIndex: 0,
          x: 845,
          y: 455,
          radius: 175,
          leverX: 880,
          leverY: 580,
          tier: 'lower',
          initialPolarity: 1,
          strength: 1.3
        },
        {
          id: 'Q4',
          hotkey: '4',
          laneIndex: 0,
          x: 960,
          y: 225,
          radius: 180,
          leverX: 985,
          leverY: 115,
          tier: 'upper',
          initialPolarity: -1,
          strength: 1.3
        }
      ],
      runoffs: [
        {
          x: 640,
          y: 522,
          radius: 44,
          period: 5.5,
          activeDuration: 2.6,
          phaseOffset: 0.0,
          divertible: true,
          altX: 640,
          altY: 395,
          label: 'CROSS-CURRENT'
        }
      ]
    },

    // LEVEL 7: Split-Triad Delta
    {
      id: 7,
      name: 'Split-Triad Delta',
      subtitle: 'Three terraced branches converge across flooded delta sluices',
      badge: 'TRIAD DELTA',
      targetIons: 16,
      maxLosses: 4,
      spawnInterval: 1.55,
      ionSpeed: 186,
      turbulence: 28,
      defocusRate: 1.15,
      curvaturePush: 0.85,
      tidePeriod: 10.0,
      tideLowY: 700,
      tidePeakY: 405,
      tideCrestDuration: 4.0,
      hasSplitter: true,
      splitterX: 285,
      splitterY: 355,
      hasSpillway: false,
      tip: 'Three delta lanes! Press [F] to route incoming ions into Upper, Mid, or Lower channels.',
      lanes: [
        {
          id: 'top',
          label: 'NORTH GATE',
          halfWidth: 31,
          points: [
            { x: 85, y: 355 },
            { x: 285, y: 355 },
            { x: 460, y: 180 },
            { x: 740, y: 155 },
            { x: 1010, y: 215 },
            { x: 1185, y: 185 }
          ]
        },
        {
          id: 'mid',
          label: 'CENTER GATE',
          halfWidth: 31,
          points: [
            { x: 85, y: 355 },
            { x: 285, y: 355 },
            { x: 510, y: 350 },
            { x: 770, y: 310 },
            { x: 1010, y: 365 },
            { x: 1185, y: 355 }
          ]
        },
        {
          id: 'bot',
          label: 'SOUTH GATE',
          halfWidth: 31,
          points: [
            { x: 85, y: 355 },
            { x: 285, y: 355 },
            { x: 460, y: 525 },
            { x: 740, y: 555 },
            { x: 1010, y: 495 },
            { x: 1185, y: 530 }
          ]
        }
      ],
      quadrupoles: [
        {
          id: 'Q1',
          hotkey: '1',
          laneIndex: 0,
          x: 640,
          y: 162,
          radius: 195,
          leverX: 640,
          leverY: 92,
          tier: 'upper',
          initialPolarity: 1,
          strength: 1.3
        },
        {
          id: 'Q2',
          hotkey: '2',
          laneIndex: 1,
          x: 660,
          y: 325,
          radius: 195,
          leverX: 660,
          leverY: 245,
          tier: 'upper',
          initialPolarity: -1,
          strength: 1.3
        },
        {
          id: 'Q3',
          hotkey: '3',
          laneIndex: 2,
          x: 640,
          y: 545,
          radius: 195,
          leverX: 640,
          leverY: 612,
          tier: 'lower',
          initialPolarity: 1,
          strength: 1.35
        },
        {
          id: 'Q4',
          hotkey: '4',
          laneIndex: 'all',
          x: 1005,
          y: 360,
          radius: 235,
          leverX: 1005,
          leverY: 465,
          tier: 'lower',
          initialPolarity: -1,
          strength: 1.3
        }
      ],
      runoffs: [
        {
          laneIndex: 2,
          sNorm: 0.69,
          side: 1,
          radius: 32,
          period: 6.2,
          activeDuration: 2.6,
          phaseOffset: 1.5,
          label: 'DELTA OVERFLOW'
        }
      ]
    },

    // LEVEL 8: Rapid Pulse Gauntlet
    {
      id: 8,
      name: 'Rapid Pulse Gauntlet',
      subtitle: 'High-velocity ion sprint with rapid RF alternating cadence',
      badge: 'SPRINT',
      targetIons: 18,
      maxLosses: 4,
      spawnInterval: 1.35,
      ionSpeed: 218,
      turbulence: 30,
      defocusRate: 1.3,
      curvaturePush: 0.95,
      tidePeriod: 10.0,
      tideLowY: 700,
      tidePeakY: 390,
      tideCrestDuration: 4.0,
      hasSplitter: false,
      hasSpillway: false,
      tip: 'High-speed sports sprint! Tap SPACE quickly in rhythm to stabilize fast-moving ions.',
      lanes: [
        {
          id: 'sprint',
          label: 'COLLECTOR',
          halfWidth: 30,
          points: [
            { x: 80, y: 240 },
            { x: 260, y: 455 },
            { x: 470, y: 210 },
            { x: 690, y: 495 },
            { x: 910, y: 215 },
            { x: 1080, y: 390 },
            { x: 1190, y: 315 }
          ]
        }
      ],
      quadrupoles: [
        {
          id: 'Q1',
          hotkey: '1',
          laneIndex: 0,
          x: 260,
          y: 440,
          radius: 175,
          leverX: 250,
          leverY: 560,
          tier: 'lower',
          initialPolarity: 1,
          strength: 1.4
        },
        {
          id: 'Q2',
          hotkey: '2',
          laneIndex: 0,
          x: 475,
          y: 225,
          radius: 175,
          leverX: 475,
          leverY: 112,
          tier: 'upper',
          initialPolarity: 1,
          strength: 1.4
        },
        {
          id: 'Q3',
          hotkey: '3',
          laneIndex: 0,
          x: 690,
          y: 480,
          radius: 175,
          leverX: 690,
          leverY: 585,
          tier: 'lower',
          initialPolarity: 1,
          strength: 1.45
        },
        {
          id: 'Q4',
          hotkey: '4',
          laneIndex: 0,
          x: 915,
          y: 230,
          radius: 185,
          leverX: 915,
          leverY: 118,
          tier: 'upper',
          initialPolarity: -1,
          strength: 1.45
        }
      ],
      runoffs: [
        {
          laneIndex: 0,
          sNorm: 0.44,
          side: 1,
          radius: 30,
          period: 5.0,
          activeDuration: 2.0,
          phaseOffset: 0.5,
          label: 'SURGE WAVE'
        },
        {
          laneIndex: 0,
          sNorm: 0.69,
          side: -1,
          radius: 30,
          period: 5.0,
          activeDuration: 2.0,
          phaseOffset: 3.0,
          label: 'SURGE WAVE'
        }
      ]
    },

    // LEVEL 9: High-Water Labyrinth
    {
      id: 9,
      name: 'High-Water Labyrinth',
      subtitle: 'Deep monsoon flood submerges 3 of 4 levers every ten seconds',
      badge: 'DEEP FLOOD',
      targetIons: 18,
      maxLosses: 4,
      spawnInterval: 1.45,
      ionSpeed: 204,
      turbulence: 29,
      defocusRate: 1.05,
      curvaturePush: 0.9,
      tidePeriod: 10.0,
      tideLowY: 700,
      tidePeakY: 345, // Very high flood! Submerges Q2, Q3, Q4!
      tideCrestDuration: 3.1,
      hasSplitter: false,
      hasSpillway: true,
      spillwayX: 640,
      spillwayY: 215,
      tip: 'Extreme 10s Tide! Only lever [1] stays dry at peak flood—pre-set [2][3][4] early!',
      lanes: [
        {
          id: 'labyrinth',
          label: 'COLLECTOR',
          halfWidth: 31,
          bottleneck: { sMin: 0.65, sMax: 0.85, minHalfWidth: 23 },
          points: [
            { x: 90, y: 180 },
            { x: 310, y: 175 },
            { x: 460, y: 390 },
            { x: 300, y: 535 },
            { x: 640, y: 550 },
            { x: 870, y: 410 },
            { x: 1050, y: 485 },
            { x: 1185, y: 330 }
          ]
        }
      ],
      quadrupoles: [
        {
          id: 'Q1',
          hotkey: '1',
          laneIndex: 0,
          x: 310,
          y: 185,
          radius: 175,
          leverX: 310,
          leverY: 100,
          tier: 'upper',
          initialPolarity: 1,
          strength: 1.45
        },
        {
          id: 'Q2',
          hotkey: '2',
          laneIndex: 0,
          x: 415,
          y: 445,
          radius: 180,
          leverX: 255,
          leverY: 430,
          tier: 'lower',
          initialPolarity: -1,
          strength: 1.4
        },
        {
          id: 'Q3',
          hotkey: '3',
          laneIndex: 0,
          x: 660,
          y: 540,
          radius: 190,
          leverX: 660,
          leverY: 615,
          tier: 'lower',
          initialPolarity: 1,
          strength: 1.4
        },
        {
          id: 'Q4',
          hotkey: '4',
          laneIndex: 0,
          x: 970,
          y: 450,
          radius: 190,
          leverX: 985,
          leverY: 570,
          tier: 'lower',
          initialPolarity: -1,
          strength: 1.45
        }
      ],
      runoffs: [
        {
          x: 535,
          y: 542,
          radius: 42,
          period: 5.5,
          activeDuration: 2.4,
          phaseOffset: 0.0,
          divertible: true,
          altX: 640,
          altY: 360,
          label: 'LABYRINTH FLOOD'
        }
      ]
    },

    // LEVEL 10: Grand Monsoon Finale
    {
      id: 10,
      name: 'Grand Monsoon Finale',
      subtitle: 'Championship dual-lane venturi sluice under full storm tide',
      badge: 'FINALE',
      targetIons: 22,
      maxLosses: 4,
      spawnInterval: 1.3,
      ionSpeed: 212,
      turbulence: 31,
      defocusRate: 1.18,
      curvaturePush: 0.96,
      tidePeriod: 10.0,
      tideLowY: 700,
      tidePeakY: 375,
      tideCrestDuration: 4.0,
      hasSplitter: true,
      splitterX: 295,
      splitterY: 350,
      hasSpillway: false,
      tip: 'Championship Finale! Balance split lanes, dodge twin runoff waves, and master the 10s surge!',
      lanes: [
        {
          id: 'upper_finale',
          label: 'ALPHA GATE',
          halfWidth: 32,
          bottleneck: { sMin: 0.45, sMax: 0.7, minHalfWidth: 24 },
          points: [
            { x: 80, y: 350 },
            { x: 295, y: 350 },
            { x: 465, y: 185 },
            { x: 710, y: 155 },
            { x: 925, y: 270 },
            { x: 1075, y: 175 },
            { x: 1190, y: 205 }
          ]
        },
        {
          id: 'lower_finale',
          label: 'OMEGA GATE',
          halfWidth: 32,
          bottleneck: { sMin: 0.45, sMax: 0.7, minHalfWidth: 24 },
          points: [
            { x: 80, y: 350 },
            { x: 295, y: 350 },
            { x: 465, y: 525 },
            { x: 710, y: 560 },
            { x: 925, y: 445 },
            { x: 1075, y: 545 },
            { x: 1190, y: 510 }
          ]
        }
      ],
      quadrupoles: [
        {
          id: 'Q1',
          hotkey: '1',
          laneIndex: 0,
          x: 585,
          y: 165,
          radius: 195,
          leverX: 585,
          leverY: 90,
          tier: 'upper',
          initialPolarity: 1,
          strength: 1.45
        },
        {
          id: 'Q2',
          hotkey: '2',
          laneIndex: 1,
          x: 585,
          y: 545,
          radius: 195,
          leverX: 585,
          leverY: 615,
          tier: 'lower',
          initialPolarity: -1,
          strength: 1.45
        },
        {
          id: 'Q3',
          hotkey: '3',
          laneIndex: 'all',
          x: 880,
          y: 355,
          radius: 225,
          leverX: 880,
          leverY: 465,
          tier: 'lower',
          initialPolarity: 1,
          strength: 1.45
        },
        {
          id: 'Q4',
          hotkey: '4',
          laneIndex: 'all',
          x: 1070,
          y: 355,
          radius: 235,
          leverX: 1095,
          leverY: 295,
          tier: 'upper',
          initialPolarity: -1,
          strength: 1.45
        }
      ],
      runoffs: [
        {
          laneIndex: 0,
          sNorm: 0.38,
          side: -1,
          radius: 28,
          period: 5.8,
          activeDuration: 2.3,
          phaseOffset: 0.4,
          label: 'UPPER RUNOFF'
        },
        {
          laneIndex: 1,
          sNorm: 0.74,
          side: 1,
          radius: 28,
          period: 5.8,
          activeDuration: 2.3,
          phaseOffset: 3.3,
          label: 'LOWER RUNOFF'
        }
      ]
    }
  ];

  global.MonsoonLevels = LEVELS;
})(window);
