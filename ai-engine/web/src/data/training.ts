import type { ComponentBasis, ComponentId, JointId } from './components'

export type TrainingStage = 'disassembly' | 'repair' | 'reassembly' | 'verify'

export type TrainingStepKind =
  | 'prepare'
  | 'unscrew'
  | 'remove'
  | 'inspect'
  | 'replace'
  | 'apply'
  | 'reassemble'
  | 'verify'

export interface TrainingQuiz {
  prompt: string
  options: string[]
  answer: number
  explanation: string
}

export interface JogMove {
  joint: JointId
  degrees: number
}

export interface TrainingStep {
  id: string
  kind: TrainingStepKind
  title: string
  instruction: string
  why: string
  actionLabel?: string
  detailName?: string
  basis?: ComponentBasis
  tool?: string
  spec?: string
  torque?: string
  count?: number
  warning?: string
  explode?: boolean
  jog?: JogMove
  quiz?: TrainingQuiz
}

export interface DiagnosticCheck {
  id: string
  label: string
  detail: string
  finding: string
  detailName?: string
  basis?: ComponentBasis
  jog?: JogMove
}

export interface FaultCandidate {
  id: string
  label: string
  correct?: boolean
  feedback: string
}

export interface TrainingScenario {
  id: string
  joint: ComponentId
  title: string
  subtitle: string
  faultCode: string
  difficulty: 'Foundation' | 'Intermediate' | 'Advanced'
  durationMin: number
  symptoms: string[]
  checks: DiagnosticCheck[]
  candidates: FaultCandidate[]
  rootCause: string
  faultDetailName: string
  disassembly: TrainingStep[]
  repair: TrainingStep[]
  reassembly: TrainingStep[]
  verify: TrainingStep[]
  takeaways: string[]
}

export const TRAINING_SOURCE = 'ABB IRB 2600 product manual 3HAC035504'

