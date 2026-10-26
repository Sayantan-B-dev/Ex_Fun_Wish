# AGENTS.md — Project Working Rules

These rules apply to coding agents and human contributors. The goal is a personal, polished 3D experience built with the simplest reliable solution, not a framework showcase.

## 1. Before changing code

- Inspect the repository, `package.json`, existing conventions, and current tests before editing anything.
- Preserve working code. Do not replace the project structure or rewrite whole files merely to match a suggested layout.
- Identify the smallest complete feature being requested. Make that feature work before adding enhancements.
- If a requirement is ambiguous but a safe, reversible default is available, choose it and document the assumption briefly instead of blocking progress with avoidable questions.
- Do not work ahead into future milestones unless explicitly requested.
- Keep the user-facing update factual: what changed, what was tested, and what remains.

## 2. Decision standard: simple, high-value, maintainable

Before adding a dependency, abstraction, helper layer, or effect, compare the simplest workable option with the more complex option. Choose the low-cost, high-output path unless the complex option solves a concrete problem that is already present.

Think like two experienced developers reviewing each other’s work: question unnecessary complexity, check assumptions, consider failure modes, and choose the implementation that another developer can understand quickly. This does **not** mean adding speculative architecture, a long design debate, or extra process to every task. Make the decision, state the important trade-off in a sentence, and move on.

- Prefer plain React components, clear props, a small content object, and CSS over elaborate abstractions.
- Avoid premature generic systems, factories, plugin architectures, event buses, custom shader frameworks, and one-off hooks that do not earn their existence.
- Next.js App Router and Tailwind CSS are already part of the scaffold. Do not add another router, CSS framework, state library (Redux/Zustand), physics engine, form library, GSAP, or post-processing package unless a concrete feature needs one.
- Avoid duplicate libraries that solve the same problem.
- Do not create multiple files for a one-line value without a real reason.
- Do not add comments that merely repeat what the code already says. Comment on intent, constraints, and non-obvious choices.
- Do not optimize by intuition alone when a simple measurement is possible, but do not set up an elaborate benchmarking system for a small personal site.

## 3. Scope and frontend-only architecture

- This is a frontend-only Next.js app. Keep it statically prerenderable: do not add a backend, database, authentication, API routes/route handlers, server actions, CMS, environment secrets, or server framework unless the user explicitly changes the requirement.
- Keep `src/app/layout.tsx` and `src/app/page.tsx` as server components. Put Three.js, R3F, and any browser-only code in components marked `"use client"`; do not mark the whole app as client.
- Render the rooms on the single `/` page. Do not create one Next.js route per room unless the user explicitly asks for URL-addressable rooms.
- The three room modules remain independently editable: `GreatnessRoom`, `BirthdayRoom`, and `WishesRoom`.
- Reuse common building blocks for room shells, doors, frames, and wall text.
- Keep changeable room content and asset paths in one simple data module at first. Content changes should not force geometry or navigation changes.
- Keep the navigation graph explicit: `greatness -> birthday -> wishes -> greatness`.
- The door's displayed destination and actual destination must derive from the same data, not from two duplicated strings.
- Keep one visible door per room. A portal transition is sufficient; do not introduce physical corridors or room-to-room collision logic for this requirement.
- Keep one persistent React Three Fiber `Canvas` inside a client-only boundary (for example a small `SceneRoot` client component). Change the active room within the scene rather than remounting the whole canvas on every door click.
- The profile avatar is the one exception: a tiny second canvas for the rotating model preview, kept outside the room scene so it cannot disturb pointer lock or the room's pointer events.
- Never import `three`, R3F, or the scene components into a server component; that breaks the static prerender path.
- If the site is deployed as static files, use `output: 'export'` in `next.config.ts` and keep images and asset URLs compatible with that choice.
- Render the active room, with only the minimum extra preloading needed to make the next room feel immediate.

### Current implementation map

