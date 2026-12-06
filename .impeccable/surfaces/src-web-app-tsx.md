---
version: 1
slug: "src-web-app-tsx"
primary_target: "src/web/App.tsx"
related_targets: ["src/web/views/Lanes.tsx","src/web/styles.css"]
---

# Surface brief: the stayonlane web pages (`ui` and `site`)

**Scope:** the React app in src/web: Lanes (new home), Board, My work, Team, Report, the task panel, dialogs and forms. Mode: operate.

**Audience and job:**
- Every teammate keeps it open daily, in a tab beside their editor, to see their own part, what the others are doing and who's stuck.
- The group also puts it on a projector in meetings.
- The leader sets up lanes and tasks here.

**Constraints:**
- Data comes only from the snapshot (`src/core/snapshot-types.ts`).
- No UI kits or CDN fonts; system font stacks only.
- Light and dark, at 1280-1440 px laptops, on projectors, and still usable at 390 px.
- Every page action keeps its CLI twin.

**Chosen direction:** Metro Line Map, picked by Shaurya on 2026-12-06. The Live Tiles challenger is adopted as the Lanes page's second view. Each person switches between Lines and Tiles, and the browser remembers the choice.

**Memorable moment:** the team drawn as a transit map. Each lane is a coloured line, its current task ringed "you are here", and a stuck line shows an amber halo.

**Unresolved:** a leader-set default view (not now); a branch-overlap warning (later).

## Direction contract

**THESIS:** The team is a transit network: each lane is a coloured line and its tasks are stations. The page refuses the category's default arrangement, status columns of interchangeable cards, as its home.

**OWN-WORLD:**
- Grounds: white, or near-black #111317 in dark mode.
- The shell: a near-black ink band.
- Lane colours: eight saturated line colours that pass AA with white text: red, blue, green, purple, orange, teal, magenta, brown.
- Lane chips: every lane appears as a round line bullet in its colour, on every page.
- Stations:
  - hollow: to do;
  - half: in review;
  - filled ink: done;
  - ringed: in progress.
- Interchange capsules: contracts.
- Signals: amber halo for quiet, red for crossings, always with words.
- Type: the system UI stack (Segoe UI on Windows), bold labels, tabular figures.

**STORY:** A teammate glances at the tab and sees:
- which line is theirs;
- what each person is doing now, from the latest commit message;
- who has gone quiet;
- where someone stepped into another lane.

They click a station for the task, or switch to Tiles for the meeting.

**FIRST VIEWPORT:**
- **Ink top bar:** project name with a line-bullet mark; tabs Lanes, Board, My work, Team, Report; freshness and Sync at the right.
- **Header:** "Lanes" with a done count, the Lines/Tiles switch, and New task (leader).
- **The lines:** one per lane, left labels (bullet, lane, owner, paths). Each runs from a "N done" terminus through ringed current stations labelled with title, commit message and age, then up to three next stations, then "+N more".
- **Connections:** interchanges join lanes that share a contract.
- **Below:** a dashed Shared line, then the people who own no lane.

**FORM:** Metro Line Map, #1 on the ordered list, adopted by the user's choice; Live Tiles (digital-design-canon-metro-typographic-tiles) as the second view. seed:0a7873245acaf0fe

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