export const TRAINING_SCENARIOS: TrainingScenario[] = [
  {
    id: 'j5-wrist-bearing',
    joint: 'J5',
    title: 'J5 wrist · oil weep & rough rotation',
    subtitle: 'Wrist gearbox bearing wiped out after oil loss past the wrist O-ring',
    faultCode: 'SIM-J5-07',
    difficulty: 'Advanced',
    durationMin: 14,
    symptoms: [
      'Operator reports a grinding noise from the wrist during J5 and J6 motion.',
      'Oil film around the wrist unit mount on the upper arm.',
      'J5 runs hot after a few minutes and feels rough when jogged.',
    ],
    checks: [
      {
        id: 'j5-lube-check',
        label: 'Inspect the wrist seam for oil loss',
        detail:
          'Wipe the J5 wrist unit mount dry, then jog J5 ±30° and watch the joint line between the wrist unit and the armhouse.',
        finding:
          'Fresh oil weeps out at the wrist O-ring joint and the oil plug confirms the wrist gearbox is low. The seal has failed.',
        detailName: 'J5_wrist_oring',
        jog: { joint: 'J5', degrees: 30 },
      },
      {
        id: 'j5-jog-check',
        label: 'Jog J5 and listen for roughness',
        detail:
          'Jog J5 slowly through its travel and listen at the wrist housing, not at the motor.',
        finding:
          'A gritty rumble follows the shaft speed through the whole sweep. It is downstream of the motor pinion, inside the wrist gearbox.',
        detailName: 'J5_bearing',
        jog: { joint: 'J5', degrees: -35 },
      },
      {
        id: 'j5-damper-check',
        label: 'Check the axis-5 damper',
        detail:
          'Inspect the damper rubber and its M8x20 screw on the upper arm.',
        finding:
          'The damper rubber is intact and its screw is tight. The end-stop bumper is not the source of the noise.',
        detailName: 'J5_damper_rubber',
      },
      {
        id: 'j5-motor-check',
        label: 'Check the axis-5 motor mount',
        detail:
          'Check the 4× M6x16 motor screws and the motor O-ring for weeping or movement.',
        finding:
          'All four M6x16 screws are tight and the motor O-ring is dry. The motor mount is excluded.',
        detailName: 'J5_bolts_motor_mount',
      },
    ],
    candidates: [
      {
        id: 'c-damper',
        label: 'Worn J5 damper rubber',
        feedback:
          'The damper only cushions the axis-5 end stop. The noise follows shaft speed through the whole sweep and the damper checks out tight.',
      },
      {
        id: 'c-bearing',
        label: 'Failed wrist gearbox bearing + leaking wrist O-ring',
        correct: true,
        feedback:
          'Correct. Roughness downstream of the motor pinion, heat, and oil weeping past the wrist O-ring point to the wrist gearbox bearing running without lubrication.',
      },
      {
        id: 'c-motor',
        label: 'Loose J5 motor mount',
        feedback:
          'A loose motor mount would show movement and a wet O-ring at the 4× M6x16 screws. They are tight, so follow the drive train downstream.',
      },
    ],
    rootCause:
      'Oil loss past the J5 wrist O-ring starved the wrist gearbox bearing. The bearing races are pitted and rough.',
    faultDetailName: 'J5_bearing',
    disassembly: [
      {
        id: 'j5-lockout',
        kind: 'prepare',
        title: 'Isolate and support the wrist',
        instruction:
          'Switch off the controller, apply lockout-tagout, and support the wrist and tooling so nothing can drop when the 5 mount screws are released.',
        why: 'The wrist unit carries the tool load. Releasing its mount screws without support lets the wrist swing or drop.',
        tool: 'LOTO kit + wrist support',
        actionLabel: 'Lock out & support',
        warning: 'Never release a joint screw while the robot is powered or unsupported.',
      },
      {
        id: 'j5-drain-oil',
        kind: 'prepare',
        title: 'Remove the tool and drain the wrist oil',
        instruction:
          'Remove the tool from the J6 flange. Put a tray under the wrist, unscrew the J5 oil plug and let the shared wrist gearbox drain.',
        why: 'Axes 5 and 6 share an oil-filled wrist gearbox. Draining first stops oil spilling into the armhouse when the wrist unit comes off.',
        detailName: 'J5_oil_plug',
        basis: 'schematic',
        tool: 'Oil tray + catch bottle',
        actionLabel: 'Drain wrist oil',
        explode: true,
      },
      {
        id: 'j5-wrist-bolts',
        kind: 'unscrew',
        title: 'Loosen the 5 wrist mount screws',
        instruction:
          'Unscrew the 5× M8x20 wrist unit screws in a cross pattern, one turn at a time, then remove them.',
        why: 'The wrist unit is clamped by 5× M8x20 screws and 5 conical spring washers 8.4x18x2. Backing them out evenly stops the flange binding on its locating spigot.',
        detailName: 'J5_bolts_wrist_mount',
        spec: '5× M8x20',
        count: 5,
        actionLabel: 'Loosen screw',
        tool: '6 mm hex socket',
        warning: 'Loosen in a cross pattern, not around the circle — it keeps the flange square.',
        explode: true,
      },
      {
        id: 'j5-washers',
        kind: 'remove',
        title: 'Capture the 5 conical spring washers',
        instruction:
          'Lift out the 5× conical spring washers 8.4x18x2 and keep them in order for new replacements on reassembly.',
        why: 'Conical spring washers keep clamp load on the wrist joint. Reused, flattened washers let the mount loosen and the wrist shift.',
        detailName: 'J5_conical_washers_5x',
        spec: '5× conical spring washer 8.4x18x2',
        actionLabel: 'Collect washers',
        explode: true,
      },
      {
        id: 'j5-wrist-unit',
        kind: 'remove',
        title: 'Withdraw the wrist unit',
        instruction:
          'Slide the wrist unit straight off the armhouse spigot and place it on a clean bench.',
        why: 'The unit carries the wrist gearbox and bearing. Pulling it straight avoids loading the O-ring groove.',
        detailName: 'J5_wrist_unit_mount_ring',
        tool: 'Clean bench',
        actionLabel: 'Withdraw wrist unit',
        explode: true,
      },
      {
        id: 'j5-oring',
        kind: 'remove',
        title: 'Remove and inspect the wrist O-ring',
        instruction:
          'Prise out the wrist O-ring and check it for nicks, flat spots or hardening.',
        why: 'A swollen, nicked or flattened O-ring is the classic path for lube loss and explains why the bearing ran dry.',
        detailName: 'J5_wrist_oring',
        actionLabel: 'Remove O-ring',
        explode: true,
        quiz: {
          prompt: 'Why does the wrist O-ring matter to the bearing?',
          options: [
            'It seals gearbox oil in the wrist unit — a bad seal starves the bearing',
            'It locks the 5 wrist mount screws',
            'It sets the bearing preload',
          ],
          answer: 0,
          explanation:
            'The O-ring keeps the shared wrist gearbox oil around the bearing. Once it leaks, the bearing runs dry, overheats and pits.',
        },
      },
      {
        id: 'j5-cap-bolts',
        kind: 'unscrew',
        title: 'Unscrew the 6 bearing-cap screws',
        instruction:
          'Working around the cap in a cross pattern, loosen the 6× M4x10 bearing cap screws.',
        why: 'The cap clamps the bearing outer race. Uneven release tips the cap and can distort its sealing face.',
        detailName: 'J5_bolts_bearing_cap',
        basis: 'schematic',
        spec: '6× M4x10',
        count: 6,
        actionLabel: 'Loosen screw',
        tool: '3 mm hex key',
        explode: true,
      },
      {
        id: 'j5-cap',
        kind: 'remove',
        title: 'Lift off the bearing cap',
        instruction: 'Lift the bearing cap straight off the gearbox housing.',
        why: 'With the cap off you can see the bearing outer race and the oil cavity around it.',
        detailName: 'J5_bearing_cap',
        basis: 'schematic',
        actionLabel: 'Remove cap',
        explode: true,
      },
      {
        id: 'j5-bearing',
        kind: 'remove',
        title: 'Extract the wrist gearbox bearing',
        instruction:
          'Pull the bearing from the gearbox housing and inspect its races and cage.',
        why: 'This is the spot the diagnosis pointed to. A dry, discoloured bearing confirms the fault.',
        detailName: 'J5_bearing',
        basis: 'schematic',
        tool: 'Bearing puller',
        actionLabel: 'Extract bearing',
        warning: 'If the bearing is tight in the housing, use a proper puller — never lever against the gearbox sealing face.',
        explode: true,
      },
    ],
    repair: [
      {
        id: 'j5-inspect-bearing',
        kind: 'inspect',
        title: 'Confirm the fault on the bench',
        instruction:
          'Wipe the bearing clean and check the inner race, outer race and cage. Look for heat marks in the housing bore.',
        why: 'Pitted, blued or rough races confirm oil starvation. Shiny wear would instead suggest misalignment.',
        detailName: 'J5_bearing',
        basis: 'schematic',
        actionLabel: 'Inspect bearing race',
        explode: true,
        quiz: {
          prompt: 'The bearing race is pitted and blue-brown. What does the discolouration tell you?',
          options: [
            'Overheating — consistent with oil starvation',
            'Normal assembly grease',
            'Too much clamp load from the cap screws',
          ],
          answer: 0,
          explanation:
            'Heat tints steel blue and brown. Together with the leaking O-ring, it confirms the bearing ran dry.',
        },
      },
      {
        id: 'j5-fit-bearing',
        kind: 'replace',
        title: 'Fit the new wrist gearbox bearing',
        instruction:
          'Press the new bearing into the J5 gearbox housing, seating it squarely against its shoulder.',
        why: 'Press on the race being fitted, never through the balls. A cocked bearing will feel rough and fail early.',
        detailName: 'J5_bearing',
        basis: 'schematic',
        spec: 'New J5 bearing',
        tool: 'Bearing press + driver',
        actionLabel: 'Fit new bearing',
        explode: true,
      },
      {
        id: 'j5-new-oring',
        kind: 'replace',
        title: 'Fit a new wrist O-ring',
        instruction:
          'Lubricate a new wrist O-ring with clean gearbox oil and seat it in the wrist unit groove without twisting.',
        why: 'The O-ring is the oil seal that triggered this failure. A dry or twisted O-ring nicks and leaks again.',
        detailName: 'J5_wrist_oring',
        spec: 'New wrist O-ring',
        actionLabel: 'Seat new O-ring',
        explode: true,
      },
      {
        id: 'j5-fill-oil',
        kind: 'apply',
        title: 'Clean the faces and refill the wrist gearbox',
        instruction:
          'Clean the sealing faces, refit the oil plug with its sealing washer and fill the wrist gearbox with the oil specified in ABB 3HAC035504 to the correct level.',
        why: 'A dry gearbox must never go back together empty. The refill restores the oil film the new bearing needs.',
        detailName: 'J5_oil_plug',
        basis: 'schematic',
        tool: 'Oil grade per ABB 3HAC035504',
        actionLabel: 'Refill wrist gearbox',
        explode: true,
      },
    ],
    reassembly: [
      {
        id: 'j5-cap-refit',
        kind: 'reassemble',
        title: 'Refit the bearing cap',
        instruction:
          'Seat the bearing cap and run in the 6× M4x10 screws finger-tight in a cross pattern, then torque them in two passes.',
        why: 'Cross-pattern torque seats the cap evenly so the bearing outer race is not distorted.',
        detailName: 'J5_bolts_bearing_cap',
        basis: 'schematic',
        spec: '6× M4x10',
        torque: 'Torque per ABB 3HAC035504',
        count: 6,
        actionLabel: 'Tighten screw',
        explode: true,
      },
      {
        id: 'j5-refit-wrist',
        kind: 'reassemble',
        title: 'Refit the wrist unit with new washers',
        instruction:
          'Fit 5 new conical spring washers and 5× M8x20 screws. Run them down in a cross pattern, then torque evenly.',
        why: 'The wrist mount relies on the conical washers to hold clamp load under dynamic wrist loads.',
        detailName: 'J5_bolts_wrist_mount',
        spec: '5× M8x20 + 5× conical spring washers 8.4x18x2',
        torque: 'Torque per ABB 3HAC035504',
        count: 5,
        actionLabel: 'Tighten screw',
        explode: true,
        quiz: {
          prompt: 'Why fit new conical spring washers instead of reusing the old ones?',
          options: [
            'They maintain clamp load — flattened washers let the joint loosen',
            'They are colour-coded for torque',
            'They line up the oil holes',
          ],
          answer: 0,
          explanation:
            'Conical spring washers act as springs that keep the bolted joint tight. Once flattened they lose that reserve.',
        },
      },
      {
        id: 'j5-damper-recheck',
        kind: 'reassemble',
        title: 'Recheck the damper and refit the tool',
        instruction:
          'Confirm the damper rubber and its M8x20 screw are secure and the oil plug is leak-free, then refit the tool on the J6 flange.',
        why: 'A quick final check of the end-stop hardware prevents a second trip to the robot.',
        detailName: 'J5_damper_screw',
        spec: '1× M8x20 damper screw',
        actionLabel: 'Check & refit tool',
        explode: false,
      },
    ],
    verify: [
      {
        id: 'j5-jog-verify',
        kind: 'verify',
        title: 'Jog J5 and J6 through full travel',
        instruction:
          'Power up in manual reduced speed, jog J5 and J6 through their range and listen for the rough rumble.',
        why: 'The repair is proven by the symptom disappearing: smooth, quiet rotation.',
        detailName: 'J5_bearing',
        basis: 'schematic',
        jog: { joint: 'J5', degrees: 35 },
        actionLabel: 'Run jog test',
      },
      {
        id: 'j5-leak-check',
        kind: 'verify',
        title: 'Run a leak check',
        instruction:
          'Run J5 for several cycles, then inspect the wrist joint seam and the oil plug for weeping.',
        why: 'Heat and motion expose a badly seated O-ring or a loose plug.',
        detailName: 'J5_wrist_oring',
        actionLabel: 'Run leak check',
      },
      {
        id: 'j5-heat-check',
        kind: 'verify',
        title: 'Check temperature and document',
        instruction:
          'Confirm the wrist housing runs at normal temperature and record the repair and replaced parts in the maintenance log.',
        why: 'A cool, dry joint confirms oil is staying in and the new bearing is running clean.',
        detailName: 'J5_gearbox_housing',
        basis: 'schematic',
        actionLabel: 'Complete lab',
      },
    ],
    takeaways: [
      'Roughness that follows shaft speed plus oil weeping at the J5 seam means the wrist gearbox bearing is running dry.',
      'Order of access: 5× M8x20 wrist screws → 5 conical spring washers → wrist O-ring → wrist unit → 6× M4x10 cap screws → bearing.',
      'Always fit a new O-ring, new conical spring washers, and refill the gearbox before running.',
      'Torque values and oil grade come from ABB manual 3HAC035504; the cap and plug positions in the model are schematic.',
    ],
  },
  {
    id: 'j4-tubular-bearing',
    joint: 'J4',
    title: 'J4 tubular unit · knocking under roll',
    subtitle: 'Collapsed front support bearing in the 30 kg tubular shaft unit',
    faultCode: 'SIM-J4-12',
    difficulty: 'Intermediate',
    durationMin: 12,
    symptoms: [
      'Rhythmic knock from the forearm whenever J4 rolls, worse under load.',
      'Visible free play at the wrist end when the tool is rocked by hand.',
      'No oil weep; the motor current looks normal.',
    ],
    checks: [
      {
        id: 'j4-backlash-check',
        label: 'Measure J4 backlash at the tool flange',
        detail:
          'Lock the arm, mount a dial gauge on the J6 flange and rock J4 by hand.',
        finding:
          'About 2 mm of free play at the flange. Radial looseness on a roll joint points to a shaft support bearing, not the motor.',
        detailName: 'J4_tubular_shaft_axis4',
        basis: 'schematic',
      },
      {
        id: 'j4-jog-check',
        label: 'Jog J4 and listen along the forearm',
        detail: 'Jog J4 ±40° and listen over the tubular shaft unit flange.',
        finding:
          'The knock is loudest over the tubular unit and happens once per direction change — classic bearing play.',
        detailName: 'J4_tubular_unit_flange',
        jog: { joint: 'J4', degrees: 40 },
      },
      {
        id: 'j4-motor-check',
        label: 'Check the J4 motor mount',
        detail: 'Check the 4× M6x16 motor screws and the motor O-ring.',
        finding:
          'All four M6x16 screws are tight and the O-ring is dry. The motor is mounted correctly.',
        detailName: 'J4_bolts_motor_mount',
      },
      {
        id: 'j4-oil-check',
        label: 'Check the J4 gearbox oil plug',
        detail: 'Inspect the axis-4 gearbox oil plug for weeping or damage.',
        finding:
          'The plug is tight and dry, so there is no external oil loss. The knock is mechanical, inside the tubular unit.',
        detailName: 'J4_oil_plug',
        basis: 'schematic',
      },
    ],
    candidates: [
      {
        id: 'c-motor-mount',
        label: 'Loose J4 motor mount screws',
        feedback:
          'The 4× M6x16 screws are tight and the O-ring is dry. A loose motor would also knock under acceleration, not at the flange.',
      },
      {
        id: 'c-bearing',
        label: 'Collapsed front support bearing in the J4 tubular unit',
        correct: true,
        feedback:
          'Correct. Free play at the flange, a knock over the tubular unit and a tight motor point inside the 30 kg tubular shaft unit: the front support bearing.',
      },
      {
        id: 'c-j2-oil',
        label: 'Low J2 gearbox oil',
        feedback:
          'J2 is two joints upstream. It would show up as play at the shoulder, not at the J4 flange.',
      },
    ],
    rootCause:
      'The front support bearing inside the J4 tubular shaft unit has lost its rollers, giving radial play and a knock.',
    faultDetailName: 'J4_support_bearing_front',
    disassembly: [
      {
        id: 'j4-lockout',
        kind: 'prepare',
        title: 'Isolate, support and remove the tool',
        instruction:
          'Lock out the controller, support the forearm and wrist, and remove the tool from the J6 flange.',
        why: 'The tubular shaft unit weighs about 30 kg and sits inside the forearm load path. It needs a helper or lifting aid.',
        tool: 'LOTO kit, forearm support, lifting aid',
        actionLabel: 'Lock out & support',
        warning: 'The tubular shaft unit is about 30 kg — plan a two-person lift or lifting aid before withdrawing it.',
      },
      {
        id: 'j4-drain-oil',
        kind: 'prepare',
        title: 'Drain the axis-4 gearbox oil',
        instruction:
          'Put a tray under the J4 oil plug, remove the plug and let the gearbox drain completely.',
        why: 'The gearbox oil must come out before the tubular unit is withdrawn, or it spills through the forearm.',
        detailName: 'J4_oil_plug',
        basis: 'schematic',
        tool: 'Oil tray + catch bottle',
        actionLabel: 'Drain gearbox oil',
        explode: true,
      },
      {
        id: 'j4-outer-ring',
        kind: 'unscrew',
        title: 'Unscrew the 6 outer-ring bolts',
        instruction:
          'In a cross pattern, loosen and remove the 6× M8x35 outer-ring bolts together with their washers.',
        why: 'The tubular unit is clamped by 6+6 M8x35 screws in an outer and inner ring. Working evenly keeps the flange from cocking on its locating pins.',
        detailName: 'J4_bolts_tubular_unit_outer_ring',
        spec: '6× M8x35 + washers',
        count: 6,
        actionLabel: 'Loosen bolt',
        tool: '6 mm hex socket',
        explode: true,
      },
      {
        id: 'j4-inner-ring',
        kind: 'unscrew',
        title: 'Unscrew the 6 inner-ring bolts',
        instruction:
          'Working around the inner ring in the same cross pattern, loosen and remove the 6× M8x35 bolts with their washers.',
        why: 'With both rings released the flange is free. Keep each bolt paired with its washer.',
        detailName: 'J4_bolts_tubular_unit_inner_ring',
        spec: '6× M8x35 + washers',
        count: 6,
        actionLabel: 'Loosen bolt',
        tool: '6 mm hex socket',
        explode: true,
      },
      {
        id: 'j4-dowels',
        kind: 'remove',
        title: 'Withdraw the 2 parallel pins',
        instruction:
          'Pull the 2× parallel pins M8x16 out of the flange and keep them for inspection.',
        why: 'Two M8x16 parallel pins locate the unit and carry shear load. They must come out before the unit can slide off — never pry the flange.',
        detailName: 'J4_parallel_pins',
        spec: '2× parallel pin M8x16 m6',
        tool: 'Pin punch + puller',
        actionLabel: 'Withdraw pins',
        explode: true,
        quiz: {
          prompt: 'Why must the 2 parallel pins come out before the tubular unit is withdrawn?',
          options: [
            'They locate the flange and carry shear — prying against them damages flange and bore',
            'They carry oil between the bearings',
            'They set the J4 zero position',
          ],
          answer: 0,
          explanation:
            'The pins lock the flange in shear. Trying to slide or pry the unit off with the pins in place can crack the flange or score the bore.',
        },
      },
      {
        id: 'j4-withdraw',
        kind: 'remove',
        title: 'Withdraw the 30 kg tubular shaft unit',
        instruction:
          'Slide the tubular unit straight out of the armhouse with a helper or lifting aid and set it on the bench.',
        why: 'Straight withdrawal protects the bearing bores and the flange face.',
        detailName: 'J4_tubular_unit_flange',
        tool: 'Two-person lift / lifting aid',
        actionLabel: 'Withdraw unit',
        warning: '~30 kg. Support the unit before the last pin clears.',
        explode: true,
      },
      {
        id: 'j4-front-bearing',
        kind: 'inspect',
        title: 'Expose and check the front support bearing',
        instruction:
          'Look into the tubular unit at the front support bearing. Spin it and check for rough rollers, cage damage or blue heat marks.',
        why: 'This is the spot the dial-gauge play pointed to. A collapsed bearing shows rough or missing rollers.',
        detailName: 'J4_support_bearing_front',
        basis: 'schematic',
        actionLabel: 'Inspect bearing',
        explode: true,
      },
    ],
    repair: [
      {
        id: 'j4-fit-bearing',
        kind: 'replace',
        title: 'Fit the new front support bearing',
        instruction:
          'Press in the new front support bearing. Inspect the rear support bearing at the same time and replace it if it feels rough.',
        why: 'Bearings on the same shaft line share wear. Checking the partner bearing avoids a repeat failure.',
        detailName: 'J4_support_bearing_front',
        basis: 'schematic',
        spec: 'New front support bearing',
        tool: 'Bearing press + driver',
        actionLabel: 'Replace bearing',
        explode: true,
      },
      {
        id: 'j4-clean-faces',
        kind: 'apply',
        title: 'Clean the flange faces and check the pins',
        instruction:
          'Clean the mating flange and armhouse faces. Check both M8x16 parallel pins and fit new pins if they are scored or bent.',
        why: 'Dirt or a burr on the flange face creates run-out and misalignment that kills the new bearing.',
        detailName: 'J4_parallel_pins',
        actionLabel: 'Clean & check pins',
        explode: true,
      },
      {
        id: 'j4-refill',
        kind: 'apply',
        title: 'Refill the axis-4 gearbox',
        instruction:
          'Refit the oil plug with a new sealing washer and refill the gearbox to the ABB 3HAC035504 specification before reassembly.',
        why: 'The unit must not run dry on first start after a bearing change.',
        detailName: 'J4_oil_plug',
        basis: 'schematic',
        tool: 'Oil grade per ABB 3HAC035504',
        actionLabel: 'Refill gearbox',
        explode: true,
      },
    ],
    reassembly: [
      {
        id: 'j4-seat-unit',
        kind: 'reassemble',
        title: 'Refit the tubular unit onto its locating pins',
        instruction:
          'Slide the unit straight back into the armhouse and seat it fully over the 2× parallel pins M8x16.',
        why: 'The unit must sit flush before any screw is tightened. The pins align it.',
        detailName: 'J4_parallel_pins',
        tool: 'Two-person lift / lifting aid',
        actionLabel: 'Seat tubular unit',
        explode: true,
      },
      {
        id: 'j4-torque-outer',
        kind: 'reassemble',
        title: 'Fit and torque the 6 outer-ring bolts',
        instruction:
          'Fit the 6× M8x35 outer-ring bolts with washers, finger-tight in a cross pattern, then torque in two passes.',
        why: 'Cross-pattern, two-pass torquing seats the flange evenly so the bearing is not preloaded off-axis.',
        detailName: 'J4_bolts_tubular_unit_outer_ring',
        spec: '6× M8x35 + washers',
        torque: 'Torque per ABB 3HAC035504',
        count: 6,
        actionLabel: 'Tighten bolt',
        explode: true,
      },
      {
        id: 'j4-torque-inner',
        kind: 'reassemble',
        title: 'Fit and torque the 6 inner-ring bolts',
        instruction:
          'Fit the 6× M8x35 inner-ring bolts with washers and torque them in the same cross pattern and two passes.',
        why: 'The inner ring completes the 6+6 clamp. Alternating around the circle keeps the flange flat.',
        detailName: 'J4_bolts_tubular_unit_inner_ring',
        spec: '6× M8x35 + washers',
        torque: 'Torque per ABB 3HAC035504',
        count: 6,
        actionLabel: 'Tighten bolt',
        explode: true,
      },
      {
        id: 'j4-refit-tool',
        kind: 'reassemble',
        title: 'Check for leaks and refit the tool',
        instruction:
          'Check the J4 oil plug for weeping, then refit the tool on the J6 flange.',
        why: 'Final hardware check before power-up.',
        detailName: 'J4_tubular_unit_flange',
        actionLabel: 'Refit tool',
        explode: false,
      },
    ],
    verify: [
      {
        id: 'j4-backlash-verify',
        kind: 'verify',
        title: 'Re-measure J4 backlash',
        instruction:
          'Power up in manual reduced speed and repeat the dial-gauge backlash check at the J6 flange.',
        why: 'The play should now be within specification. The diagnostic test proves the repair.',
        detailName: 'J4_tubular_unit_flange',
        actionLabel: 'Measure backlash',
      },
      {
        id: 'j4-jog-verify',
        kind: 'verify',
        title: 'Jog J4 through its range',
        instruction: 'Jog J4 slowly ±40° and listen for the knock.',
        why: 'The knock should be gone and the roll motion smooth.',
        detailName: 'J4_tubular_shaft_axis4',
        basis: 'schematic',
        jog: { joint: 'J4', degrees: 40 },
        actionLabel: 'Run jog test',
      },
      {
        id: 'j4-oil-verify',
        kind: 'verify',
        title: 'Check oil level and document',
        instruction:
          'Inspect the oil plug and flange for weeping after a short run, then log the repair and replaced parts.',
        why: 'A dry, quiet joint confirms the bearing and seal are doing their job.',
        detailName: 'J4_oil_plug',
        basis: 'schematic',
        actionLabel: 'Complete lab',
      },
    ],
    takeaways: [
      'Play at the J4 flange with a tight motor points inside the tubular shaft unit, not at the motor mount.',
      'Access order: drain oil → 6 outer-ring + 6 inner-ring M8x35 bolts → 2× M8x16 parallel pins → withdraw the ~30 kg unit → bearing.',
      'Never pry against the parallel pins, and check the partner bearing while the unit is open.',
      'Torque values and oil grade come from ABB manual 3HAC035504; bearing positions are representative (schematic).',
    ],
  },
  {
    id: 'j2-endstop-damper',
    joint: 'J2',
    title: 'J2 shoulder · hard clunk at the end stop',
    subtitle: 'Split axis-2 end-stop damper rubber letting metal hit metal',
    faultCode: 'SIM-J2-03',
    difficulty: 'Foundation',
    durationMin: 8,
    symptoms: [
      'Loud clunk whenever J2 approaches its lower travel limit.',
      'Small black rubber crumbs on top of the base.',
      'Brake, motor and motion otherwise feel normal.',
    ],
    checks: [
      {
        id: 'j2-damper-check',
        label: 'Inspect both axis-2 dampers',
        detail: 'Look at the two end-stop dampers on the shoulder.',
        finding:
          'Damper 1 rubber is split and crumbling, though its M8x20 screw is still tight. Damper 2 rubber is intact.',
        detailName: 'J2_damper_1_rubber',
      },
      {
        id: 'j2-jog-check',
        label: 'Jog J2 toward the lower stop',
        detail: 'Jog J2 slowly toward its lower travel limit and listen.',
        finding:
          'The clunk comes from the lower end-stop damper: metal hits metal because the rubber buffer has failed.',
        detailName: 'J2_damper_1_rubber',
        jog: { joint: 'J2', degrees: 20 },
      },
      {
        id: 'j2-oil-check',
        label: 'Check the J2 gearbox oil plugs',
        detail: 'Check the J2 oil fill and drain plugs and the gearbox seams for leaks.',
        finding:
          'Both oil plugs are dry and tight and the gearbox is not involved.',
        detailName: 'J2_oil_plug_fill',
      },
    ],
    candidates: [
      {
        id: 'c-bearing',
        label: 'Worn J2 gearbox bearing',
        feedback:
          'A gearbox bearing would knock continuously through the sweep, not only at the end stop. Jogging clunks only at the limit.',
      },
      {
        id: 'c-damper',
        label: 'Split J2 end-stop damper rubber',
        correct: true,
        feedback:
          'Correct. Rubber crumbs, a clunk only at the lower limit and a split damper rubber identify the end-stop buffer.',
      },
      {
        id: 'c-motor',
        label: 'Loose J2 motor mount',
        feedback:
          'There is no motor looseness in the checks, and a loose motor would knock under acceleration, not at the mechanical stop.',
      },
    ],
    rootCause:
      'The rubber end-stop damper on axis 2 has split, so J2 reaches the hard stop without cushioning.',
    faultDetailName: 'J2_damper_1_rubber',
    disassembly: [
      {
        id: 'j2-lockout',
        kind: 'prepare',
        title: 'Isolate the robot and unload the shoulder',
        instruction:
          'Lock out the controller and lower or support the arm so the J2 damper is not loaded against the stop.',
        why: 'The damper is a crush buffer. If the arm rests on the stop, the screw is loaded and the arm can shift when it is released.',
        tool: 'LOTO kit + arm support',
        actionLabel: 'Lock out & support',
        warning: 'Never work under an unsupported arm.',
      },
      {
        id: 'j2-damper-screw',
        kind: 'unscrew',
        title: 'Unscrew the damper retaining screw',
        instruction:
          'Unscrew the single M8x20 screw that retains the split damper rubber.',
        why: 'Each axis-2 damper is held by one M8x20 screw, yet that one screw carries the full end-stop impact.',
        detailName: 'J2_damper_1_screw',
        spec: '1× M8x20',
        count: 1,
        actionLabel: 'Loosen screw',
        tool: '6 mm hex key',
        explode: true,
      },
      {
        id: 'j2-remove-rubber',
        kind: 'remove',
        title: 'Remove the split damper rubber',
        instruction:
          'Pull the split rubber damper off its seat and clean the mounting face.',
        why: 'Crumbs or oil left on the seat stop the new damper sitting flat.',
        detailName: 'J2_damper_1_rubber',
        actionLabel: 'Remove rubber',
        explode: true,
        quiz: {
          prompt: 'Why inspect the opposite damper when only one is split?',
          options: [
            'Both dampers see the same service life — a cracked second damper would cause a repeat visit',
            'The second damper is the primary travel limit',
            'It holds the gearbox oil',
          ],
          answer: 0,
          explanation:
            'The two end-stop dampers age together. If one has split from age, the partner is a likely next failure.',
        },
      },
      {
        id: 'j2-check-other',
        kind: 'inspect',
        title: 'Inspect the opposite damper and the stop face',
        instruction:
          'Check damper 2 rubber and its M8x20 screw, and look at the end-stop contact face for impact damage.',
        why: 'The partner damper and the stop lug tell you whether the failure is age or impact damage.',
        detailName: 'J2_damper_2_rubber',
        actionLabel: 'Inspect damper 2',
        explode: true,
      },
    ],
    repair: [
      {
        id: 'j2-fit-rubber',
        kind: 'replace',
        title: 'Fit the new damper rubber',
        instruction:
          'Seat the new rubber damper in its recess with the screw hole aligned.',
        why: 'A fully seated damper restores the cushion before metal-to-metal contact.',
        detailName: 'J2_damper_1_rubber',
        spec: 'New J2 damper rubber',
        actionLabel: 'Fit new rubber',
        explode: true,
      },
      {
        id: 'j2-clean-seat',
        kind: 'apply',
        title: 'Clean the seat and check clearance',
        instruction:
          'Wipe the seat clean and confirm the new rubber sits proud of the metal stop by the same amount as the opposite damper.',
        why: 'Comparing with the healthy partner is a simple, reliable assembly check.',
        detailName: 'J2_damper_2_rubber',
        actionLabel: 'Check seating',
        explode: true,
      },
    ],
    reassembly: [
      {
        id: 'j2-refit-screw',
        kind: 'reassemble',
        title: 'Refit and torque the M8x20 screw',
        instruction:
          'Fit the M8x20 screw and tighten it to the torque in ABB 3HAC035504. Apply thread-locking compound if the manual specifies it.',
        why: 'The screw must hold the damper against repeated impacts without crushing the rubber.',
        detailName: 'J2_damper_1_screw',
        spec: '1× M8x20',
        torque: 'Torque per ABB 3HAC035504',
        count: 1,
        actionLabel: 'Tighten screw',
        explode: false,
      },
      {
        id: 'j2-final-check',
        kind: 'reassemble',
        title: 'Final check of the shoulder area',
        instruction:
          'Remove tools and support, confirm both damper screws are tight and no rubber crumbs remain on the base.',
        why: 'Leaving debris or a tool behind turns a small job into a bigger fault.',
        detailName: 'J2_damper_1_rubber',
        actionLabel: 'Finish reassembly',
      },
    ],
    verify: [
      {
        id: 'j2-endstop-test',
        kind: 'verify',
        title: 'Jog J2 to the lower stop',
        instruction:
          'Power up in manual reduced speed and jog J2 slowly to the lower end stop.',
        why: 'The clunk should be replaced by a soft cushion. If it still clunks, check the rubber is seated and the stop lug is undamaged.',
        detailName: 'J2_damper_1_rubber',
        jog: { joint: 'J2', degrees: 20 },
        actionLabel: 'Run end-stop test',
      },
      {
        id: 'j2-recheck',
        kind: 'verify',
        title: 'Recheck and document',
        instruction:
          'Check the damper is still seated and the screw tight, then log the repair.',
        why: 'A short recheck confirms the damper survived its first impact.',
        detailName: 'J2_damper_1_screw',
        actionLabel: 'Complete lab',
      },
    ],
    takeaways: [
      'A knock only at the travel limit with rubber debris is an end-stop damper, not a gearbox bearing.',
      'Each axis-2 damper is held by a single M8x20 screw — unload the arm before loosening it.',
      'Always inspect the opposite damper and the stop face while the joint is accessible.',
      'Torque value: follow ABB manual 3HAC035504.',
    ],
  },
  {
    id: 'base-smb-battery',
    joint: 'BASE',
    title: 'Base · SMB battery low',
    subtitle: 'Serial measurement board backup battery exhausted in the base',
    faultCode: 'SIM-BASE-01',
    difficulty: 'Foundation',
    durationMin: 6,
    symptoms: [
      'Controller event log reports a low SMB backup battery (data backup warning).',
      'The robot still runs, but position data will be lost if power is removed.',
      'No motion faults yet.',
    ],
    checks: [
      {
        id: 'base-cover-check',
        label: 'Check the base rear cover',
        detail:
          'Inspect the rear cover plate and its 6× M6x14 screws on the base.',
        finding:
          'The cover is intact with 6× M6x14 screws. The SMB board and battery sit behind this plate.',
        detailName: 'BASE_rear_cover_plate',
      },
      {
        id: 'base-battery-check',
        label: 'Read the SMB battery condition',
        detail:
          'With the controller on, check the battery status in the service information.',
        finding:
          'The SMB backup battery is out of specification — it needs replacing. The board itself reports healthy.',
        detailName: 'BASE_smb_battery',
      },
      {
        id: 'base-board-check',
        label: 'Check the SMB board and connectors',
        detail:
          'Inspect the SMB board and connectors R1.SMB1-2, R1.SMB3-6 and R2.SMB for corrosion or loose plugs.',
        finding:
          'The board is clean and all three connectors are seated. Only the battery is at end of life.',
        detailName: 'BASE_smb_board',
      },
      {
        id: 'base-foot-check',
        label: 'Check the 4 foundation bolts',
        detail:
          'Look at the 4× M16x60 foundation bolts (8.8) that fix the base to the floor.',
        finding:
          'All four foundation bolts are intact and tight. They are structural, torqued to 200 Nm, and are not part of this job.',
        detailName: 'BASE_foot_bolt_M16x60_0.08_0.2165',
      },
    ],
    candidates: [
      {
        id: 'c-battery',
        label: 'Exhausted SMB backup battery',
        correct: true,
        feedback:
          'Correct. The controller flags a low SMB backup battery and the board and connectors check out.',
      },
      {
        id: 'c-board',
        label: 'Faulty SMB board',
        feedback:
          'The board shows no fault and all three connectors are seated. A board fault usually brings encoder or communication errors.',
      },
      {
        id: 'c-brake',
        label: 'Brake release unit stuck',
        feedback:
          'The brake release button is not involved in a backup-battery warning, and the brakes release normally.',
      },
    ],
    rootCause:
      'The SMB backup battery in the base has reached end of life and can no longer hold position data with power off.',
    faultDetailName: 'BASE_smb_battery',
    disassembly: [
      {
        id: 'base-prepare',
        kind: 'prepare',
        title: 'Save data and isolate the robot',
        instruction:
          'Back up the system parameters, switch off the controller, apply lockout-tagout and wait for the DC bus to discharge.',
        why: 'The SMB battery keeps position data alive with power off. Back up first, then isolate before opening the base.',
        tool: 'Backup media + LOTO kit',
        actionLabel: 'Back up & lock out',
        warning: 'Position data is lost if the battery is disconnected with power off too long — follow the SMB battery procedure in ABB 3HAC035504.',
      },
      {
        id: 'base-cover-screws',
        kind: 'unscrew',
        title: 'Unscrew the 6 rear cover screws',
        instruction:
          'Unscrew the 6× M6x14 screws around the rear cover plate in a cross pattern.',
        why: 'Six M6x14 screws clamp the base rear cover. Releasing evenly keeps the thin cover flat.',
        detailName: 'BASE_bolts_rear_cover',
        spec: '6× M6x14',
        count: 6,
        actionLabel: 'Loosen screw',
        tool: '5 mm hex key',
        explode: true,
      },
      {
        id: 'base-cover-plate',
        kind: 'remove',
        title: 'Remove the rear cover plate',
        instruction: 'Lift off the rear cover plate and set it aside.',
        why: 'The plate exposes the SMB board, battery and connectors inside the base.',
        detailName: 'BASE_rear_cover_plate',
        actionLabel: 'Remove cover',
        explode: true,
      },
      {
        id: 'base-battery-out',
        kind: 'remove',
        title: 'Disconnect and remove the old battery',
        instruction:
          'Unplug the battery lead from the SMB board and lift out the old battery.',
        why: 'Disconnect first so the live lead does not swing against the board during removal.',
        detailName: 'BASE_smb_battery',
        actionLabel: 'Disconnect battery',
        explode: true,
      },
    ],
    repair: [
      {
        id: 'base-fit-battery',
        kind: 'replace',
        title: 'Fit the new SMB battery',
        instruction:
          'Fit the ABB-approved replacement battery in its holder and route the lead clear of the cover.',
        why: 'Only the specified battery has the right voltage and connector. A wrong cell can leak or fail early.',
        detailName: 'BASE_smb_battery',
        spec: 'ABB-approved SMB battery',
        actionLabel: 'Fit new battery',
        explode: true,
        quiz: {
          prompt: 'Why save the system parameters before replacing the SMB battery?',
          options: [
            'If position data is lost, restoring the robot needs a valid backup and recalibration',
            'The backup recharges the battery',
            'It clears the event log',
          ],
          answer: 0,
          explanation:
            'The SMB battery protects position data while power is off. If it dies during the swap, a backup and recalibration are needed to recover.',
        },
      },
      {
        id: 'base-reconnect',
        kind: 'replace',
        title: 'Reconnect the battery lead to the SMB board',
        instruction:
          'Plug the battery connector fully into the SMB board and check that it latches.',
        why: 'A partly seated plug leaves the memory backed up only intermittently.',
        detailName: 'BASE_smb_board',
        actionLabel: 'Reconnect battery',
        explode: true,
      },
    ],
    reassembly: [
      {
        id: 'base-refit-cover',
        kind: 'reassemble',
        title: 'Refit the rear cover plate and torque the screws',
        instruction:
          'Seat the cover and start the 6× M6x14 screws by hand in a cross pattern, then torque them.',
        why: 'Starting screws by hand avoids cross-threading into the base casting.',
        detailName: 'BASE_bolts_rear_cover',
        spec: '6× M6x14',
        torque: 'Torque per ABB 3HAC035504',
        count: 6,
        actionLabel: 'Tighten screw',
        tool: '5 mm hex key',
        explode: false,
      },
      {
        id: 'base-final-check',
        kind: 'reassemble',
        title: 'Final check before power-up',
        instruction:
          'Confirm no tools or debris remain in the base, the cover is flat, and the foundation bolts were not disturbed.',
        why: 'Metal debris or a loose washer inside the base can short the electronics.',
        detailName: 'BASE_rear_cover_plate',
        actionLabel: 'Finish reassembly',
      },
    ],
    verify: [
      {
        id: 'base-power-up',
        kind: 'verify',
        title: 'Power up and confirm the warning is cleared',
        instruction:
          'Remove lockout-tagout and power up the controller. Check the event log for the SMB battery warning.',
        why: 'A cleared warning confirms the new battery is connected and being monitored.',
        detailName: 'BASE_smb_battery',
        actionLabel: 'Power up & check log',
      },
      {
        id: 'base-position-check',
        kind: 'verify',
        title: 'Confirm position data is intact',
        instruction:
          'Check the robot is still on its calibrated zero position and make a slow test move in manual reduced speed.',
        why: 'If position data survived the swap, no recalibration is needed. If it was lost, follow the calibration procedure.',
        detailName: 'BASE_smb_board',
        actionLabel: 'Complete lab',
      },
    ],
    takeaways: [
      'A low SMB battery warning with a healthy board and seated connectors means: replace the battery.',
      'Order of access: 6× M6x14 rear cover screws → cover plate → disconnect battery → fit new battery → reconnect → refit cover.',
      'Back up system parameters first, and follow the SMB battery procedure in ABB 3HAC035504.',
      'The 4× M16x60 foundation bolts (8.8, 200 Nm) are structural — do not disturb them for this job.',
    ],
  },
  {
    id: 'j1-waist-oil-leak',
    joint: 'J1',
    title: 'J1 waist · gearbox oil leak at pedestal',
    subtitle: 'Pinched D220×5 O-ring weeping oil below the axis-1 gearbox mount flange',
    faultCode: 'SIM-J1-04',
    difficulty: 'Advanced',
    durationMin: 16,
    symptoms: [
      'Oil pooling around the base-to-gearbox seam after long continuous slewing.',
      'Low oil level visible when inspecting the axis-1 fill plug.',
      'Slight whining sound from the waist reducer under high acceleration.',
    ],
    checks: [
      {
        id: 'j1-oil-plug-check',
        label: 'Inspect the J1 oil fill and drain plugs',
        detail: 'Check both sealing washers and plug faces on the axis-1 gearbox.',
        finding: 'Both oil plugs are tight and dry — the leak is not coming from the service plugs.',
        detailName: 'J1_oil_plug_fill',
      },
      {
        id: 'j1-oring-seam-check',
        label: 'Trace the leak along the D220×5 O-ring seam',
        detail: 'Wipe the pedestal ring dry, jog J1 ±30° and inspect under the gearbox mount flange.',
        finding: 'Fresh oil emerges directly from the D220×5 O-ring groove between the base and gearbox.',
        detailName: 'J1_oring_D220x5',
        jog: { joint: 'J1', degrees: 30 },
      },
      {
        id: 'j1-stop-check',
        label: 'Inspect the J1 mechanical stop pin and lug',
        detail: 'Confirm the frame stop pin and movable stop lug screws (2× M12x40) are tight.',
        finding: 'Stop pin and both M12x40 lug screws are solid and show no impact distortion.',
        detailName: 'J1_stop_pin',
      },
      {
        id: 'j1-motor-check',
        label: 'Check the J1 motor flange and resolver',
        detail: 'Inspect the 4× M5x12 motor flange screws and motor endcap for weeping.',
        finding: 'Motor flange is dry and the resolver cap is clean. Fault is isolated to the gearbox seal.',
        detailName: 'J1_bolts_motor_flange',
        basis: 'schematic',
      },
    ],
    candidates: [
      {
        id: 'c-plug',
        label: 'Loose J1 oil drain plug',
        feedback: 'Both fill and drain plugs checked dry and tight. The oil film comes from the flange seam itself.',
      },
      {
        id: 'c-oring',
        label: 'Damaged D220×5 O-ring at the J1 gearbox mount',
        correct: true,
        feedback: 'Correct. Dry service plugs and weeping directly at the pedestal flange seam isolate the D220×5 O-ring.',
      },
      {
        id: 'c-stop',
        label: 'Loose J1 mechanical stop lug',
        feedback: 'The stop lug screws (M12x40) are tight and mechanical stops do not retain gearbox oil.',
      },
    ],
    rootCause:
      'The D220×5 O-ring sealing the axis-1 gearbox mount flange to the base casting is compressed and nicked, allowing gearbox oil to weep out.',
    faultDetailName: 'J1_oring_D220x5',
    disassembly: [
      {
        id: 'j1-lockout',
        kind: 'prepare',
        title: 'Lock out and rig the upper column',
        instruction:
          'Switch off and lock out the controller, then sling the upper robot arm from an overhead crane before touching any J1 bolts.',
        why: 'The 24× M8x40 base-to-gearbox bolts carry the full overturning moment of the entire arm.',
        tool: 'LOTO kit + lifting slings',
        actionLabel: 'Lock out & rig arm',
        warning: 'Never unbolt the J1 gearbox ring without overhead lifting support.',
      },
      {
        id: 'j1-drain',
        kind: 'prepare',
        title: 'Drain the axis-1 gearbox oil',
        instruction: 'Place a catch pan beneath the drain plug, open the fill plug to vent, and drain the gearbox oil.',
        why: 'Opening the flange while full dumps gearbox oil across the pedestal and SMB cavity.',
        detailName: 'J1_oil_plug_drain',
        tool: 'Oil pan + hex key',
        actionLabel: 'Drain waist oil',
        explode: true,
      },
      {
        id: 'j1-cover-bolts',
        kind: 'unscrew',
        title: 'Unscrew the 5 bottom cover plate screws',
        instruction: 'Back out the 5× M6x16 screws holding the bottom cover plate in a star pattern.',
        why: 'Removing the cover plate exposes the lower edge of the gearbox mount flange and O-ring recess.',
        detailName: 'J1_bolts_cover_plate',
        spec: '5× M6x16',
        count: 5,
        tool: '5 mm hex key',
        actionLabel: 'Loosen screw',
        explode: true,
      },
      {
        id: 'j1-cover-plate',
        kind: 'remove',
        title: 'Remove the bottom cover plate',
        instruction: 'Lower the aluminium bottom cover plate clear and wipe away oil residue.',
        why: 'Gives clear visual and tool access to inspect the sealing groove.',
        detailName: 'J1_base_cover_plate',
        actionLabel: 'Remove cover plate',
        explode: true,
      },
      {
        id: 'j1-base-bolts',
        kind: 'unscrew',
        title: 'Loosen all 24 base-to-gearbox bolts',
        instruction: 'Using a cross pattern, crack and remove all 24× M8x40 (12.9) bolts and washers around the mount ring.',
        why: 'Releasing 24 bolts evenly prevents side-loading the last few threads and warping the flange.',
        detailName: 'J1_bolts_base_to_gearbox',
        spec: '24× M8x40 (12.9)',
        count: 24,
        tool: '6 mm hex socket + breaker bar',
        actionLabel: 'Loosen bolt',
        warning: 'Keep crane tension neutral — release in opposite pairs across the circle.',
        explode: true,
        quiz: {
          prompt: 'Why loosen the 24× M8x40 bolts in opposite cross-pattern pairs instead of going sequentially around the circle?',
          options: [
            'To keep clamping stress balanced so the flange stays flat and does not bind the last bolts',
            'Because sequential order strips the oil plug threads',
            'To rotate the 65T gear into zero position',
          ],
          answer: 0,
          explanation:
            'Releasing all bolts on one side concentrates the remaining load on the opposite side, risking flange distortion or sheared threads.',
        },
      },
      {
        id: 'j1-lift-flange',
        kind: 'remove',
        title: 'Separate the gearbox mount flange',
        instruction: 'Hoist the upper column slightly straight up to open a clean gap above the D220×5 O-ring groove.',
        why: 'A vertical lift avoids dragging the gearbox spigot across the aluminium flange face.',
        detailName: 'J1_gearbox_mount_flange',
        tool: 'Overhead hoist',
        actionLabel: 'Separate flange',
        explode: true,
      },
      {
        id: 'j1-remove-oring',
        kind: 'remove',
        title: 'Extract the failed D220×5 O-ring',
        instruction: 'Lift out the flattened D220×5 rubber O-ring with a plastic pick and inspect for nicks or extrusion.',
        why: 'Never use a steel screwdriver on an aluminium O-ring groove — a single scratch creates a permanent leak path.',
        detailName: 'J1_oring_D220x5',
        tool: 'Plastic seal pick',
        actionLabel: 'Remove O-ring',
        explode: true,
      },
    ],
    repair: [
      {
        id: 'j1-inspect-groove',
        kind: 'inspect',
        title: 'Clean and inspect the flange groove and gears',
        instruction: 'Degrease the groove, inspect for burrs, and visually check the 65T input gear teeth for oil-starvation scuffing.',
        why: 'Confirming clean mating faces and healthy gear teeth ensures the seal replacement fixes the entire issue.',
        detailName: 'J1_input_gear_65T',
        basis: 'schematic',
        actionLabel: 'Inspect groove & 65T gear',
        explode: true,
      },
      {
        id: 'j1-fit-oring',
        kind: 'replace',
        title: 'Install a new D220×5 O-ring',
        instruction: 'Lightly oil the new D220×5 O-ring and press it evenly into the clean groove without twisting.',
        why: 'A fresh lubricated elastomer compresses uniformly when the 24 bolts are torqued down.',
        detailName: 'J1_oring_D220x5',
        spec: 'New O-ring D220×5',
        actionLabel: 'Seat new O-ring',
        explode: true,
      },
      {
        id: 'j1-refill-oil',
        kind: 'apply',
        title: 'Fit oil plugs with new washers and refill',
        instruction: 'Refit fill/drain plugs with new sealing washers and replenish oil per ABB 3HAC035504 after closing the seam.',
        why: 'Restores full lubrication for the 20T pinion, 65T gear, and waist reducer.',
        detailName: 'J1_oil_plug_fill',
        tool: 'Oil grade per ABB 3HAC035504',
        actionLabel: 'Service oil plugs',
        explode: true,
      },
    ],
    reassembly: [
      {
        id: 'j1-seat-flange',
        kind: 'reassemble',
        title: 'Lower the gearbox mount flange square onto the O-ring',
        instruction: 'Lower straight down without sliding sideways so the D220×5 O-ring stays seated inside its groove.',
        why: 'Sideways shifting pinches the O-ring and recreates the exact leak you just fixed.',
        detailName: 'J1_gearbox_mount_flange',
        tool: 'Overhead hoist',
        actionLabel: 'Seat flange',
        explode: true,
      },
      {
        id: 'j1-torque-base-bolts',
        kind: 'reassemble',
        title: 'Torque all 24 base-to-gearbox bolts',
        instruction: 'Install all 24× M8x40 (12.9) bolts with washers finger-tight, then torque in a cross pattern in two passes.',
        why: 'Two-pass cross torquing guarantees uniform O-ring compression and structural stiffness.',
        detailName: 'J1_bolts_base_to_gearbox',
        spec: '24× M8x40 (12.9)',
        torque: 'Torque per ABB 3HAC035504',
        count: 24,
        tool: 'Calibrated torque wrench',
        actionLabel: 'Torque bolt',
        explode: true,
      },
      {
        id: 'j1-refit-cover-plate',
        kind: 'reassemble',
        title: 'Refit the bottom cover plate',
        instruction: 'Hold the aluminium bottom cover plate in position beneath the base ring.',
        why: 'Protects the lower cavity from chips, coolant, and debris.',
        detailName: 'J1_base_cover_plate',
        actionLabel: 'Refit cover plate',
        explode: true,
      },
      {
        id: 'j1-torque-cover-bolts',
        kind: 'reassemble',
        title: 'Tighten the 5 cover plate screws',
        instruction: 'Install and torque the 5× M6x16 cover screws evenly.',
        why: 'Prevents cover vibration and keeps the sealing skirt flat.',
        detailName: 'J1_bolts_cover_plate',
        spec: '5× M6x16',
        torque: 'Torque per ABB 3HAC035504',
        count: 5,
        tool: '5 mm hex key',
        actionLabel: 'Tighten screw',
        explode: false,
      },
    ],
    verify: [
      {
        id: 'j1-slew-test',
        kind: 'verify',
        title: 'Slew J1 slowly and listen for whine',
        instruction: 'Restore power in manual reduced speed and sweep J1 ±35° while listening at the pedestal.',
        why: 'Confirms smooth mesh and quiet operation after oil refill.',
        detailName: 'J1_gearbox_housing',
        basis: 'schematic',
        jog: { joint: 'J1', degrees: 35 },
        actionLabel: 'Run slew test',
      },
      {
        id: 'j1-leak-verify',
        kind: 'verify',
        title: 'Confirm zero weeping at D220×5 seam',
        instruction: 'Cycle J1 and inspect the seam, drain plug, and cover plate edges with a clean wipe.',
        why: 'A dry cloth after thermal warm-up proves the new O-ring is sealed.',
        detailName: 'J1_oring_D220x5',
        actionLabel: 'Complete lab',
      },
    ],
    takeaways: [
      'A dry drain plug with oil at the pedestal seam points directly to the D220×5 O-ring.',
      'Order of access: drain oil → 5× M6x16 cover screws → cover plate → 24× M8x40 bolts → lift flange → D220×5 O-ring.',
      'Always use a plastic pick on aluminium seal grooves and cross-torque all 24 grade-12.9 bolts in two passes.',
      'Confirm final torque specs and oil grade in ABB manual 3HAC035504.',
    ],
  },
  {
    id: 'j3-elbow-motor-fault',
    joint: 'J3',
    title: 'J3 elbow · overheating motor & resolver fault',
    subtitle: 'Faulty J3 resolver causing jerky elbow tracking and thermal trip',
    faultCode: 'SIM-J3-09',
    difficulty: 'Intermediate',
    durationMin: 11,
    symptoms: [
      'Controller logs intermittent J3 position tracking error on rapid elbow moves.',
      'Elbow motor housing runs unusually warm compared with J2.',
      'Oil plugs are dry and both J3 end-stop dampers look intact.',
    ],
    checks: [
      {
        id: 'j3-oil-check',
        label: 'Inspect J3 oil fill and drain plugs',
        detail: 'Check both axis-3 gearbox oil plugs and the outer bearing cover seam.',
        finding: 'Oil plugs are tight and dry with normal oil level — gearbox lubrication is not at fault.',
        detailName: 'J3_oil_plug_fill',
      },
      {
        id: 'j3-damper-check',
        label: 'Check the two axis-3 dampers',
        detail: 'Inspect damper 1 and damper 2 rubbers and their M8x20 screws.',
        finding: 'Both dampers are intact and firmly bolted. Mechanical end stops are excluded.',
        detailName: 'J3_damper_1_rubber',
      },
      {
        id: 'j3-resolver-check',
        label: 'Monitor the J3 resolver signal while jogging',
        detail: 'Jog J3 +25° and watch for feedback dropouts or phase jitter.',
        finding: 'Resolver angle signal drops intermittently as the motor warms up — the encoder PCB is failing.',
        detailName: 'J3_motor_resolver',
        basis: 'schematic',
        jog: { joint: 'J3', degrees: 25 },
      },
      {
        id: 'j3-cover-check',
        label: 'Inspect the J3 outer bearing cover',
        detail: 'Verify the 8× M5x12 cover screws and check for abnormal heat at the outer bearing.',
        finding: 'Outer cover is cool and all 8× M5x12 screws are tight. Heat is centered on the motor assembly.',
        detailName: 'J3_outer_cover',
        basis: 'schematic',
      },
    ],
    candidates: [
      {
        id: 'c-damper',
        label: 'Worn J3 end-stop damper',
        feedback: 'Both dampers inspected intact, and a rubber damper cannot cause resolver dropouts.',
      },
      {
        id: 'c-resolver',
        label: 'Failing J3 motor resolver / feedback board',
        correct: true,
        feedback: 'Correct. Intermittent position dropouts localized to a warm motor with dry oil plugs point to the J3 resolver.',
      },
      {
        id: 'c-gear-oil',
        label: 'Low J3 gearbox oil',
        feedback: 'Oil plugs are dry and the gearbox outer cover is cool. The fault sits on the motor side.',
      },
    ],
    rootCause:
      'Thermal drift inside the J3 motor resolver board produces intermittent position feedback dropouts, triggering servo hunting and overheating.',
    faultDetailName: 'J3_motor_resolver',
    disassembly: [
      {
        id: 'j3-lockout',
        kind: 'prepare',
        title: 'Lock out and support the upper arm',
        instruction: 'Power down, apply lockout-tagout, and prop the forearm so J3 cannot drop once the drive is opened.',
        why: 'The elbow carries the forearm, tubular unit, and wrist payload.',
        tool: 'LOTO kit + arm prop',
        actionLabel: 'Lock out & support',
        warning: 'Confirm the forearm prop is locked before opening any J3 drive fasteners.',
      },
      {
        id: 'j3-cover-bolts',
        kind: 'unscrew',
        title: 'Unscrew the 8 outer cover screws',
        instruction: 'Loosen and remove the 8× M5x12 screws on the J3 outer cover in alternating pairs.',
        why: 'Opens inspection access to the elbow outer bearing and ensures no secondary mechanical drag exists.',
        detailName: 'J3_bolts_cover',
        basis: 'schematic',
        spec: '8× M5x12',
        count: 8,
        tool: '4 mm hex key',
        actionLabel: 'Loosen screw',
        explode: true,
      },
      {
        id: 'j3-remove-cover',
        kind: 'remove',
        title: 'Remove the outer bearing cover',
        instruction: 'Lift off the outer cover to visually check the elbow outer bearing.',
        why: 'Confirms free rotation on the driven side before pulling the motor housing.',
        detailName: 'J3_outer_cover',
        basis: 'schematic',
        actionLabel: 'Remove cover',
        explode: true,
      },
      {
        id: 'j3-flange-bolts',
        kind: 'unscrew',
        title: 'Unscrew the 10 gearbox flange bolts',
        instruction: 'Back out all 10× M6x16 gearbox flange bolts in a cross pattern to free the motor/drive side.',
        why: 'Even release keeps the input shaft and coupling aligned during separation.',
        detailName: 'J3_bolts_gearbox_flange',
        basis: 'schematic',
        spec: '10× M6x16',
        count: 10,
        tool: '5 mm hex key',
        actionLabel: 'Loosen bolt',
        explode: true,
      },
      {
        id: 'j3-expose-resolver',
        kind: 'remove',
        title: 'Separate the motor brake to expose the resolver',
        instruction: 'Slide back the brake cap assembly to uncover the green resolver feedback PCB on the rear of the J3 motor.',
        why: 'Exposes the exact failing component without disturbing the output ring.',
        detailName: 'J3_motor_brake',
        basis: 'schematic',
        actionLabel: 'Expose resolver',
        explode: true,
      },
    ],
    repair: [
      {
        id: 'j3-inspect-windings',
        kind: 'inspect',
        title: 'Check motor windings and resolver board',
        instruction: 'Inspect the copper windings for scorched varnish and check the resolver PCB connector for heat discoloration.',
        why: 'Rules out shorted windings before fitting a replacement resolver.',
        detailName: 'J3_motor_windings',
        basis: 'schematic',
        actionLabel: 'Inspect windings',
        explode: true,
        quiz: {
          prompt: 'Why inspect the copper windings before replacing the resolver board?',
          options: [
            'To rule out insulation/winding damage that would overheat and kill the new resolver too',
            'Because the windings hold the gearbox oil',
            'To adjust the damper compression',
          ],
          answer: 0,
          explanation: 'A failing motor winding cooks the rear electronics; verifying healthy windings prevents a repeat failure.',
        },
      },
      {
        id: 'j3-replace-resolver',
        kind: 'replace',
        title: 'Replace the J3 motor resolver board',
        instruction: 'Swap in the approved replacement resolver PCB, seat the connector firmly, and verify zero cable pinch.',
        why: 'Restores clean position feedback so the servo loop stops hunting and overheating.',
        detailName: 'J3_motor_resolver',
        basis: 'schematic',
        spec: 'Replacement J3 resolver',
        actionLabel: 'Install new resolver',
        explode: true,
      },
    ],
    reassembly: [
      {
        id: 'j3-refit-brake',
        kind: 'reassemble',
        title: 'Refit the motor brake housing',
        instruction: 'Slide the motor brake assembly back over the resolver without pinching the harness.',
        why: 'Restores fail-safe holding brake protection on the elbow axis.',
        detailName: 'J3_motor_brake',
        basis: 'schematic',
        actionLabel: 'Refit brake',
        explode: true,
      },
      {
        id: 'j3-torque-flange',
        kind: 'reassemble',
        title: 'Torque the 10 gearbox flange bolts',
        instruction: 'Seat the flange and tighten all 10× M6x16 bolts in a cross pattern.',
        why: 'Maintains concentric alignment between the motor coupling and input shaft.',
        detailName: 'J3_bolts_gearbox_flange',
        basis: 'schematic',
        spec: '10× M6x16',
        torque: 'Torque per ABB 3HAC035504',
        count: 10,
        tool: '5 mm hex key',
        actionLabel: 'Tighten bolt',
        explode: true,
      },
      {
        id: 'j3-refit-cover',
        kind: 'reassemble',
        title: 'Refit outer cover and 8 screws',
        instruction: 'Seat the outer bearing cover and tighten the 8× M5x12 screws evenly.',
        why: 'Seals the elbow outer bearing from dust and cell contamination.',
        detailName: 'J3_bolts_cover',
        basis: 'schematic',
        spec: '8× M5x12',
        torque: 'Torque per ABB 3HAC035504',
        count: 8,
        tool: '4 mm hex key',
        actionLabel: 'Tighten screw',
        explode: false,
      },
    ],
    verify: [
      {
        id: 'j3-verify-jog',
        kind: 'verify',
        title: 'Jog J3 and verify smooth resolver tracking',
        instruction: 'Power up in manual reduced speed, update revolution counters per manual, and jog J3 smoothly.',
        why: 'A smooth, error-free sweep confirms the resolver signal is stable.',
        detailName: 'J3_motor_resolver',
        basis: 'schematic',
        jog: { joint: 'J3', degrees: -25 },
        actionLabel: 'Run tracking test',
      },
      {
        id: 'j3-temp-log',
        kind: 'verify',
        title: 'Confirm normal motor temperature and log',
        instruction: 'Monitor the J3 motor housing temperature against J2 after cycling, then record the repair.',
        why: 'Matched temperatures confirm servo hunting has stopped.',
        detailName: 'J3_motor_housing',
        basis: 'schematic',
        actionLabel: 'Complete lab',
      },
    ],
    takeaways: [
      'Intermittent position dropouts on a warm motor with dry oil plugs point to the resolver, not the gearbox.',
      'Access order: 8× M5x12 outer cover screws → cover → 10× M6x16 flange bolts → brake → resolver PCB.',
      'Always check copper windings before replacing rear feedback electronics.',
      'Verify revolution-counter update and torque specs in ABB manual 3HAC035504.',
    ],
  },
  {
    id: 'j6-flange-runout',
    joint: 'J6',
    title: 'J6 flange · tool-tip runout & vibration',
    subtitle: 'Sheared M6×7 locating dowel pins and loose M5×12 tool flange bolts',
    faultCode: 'SIM-J6-02',
    difficulty: 'Foundation',
    durationMin: 7,
    symptoms: [
      'TCP shifts slightly after high-speed wrist reversals.',
      'Fine chatter visible at the gripper tip when J6 spins.',
      'No oil weep or motor error codes reported.',
    ],
    checks: [
      {
        id: 'j6-bolts-check',
        label: 'Check the 4 tool flange bolts',
        detail: 'Test the 4× M5x12 socket head screws holding the flange plate.',
        finding: 'Two of the 4× M5x12 bolts have backed off slightly under vibration.',
        detailName: 'J6_bolts_tool_flange',
        basis: 'schematic',
      },
      {
        id: 'j6-dowel-check',
        label: 'Inspect the 2 locating dowel pins',
        detail: 'Check for play or radial slip relative to the twin M6x7 dowel pins.',
        finding: 'One M6x7 dowel pin shows fretting wear from slipping once the bolts loosened.',
        detailName: 'J6_dowel_pins',
        basis: 'schematic',
      },
      {
        id: 'j6-jog-check',
        label: 'Jog J6 and check flange runout',
        detail: 'Spin J6 +45° while watching a dial indicator on the flange rim.',
        finding: 'Measurable eccentric wobble appears on the flange plate; upstream J6 bearing ring runs true.',
        detailName: 'J6_flange_plate',
        basis: 'schematic',
        jog: { joint: 'J6', degrees: 45 },
      },
      {
        id: 'j6-motor-check',
        label: 'Check the rear J6 armhouse motor mount',
        detail: 'Inspect the 4× M6x16 motor mount screws and O-ring on the armhouse.',
        finding: 'Rear J6 motor mount is tight and dry. Issue is strictly at the tool flange.',
        detailName: 'J6_bolts_motor_mount',
      },
    ],
    candidates: [
      {
        id: 'c-flange',
        label: 'Loose M5×12 flange bolts & worn M6×7 dowel pins',
        correct: true,
        feedback: 'Correct. Loose flange bolts let the tool plate micro-slip and fret the twin locating dowels.',
      },
      {
        id: 'c-motor',
        label: 'Loose J6 motor mount at armhouse',
        feedback: 'All 4× M6x16 motor mount screws on the armhouse checked tight and dry.',
      },
      {
        id: 'c-shaft',
        label: 'Twisted J6 drive shaft',
        feedback: 'The shaft shows no torque fault and the rear drive assembly runs smoothly; play is at the flange plate.',
      },
    ],
    rootCause:
      'Loss of clamp load on the 4× M5x12 tool flange bolts allowed micro-slip that wore the 2× M6x7 locating dowel pins, causing TCP shift.',
    faultDetailName: 'J6_dowel_pins',
    disassembly: [
      {
        id: 'j6-lockout',
        kind: 'prepare',
        title: 'Lock out and dismount tooling',
        instruction: 'Power off, lock out the cell, and remove the end-effector safely from J6.',
        why: 'Gives clear access to the tool flange face and prevents dropped tooling.',
        tool: 'LOTO kit',
        actionLabel: 'Lock out & clear flange',
      },
      {
        id: 'j6-unscrew-flange',
        kind: 'unscrew',
        title: 'Remove the 4 tool flange bolts',
        instruction: 'Unscrew all 4× M5x12 socket bolts in a diagonal cross pattern.',
        why: 'Releasing evenly protects the flange bore and dowel holes.',
        detailName: 'J6_bolts_tool_flange',
        basis: 'schematic',
        spec: '4× M5x12',
        count: 4,
        tool: '4 mm hex key',
        actionLabel: 'Loosen bolt',
        explode: true,
      },
      {
        id: 'j6-remove-plate',
        kind: 'remove',
        title: 'Lift off the tool flange plate',
        instruction: 'Slide the red flange plate straight off the output shaft and dowel pins.',
        why: 'Exposes the dowel pins and bearing retainer bolts underneath.',
        detailName: 'J6_flange_plate',
        basis: 'schematic',
        actionLabel: 'Remove flange plate',
        explode: true,
      },
      {
        id: 'j6-unscrew-bearing',
        kind: 'unscrew',
        title: 'Check and loosen the 4 bearing ring screws',
        instruction: 'Inspect and back out the 4× M3x8 bearing retainer screws to check the J6 bearing ring face.',
        why: 'Verifies no fretting or metal debris worked behind the flange into the bearing ring.',
        detailName: 'J6_bolts_bearing',
        basis: 'schematic',
        spec: '4× M3x8',
        count: 4,
        tool: '2.5 mm hex key',
        actionLabel: 'Loosen screw',
        explode: true,
      },
      {
        id: 'j6-pull-dowels',
        kind: 'remove',
        title: 'Extract both M6×7 locating dowel pins',
        instruction: 'Pull both parallel M6x7 dowel pins cleanly from the shaft face.',
        why: 'Inspecting both pins together confirms whether the locating fit is compromised.',
        detailName: 'J6_dowel_pins',
        basis: 'schematic',
        spec: '2× parallel pin M6x7',
        tool: 'Pin puller',
        actionLabel: 'Remove dowels',
        explode: true,
      },
    ],
    repair: [
      {
        id: 'j6-fit-dowels',
        kind: 'replace',
        title: 'Press in 2 new M6×7 dowel pins',
        instruction: 'Clean the bores and seat two new precision M6x7 parallel dowel pins squarely.',
        why: 'Fresh dowels restore repeatable TCP orientation every time a gripper is remounted.',
        detailName: 'J6_dowel_pins',
        basis: 'schematic',
        spec: '2× new M6x7 dowel pins',
        actionLabel: 'Fit new dowels',
        explode: true,
        quiz: {
          prompt: 'What is the main job of the two M6×7 dowel pins on J6?',
          options: [
            'Repeatable radial/angular alignment and shear resistance so TCP does not drift',
            'Sealing gearbox oil inside the wrist',
            'Conducting power to the gripper',
          ],
          answer: 0,
          explanation: 'Dowel pins carry shear loads and lock rotational alignment precisely so the tool center point repeats.',
        },
      },
      {
        id: 'j6-clean-shaft',
        kind: 'inspect',
        title: 'Clean the J6 output shaft mating face',
        instruction: 'Stone off any minor burrs and wipe the J6 output shaft face lint-free.',
        why: 'Even a 0.02 mm speck under the flange tilts the tool tip across a long gripper.',
        detailName: 'J6_output_shaft',
        basis: 'schematic',
        actionLabel: 'Clean shaft face',
        explode: true,
      },
    ],
    reassembly: [
      {
        id: 'j6-refit-bearing-screws',
        kind: 'reassemble',
        title: 'Retorque the 4 bearing ring screws',
        instruction: 'Tighten the 4× M3x8 bearing retainer screws evenly in a cross pattern.',
        why: 'Locks the bearing ring squarely behind the output flange.',
        detailName: 'J6_bolts_bearing',
        basis: 'schematic',
        spec: '4× M3x8',
        torque: 'Torque per ABB 3HAC035504',
        count: 4,
        tool: '2.5 mm hex key',
        actionLabel: 'Tighten screw',
        explode: true,
      },
      {
        id: 'j6-refit-plate',
        kind: 'reassemble',
        title: 'Seat the tool flange plate on the new dowels',
        instruction: 'Slide the flange plate flush over both M6x7 dowel pins and the output shaft.',
        why: 'Hand-seating confirms zero binding before clamping with bolts.',
        detailName: 'J6_flange_plate',
        basis: 'schematic',
        actionLabel: 'Seat flange plate',
        explode: true,
      },
      {
        id: 'j6-torque-flange',
        kind: 'reassemble',
        title: 'Torque the 4 tool flange bolts',
        instruction: 'Install 4× M5x12 bolts diagonally and torque evenly.',
        why: 'Restores full clamp load so the flange cannot micro-slip again.',
        detailName: 'J6_bolts_tool_flange',
        basis: 'schematic',
        spec: '4× M5x12',
        torque: 'Torque per ABB 3HAC035504',
        count: 4,
        tool: '4 mm hex key',
        actionLabel: 'Tighten bolt',
        explode: false,
      },
    ],
    verify: [
      {
        id: 'j6-runout-verify',
        kind: 'verify',
        title: 'Re-check J6 runout and TCP',
        instruction: 'Power up in manual reduced speed, rotate J6 ±45° and confirm smooth true rotation.',
        why: 'Zero wobble verifies flat seating and intact locating pins.',
        detailName: 'J6_flange_plate',
        basis: 'schematic',
        jog: { joint: 'J6', degrees: -45 },
        actionLabel: 'Run runout check',
      },
      {
        id: 'j6-log',
        kind: 'verify',
        title: 'Confirm bolt witness marks and log',
        instruction: 'Apply paint witness marks across the 4× M5x12 bolt heads and record the TCP check.',
        why: 'Witness marks let future inspections catch loosening instantly.',
        detailName: 'J6_bolts_tool_flange',
        basis: 'schematic',
        actionLabel: 'Complete lab',
      },
    ],
    takeaways: [
      'TCP drift with chatter at the gripper usually starts with loosened flange bolts fretting the dowel pins.',
      'Order of access: 4× M5x12 flange bolts → flange plate → 4× M3x8 bearing screws → 2× M6x7 dowel pins.',
      'Replace fretted dowels and stone mating faces clean before re-torquing.',
      'Final flange specs and torques are verified against ABB manual 3HAC035504.',
    ],
  },
]

export function getTrainingScenario(id: string): TrainingScenario | undefined {
  return TRAINING_SCENARIOS.find((scenario) => scenario.id === id)
}

export function stageSteps(scenario: TrainingScenario, stage: TrainingStage): TrainingStep[] {
  return scenario[stage]
}
