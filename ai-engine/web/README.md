# RoboViz AR Spatial Console

An interactive React + TypeScript rebuild of the RoboViz AR single-page spatial console. The 3D robot arm, AR camera workflow, inspection panels, guided training drill, and motion simulation are all functional rather than decorative.

## Stack

- **React 19** + **TypeScript**
- **Vite 8**
- **Tailwind CSS v3**
- **Three.js** (vanilla scene wrapped in a small imperative controller)
- **Vitest** for unit tests

## Getting started

```bash
npm install
npm run dev
```

Open the printed local URL (defaults to <http://localhost:5173>).

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and produce a production build in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run typecheck` | Run TypeScript only |
| `npm run test` | Run the Vitest suites once |
| `npm run lint` | Run Oxlint |

## What is functional

### Live workspace

- Orbit with drag, pan with Shift-drag, zoom with the wheel.
- Select any link from the **Robot Structure** tree or by clicking the 3D model. Search-free keyboard navigation is supported in the tree.
- **Inspector** tabs: Overview, Specs, Maintenance. Selecting a component updates the callout, specs, and maintenance records.
- **Inspect** frames the selected component. **Reset** returns the camera to the hero view.
- **Explode** separates the kinematic stack; **Simulate** starts the idle motion loop.
- **Measure** enters a two-point raycast tool. Tap two points on the robot to read the distance in metres; press `Esc` to exit.
- **Manual** opens the Specs tab (and the inspector sheet on narrow screens).
- Camera presets (`Front`, `J3 Elbow`, `J5 Wrist`, `Base`) animate the camera in AR mode.

### Command bar

The input accepts natural, case-insensitive commands:

- `inspect J5` / `select base` — select a joint
- `explode` / `collapse`
- `reset`
- `measure`
- `simulate` / `stop`
- `manual`
- `live` / `camera` / `training` / `simulation`

Unknown input produces a toast instead of failing silently.

### AR camera & repair flow

1. **Scan** — choose an issue category and target area.
2. **Upload** — capture a composited AR frame (webcam feed + 3D viewport) or upload a local photo.
3. **Fix** — diagnosis and repair checklist.
4. **Verify** — optional post-fix photo, then **Mark Fixed**. This writes `NOMINAL` status and a new inspection/due date back into the component record and resets the flow.

### Visual fault guidance

After an AR frame is captured or an issue photo is uploaded, the browser runs a small on-device visual-anomaly scan. A red bounded candidate is drawn over the image when it finds a high-contrast/warm-colour region; this is an inspection aid and always requires technician confirmation.

On the **Fix** step, the selected robot joint receives a pulsing red glow plus a camera-facing 3D arrow. **Next Arrow** advances through lockout, fastener release, cover removal, and service steps. Where the model has detailed metadata, the arrow targets the actual modeled part—for example J5 wrist mount bolts, mount ring, and wrist O-ring.

**Use Device Cam** requests the webcam through `getUserMedia`. Browsers only allow this on `localhost` or HTTPS; if permission is denied the app falls back to the simulated AR feed with an explanatory toast.

Captured frames and uploads stay in memory as data URLs — nothing leaves the browser.

### Training

The guided drill walks through four steps: locate Joint 5, explode the assembly, run the kinematic preview, and open the AR repair flow. Progress is derived from real app state, and each step's action button drives the corresponding view.

### Simulation

Switching to Simulation mode starts the motion loop and shows a live status banner. The dock's Simulate button toggles the same state.

### Responsive behavior

- Desktop (≥1280px): three-column layout with tree, viewport, and inspector/workflow panel.
- Tablet/mobile: floating drawers for the robot tree (with mode switcher) and a bottom sheet for the inspector/workflow/training panels.
- The action dock collapses into a compact six-button grid on narrow screens.

## Project structure

```
src/
  App.tsx                     orchestration, workspace state, command handling
  components/                 header, tree, panels, HUD, drawers, dock, toast
  components/RobotCanvas.tsx  React lifecycle wrapper around the 3D scene
  lib/robotScene.ts           Three.js scene, geometry, raycasting, capture
  lib/commandParser.ts        command parsing (unit tested)
  lib/arWorkflow.ts           AR step reducer and issue types (unit tested)
  data/components.ts          robot component records
  hooks/                      media stream and toast hooks
```

## Notes

- The production bundle is ~817 kB (217 kB gzipped), dominated by Three.js. Code-splitting the 3D scene is the obvious next optimization if initial load matters.
- No backend is required. All repair records are local React state and reset on reload.

## Ask AI in 3D and Live AR

The default assistant matches questions locally against the model data and
`src/data/axisMetadata.json`. The latter is a snapshot of ROBOT_COMPONENTS
from RohithxB-10/intelligent-ar-industrial-robotics at 3dec2fc,
`ai-engine/app/component_metadata.py`. Its printed-page references are
pointers from the team, not retrieved PDF passages. No API key is needed.

In 3D, select a joint or internal part and click Ask AI. In WebXR LIVE, tap
a label and then Ask AI. The joint selector lets users adjust the suggested
axis, including choosing J4 for roll. Without an explicit selection the last
taught label is used. Camera frames and AR coordinates stay on the device.

### Connect the team's FastAPI retriever later

1. In the teammate's ai-engine checkout, install requirements and put the
   matching abb_irb2600.index and chunks_metadata.json in vector_store/.
   Ensure the MiniLM model is available. The service targets OmniCore.
2. From ai-engine, run
   `python -m uvicorn app.api:app --host 127.0.0.1 --port 8000`.
   Test POST /ask with a known question. GET /health alone does not load the index.
3. In the frontend .env.local set `VITE_RAG_URL=http://localhost:8000`
   and restart Vite. For the USB phone also run `adb reverse tcp:8000 tcp:8000`.
   For a deployed client use the HTTPS API base URL, configure CORS for the
   frontend origin, and rebuild. Never put secrets in VITE_ variables.
4. Ask about Axis 3 gearbox location. A matched answer shows the document
   ID, revision and PDF page. Missing evidence or errors show a local fallback.
   Remove VITE_RAG_URL and restart to disable remote lookup.

The adapter in src/lib/assistant.ts sends supported specification, motion
and gearbox questions with explicit axis wording. Other requests stay local.
Answers are informational. The assistant does not validate repair procedures.

### Local OpenRouter fallback
From this web directory run npm ci, set OPENROUTER_API_KEY in .env.local, then run npm run dev. The Vite development server calls nvidia/nemotron-3.5-lightning:free for uncovered questions. Known fault walkthroughs and metadata work locally. Vercel serves POST /api/assistant through api/assistant.js. Set the Vercel root directory to ai-engine/web and add OPENROUTER_API_KEY to the project environment before deploying.