- `src/app/page.tsx` is the server entry. It renders the client-only scene and the page heading.
- `src/scene/SceneRoot.tsx` owns the WebGL check, the single `Canvas`, active-room state, the cake state, the door-open plus fade transition, the menu and pause state, the in-world door prompt, next-room photo preload, and the fallbacks. Its module body also installs three's `setConsoleFunction` hook to drop the `Clock` deprecation notice that @react-three/fiber still triggers per canvas, while forwarding every other three.js warning and error.
- `src/components/OptionsDialog.tsx` is the Esc menu, laid out in three columns: the profile preview (draggable) with its stats, the settings (look sensitivity, WASD speed, field of view, recentre, reset) and the control list. There is no Explore button.
- `src/components/PauseOverlay.tsx` is the paused state shown whenever the room is unlocked and the menu is closed: blurred scene, a centred “Click to interact” panel and a Menu shortcut. That click is what re-requests the pointer lock, because the browser rejects a lock requested from the Esc keydown itself.
- `src/components/ClickHint.tsx` is the mouse cue on the backdrop of the pause and menu overlays: clicking outside a panel resumes the room, and the hint says so instead of leaving the visitor to guess.
- `src/components/StatsMonitor.tsx` is the bottom-left performance card (fps, frame time, jitter, draw calls, triangles, textures, geometries, JS heap, DOM nodes, long tasks, network rtt). Its `RenderMetricsBridge` sits inside the canvas, copies three's counters into the plain object in `renderMetrics.ts` once per frame, and the card samples the animation loop only twice a second, so neither one re-renders React per frame.
- `src/components/IntroOverlay.tsx` is the replaceable HTML intro shown until the first frame is drawable.
- `src/components/Candle.tsx` is the shared candle: one lathed flame geometry reused by every candle, with a wobble that respects reduced motion.
- `src/components/Cake.tsx` is the birthday cake: `F` blows out the candles and separates the eight slices, right-click eats a slice, and the empty stand summons a new cake. The profile counts whole cakes, so the score moves only when the last slice goes.
- `src/components/CakeBurst.tsx` fires five emoji sprites out of the cake in three waves when a whole cake is finished. It builds and animates them imperatively in `useFrame` (no React state per frame) and skips entirely under reduced motion.
- `src/components/ProfileCard.tsx` is the bottom-right stat card: player model that turns with the camera's yaw and pitch, name, aura, cakes eaten and the menu trigger. Its `ProfileAvatar` and `ProfileFacts` are reused by the menu.
- `src/content/rooms.ts` is the single source of truth for room order, titles, copy, palettes, text colours, frame captions with photo paths, sticky-note labels and messages, and next-room links.
- `src/components/PictureFrame.tsx` shows the caption on the photo itself once the visitor is close and hovers or taps it.
- `src/components/StickyNote.tsx` is a paper note on a table: hover or aim at it and press `F` (or tap it) to read it. `src/components/NoteCard.tsx` is the card that message opens into, with a corner close button; opening one releases the pointer so the button is clickable, closing it re-locks the pointer from that same click, and Esc or F closes it too.
- `src/scene/SceneRoot.tsx` holds the open note, so a note card suppresses the menu, the pause overlay and walking while it is on screen.
- `src/components/Model.tsx` loads a GLB through drei's shared cache, clones it, scales it to a target height or width, puts its base on the floor and centres it, and drops only that prop if the file fails. Rooms therefore give a file and a size, never a hand-tuned scale. `merge` collapses the file's many small meshes into one mesh per material (the room windows ship 94 and 25 meshes; the profile avatar 103), which keeps the draw count low enough to stay smooth; the same helper is applied to the avatar clone in `ProfileCard`.
- `src/components/cakeSlices.ts` cuts the cake model's triangles into eight wedges at load time, leaving the board whole and reporting the size of the solid filling that backs each shell piece, so the model cake keeps the cut-and-eat interaction.
- `src/components/RoomShell.tsx` builds the shared room from the model assets: tiled floor (only the texture is usable, the export's index buffer is degenerate), rug, ceiling tiles, pendant lamp, two mirrored window pairs, the glass wall with its repeating railing, and the wall boxes. Walls take a downscaled plaster photo from `public/wall-textures/`; the full-size sources live in `assets/wall-textures/` and are never served. Wall UVs are projected from world position, so the plaster keeps one tile size across every panel and every room. The starfield inside which the room floats turns continuously about the room's vertical axis.
- Lighting is one soft top-centre source per room: ambient, hemisphere, a downward directional and a point light under the pendant. No light casts shadows, so models and windows stay out of shadow maps and the room costs less to draw.
- Model furniture per room: the greatness room has the bookcase plus the reading table with its book stack and one note; the birthday room has the cake table under the model cake and the wandering, pushable balloon cluster; the wishes room has the victorian coffee table turned across the room with the candlestick, melted candles and three fanned notes.
- `src/content/layout.ts` holds the furniture placements and collision footprints. `PlayerControls` keeps the walker out of those boxes, lets low tops be jumped onto, and leaves the cake table solid.
- The quality control in the menu trades render resolution and antialiasing only (`low` / `balanced` / `high`). Room changes fade out for two seconds, swap and preload under the cover, then fade back in for two seconds.
- `src/rooms/` contains the three room compositions.
- `src/components/` contains the shared room shell, stage, door, picture frame, and wall text primitives.
- `src/tests/rooms.test.ts` checks the navigation loop, door labels, placeholder captions, wall-text colours, and that every configured photo exists under `public/`.
- The architecture diagram and data flow are documented in `DESIGN.md` §16.

## 4. Progressive loading and graceful failure

The priority is to show the first useful content quickly while later assets load quietly.

1. Render a lightweight, server-rendered HTML/CSS shell immediately.
2. Render room geometry and basic materials without waiting for external image/model files.
3. Prioritize the first room's key image and title.
4. Put image/model loading behind small, local loading boundaries with useful placeholders.
5. Preload only the next room's likely-needed assets once the current room is usable. Continue this one-room-ahead pattern after navigation.
6. Leave the scene functional if a decorative asset is slow, missing, or invalid.

Specific rules:

- Do not put every image and every room inside one large `Suspense` boundary. One unresolved picture must not hide the whole room.
- Do not load all room imagery and models on the initial visit.
- Do not `React.lazy` every small room component. Lazy-load large assets first; split code only if the bundle or load timing demonstrates a need.
- Use the loader/cache helpers provided by React Three Fiber and Drei instead of creating a new loader on every render.
- Reuse the same asset URL when an asset should share the loader cache.
- Serve 3D textures and models from `public/` at root-relative URLs such as `/assets/rooms/greatness/portrait-01.webp`. If `basePath` is configured, build those URLs through one small helper instead of hard-coding the base path in each room.
- Use `next/image` for HTML-level images in the shell or overlays. R3F textures bypass `next/image`; expose accessible captions or alt text in the surrounding HTML for the same content.
- Use Next.js `loading.tsx` only for route-level transitions. It does not replace small local `Suspense` boundaries around 3D assets.
- Handle asset errors with an appropriate placeholder or a localized error state. Do not show a raw stack trace to visitors.
- Do not let a failed optional asset block door interaction.
- Optimize large images before shipping; do not assume a browser will make a huge source image cheap.
- Avoid auto-loading remote demo HDRIs from a CDN in production. If an environment map is used, self-host a properly licensed, optimized file.

## 5. 3D performance rules

- Use basic geometry for the first room blockout. Do not import large room models before the portal loop works.
- Keep heavy Three.js imports in client components so they stay out of the server render path. Use `next/dynamic` for a whole scene only when the bundle or load timing shows a real need.
- Prefer reused geometry and material instances for repeated picture frames, trim, and decorations.
- Avoid unnecessary mounts/unmounts of expensive 3D objects and avoid rebuilding geometry/materials on every React render.
- Do not call React state setters from `useFrame` or any per-frame animation loop. Mutate Three.js object properties through refs for continuous motion.
- Use a small number of lights. Add shadows selectively and keep shadow map resolution reasonable.
- Use environment maps for convincing reflections where they work. Do not add live planar or cube-camera reflections to every glossy object.
- Prefer `MeshStandardMaterial` for most objects. Use more expensive physical material features only on a few visible accents and only when the visual benefit is clear.
- Avoid expensive full-screen post-processing until the room has a measured need for it.
- Compress models and textures; remove unused meshes/materials from asset files where practical.
- Test a mobile-sized viewport. If the scene struggles, reduce costly shadows, reflection complexity, texture sizes, and decorative object counts before adding another optimization library.
- Respect `prefers-reduced-motion`. Avoid essential information being communicated through animation alone.

## 6. Visual and content integrity

- Follow `DESIGN.md`: stylized anime-inspired shapes and colour design, supported by believable lighting/material response rather than flat cartoon visuals alone.
- Typography is one typeface — **Montenegrin Gothic One** — loaded in `layout.tsx` with the Google Fonts `<link>` embed. The generated `font-sans`, `font-display`, `font-mono` and `font-script` utilities all resolve to it; do not add a second font family, an ad-hoc font stack, or a second font pipeline. Body text and 3D wall text carry a small dark shadow for readability.
- Overlays use the `.glass` / `.glass-chip` classes in `globals.css` for frosted transparency, with `rounded-lg` panels and `rounded-md` buttons. Do not reintroduce pill corners or opaque panels.
- Keep visual polish coherent across all rooms while allowing their themes to differ.
- Keep wall text readable at the intended camera distance. Do not crowd every wall with copy.
- Use user-provided photos, text, and manually selected textures when available. Keep placeholder assets clearly temporary in code and easy to replace.
- Do not invent personal facts, relationships, achievements, memories, birthday messages, testimonials, or quotes. Use neutral placeholder labels until real copy is provided.
- Do not add AI labels, AI signatures, AI watermarks, “generated by AI” copy, model-brand badges, or hidden AI tags to the website, assets, metadata, or git messages.
- Set the page title and description with the Next.js Metadata API in `layout.tsx`; keep them accurate and free of AI badges or model names.
- Do not add watermarks to images. Preserve required author/license notices for third-party assets; a valid license notice is not an optional watermark.
- Do not insert meaningless filler text or conspicuously generic AI-sounding prose into the finished experience. Make text editable and use concise, specific human-supplied wording.
- Respect third-party asset licenses. Do not assume that every downloadable model or texture is unrestricted.

## 7. Accessibility and interaction

- Keep one guarded pointer-lock path in `PlayerControls`: request the lock on the element the controls listen to, skip requests while locked or during the browser's post-Esc cooldown, and let a click on the room be that request. Duplicate or early requests only log a pointer-lock error.
- The door should work with mouse, keyboard, and touch.
- Provide a clear pointer/hover state and a visible destination label; do not rely only on colour or animation to signal interactivity.
- Keep clickable targets large enough to use comfortably.
- Ensure text and controls remain legible on smaller screens.
- Avoid flashing transitions or motion that cannot be reduced.
- If WebGL is unavailable, display a plain, helpful fallback instead of an empty page.
- Keep essential navigation available while the next room's decorative assets are still loading.

## 8. Tiny tests, every time

Do not run `npm run lint` or `npm run build` on your own initiative in this project: the user runs those, and they delay the work. Implement what was asked and stop. Run them only when the user reports a problem or explicitly asks for a check.

Run a small, relevant test for each feature group. The minimum expectations are:

- Navigation/configuration: run `npm run test` to unit test all three links and check that each destination exists.
- Door transition: manual smoke test the full loop, including returning to the first room.
- Content changes: verify asset paths and titles, and test one missing-image path.
- Visual/loading changes: check that the scene appears before optional assets finish loading and that the console is clean.
- Client/server boundary changes: confirm the production build prerenders `/` and that no Three.js or browser-only import leaks into a server component.
- Dependency or configuration changes: run `npm run lint` and `npm run build`.

Prefer a handful of meaningful tests over a large, brittle testing setup. Add browser automation only when there is enough user flow to justify it. Never claim that a test, build, or browser check ran unless it actually ran. Report skipped checks and the reason.

## 9. Git and commit policy

Do not create commits unless the user or the repository workflow explicitly asks for commits. When commits are requested or required by the workflow:

- Make **one commit per completed feature or coherent topic**, not one commit per file edit or tiny code change.
- A commit may represent a small feature, but it must group at least two related changes or work items—for example, implementation plus its test, a room interaction plus its content/config update, or a visual change plus the required asset/config update. Do not manufacture unrelated changes just to reach a file count; finish the coherent feature before committing.
- Do not commit partial work while a feature is still broken or while its focused test is failing, unless the user explicitly asks to save a work-in-progress.
- Use a short, plain, descriptive message. No emojis, AI tagging, co-author tags, marketing language, or “generated by AI” text.
- Prefer examples such as `feat: add cyclic room navigation`, `feat: add reusable picture frames`, or `style: tune birthday room lighting`.
- Do not add an AI identity or attribution to commit messages or commit metadata.
- Never include secrets, local environment files, build output, caches, or unrelated machine-specific files.
- Do not rewrite or amend existing commits unless explicitly asked.

## 10. Safe tool and dependency use

- Inspect package scripts before running commands; use the project's existing package manager and lockfile.
- Use npm and the committed `package-lock.json`. Do not add Vite, CRA, or a second React build setup alongside Next.js. Do not upgrade Next.js, React, or Tailwind during an unrelated feature change.
- Add a dependency only when it solves an identified task. Explain the purpose briefly in the final report.
- Do not run unfamiliar install scripts, bulk-install “all” agent skills, or pipe remote scripts directly into a shell.
- Prefer official documentation and known asset libraries. Review the license of each downloaded asset.
- Do not introduce analytics, tracking, telemetry, external calls, or unneeded network dependencies.
- Do not update unrelated dependencies during a feature change.

## 11. Completion response

After finishing a requested feature, give a simple message covering:

1. What changed.
2. Which key files changed.
3. Which tests/build checks actually passed.
4. Any known limitation or next step.

Keep it direct and specific. Do not exaggerate quality, hide failures, or list every trivial edit.
