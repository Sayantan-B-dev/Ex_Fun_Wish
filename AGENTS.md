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
- Load the core assets and the room the visitor lands in behind the intro, report real progress, and reveal only once those assets and shaders are warm. Warm the other two rooms in the background while the visitor explores, and make the door wait with visible progress if its destination is still warming; never start a room fetch inside a transition. Devices that report Save-Data, a 2G/3G connection or a coarse pointer take the `low` tier, which swaps in the reduced model exports. Fetch the next two music tracks only while the current one plays; never preload the whole playlist during the intro.

### Current implementation map

- `src/app/page.tsx` is the server entry. It reads every audio file in `public/music`, passes the playlist to the client-only scene and renders the page heading.
- `src/scene/SceneRoot.tsx` owns the WebGL check, the single `Canvas`, the asset gate, first-frame shader warmup, active-room state, the cake state, the door-open plus fade transition, the menu and pause state, the in-world door prompt, and the fallbacks. It also mounts the root music hook and the effect sounds so they survive room changes. Its module body installs three's `setConsoleFunction` hook to drop the `Clock` deprecation notice that @react-three/fiber still triggers per canvas, while forwarding every other three.js warning and error.
- `src/scene/assets.ts` is the single loader and cache. `public/fetch_file_index.json` is the checked-in list of every preloaded file (type, room scope, tier, byte size, display name); the module fetches it once, gates the intro on `core` plus the landing room, and warms the other rooms at low concurrency after the reveal. `getAssetTier()` freezes `low` or `high` for the page load, and `matchesTier()` keeps the other tier's files out of both the intro and the room warmers. `whenRoomReady(room)` is what `SceneRoot` awaits before a door transition when that room is still warming. It caps oversized textures while keeping every authored map, closes replaced decoded bitmaps, caches prepared/merged templates and animation clips, decodes Draco geometry for the reduced exports, and turns downloaded clips and music into blob URLs. `preloadMusic()` warms later tracks outside the intro total. `src/scene/useAssets.ts` exposes intro and per-room progress.
- `src/content/models.ts` is the single model URL manifest shared by the loader and the rooms. The shipped GLBs in `public/modles/` are the authored files; the loader only caps textures at 1024 px at runtime, keeping every authored map. `LOW_MODEL_VARIANTS` maps a logical model to its `-low.glb` export; `getModelUrlForTier()` is the only switch point, so rooms keep passing `MODELS.*`. Those reduced exports may be Draco-compressed (decoded by the self-hosted files in `public/draco/`), while the full exports must not require Draco, meshopt or KTX2; run `npx @gltf-transform/cli copy` on any other compressed file before shipping it. A meshopt + WebP compression pass was tried and rolled back because it visibly damaged several models, so re-run any compression only with a render comparison. `src/content/music.ts` scans the music folder at build/start time, sorts the files alphabetically and derives their titles, so adding an audio file does not need a code change.
- `src/scene/useMusic.ts` owns one persistent audio element, keeps playback wanted by default and retries on `canplay` and the first pointer/key gesture because autoplay is blocked, loops through the playlist on `ended`, and exposes play, previous, next, mute, volume, elapsed time, duration and seek. While a track plays it fetches only the next two tracks. `src/scene/useSfx.ts` owns the looping oiia sound, the walking loop, and the one-shot pet, balloon-pop, cake-eating, cake-summon, book-opening and door sounds. `PlayerControls` starts and stops the walking loop from real horizontal movement, so holding a key against a wall stays silent. `src/content/profile.ts` reads the supplied name and date of birth from `NEXT_PUBLIC_PROFILE_NAME` and `NEXT_PUBLIC_PROFILE_DOB`, falls back to local defaults, and derives the live calendar age.
- `src/components/OptionsDialog.tsx` is the Esc menu, laid out in three columns: the profile preview (draggable) with its live age and stats, the settings (look sensitivity, WASD speed, field of view, recentre, reset, install app when available) and the control list. `src/components/MusicControls.tsx` is the centred root-music footer with previous, play/pause, next, mute, the current track name, a seek timer and a volume slider. There is no Explore button.
- `src/components/PauseOverlay.tsx` is the paused state shown whenever the room is unlocked and the menu is closed: blurred scene, a centred “Click to interact” panel and a Menu shortcut. That click is what re-requests the pointer lock, because the browser rejects a lock requested from the Esc keydown itself.
- `src/components/ClickHint.tsx` is the mouse cue on the backdrop of the pause and menu overlays: clicking outside a panel resumes the room, and the hint says so instead of leaving the visitor to guess.
- `src/components/StatsMonitor.tsx` is the bottom-left performance card (fps, frame time, jitter, draw calls, triangles, textures, geometries, JS heap and heap limit, DOM nodes, long tasks, network rtt). Its `RenderMetricsBridge` sits inside the canvas, copies three's counters into the plain object in `renderMetrics.ts` once per frame, and the card samples once a second, so neither one re-renders React per frame.
- `src/components/IntroOverlay.tsx` is the replaceable HTML intro shown until the scene is warm; it reports real byte progress, completed assets and the current file.
- `src/app/manifest.ts` is the installable-app manifest: standalone/fullscreen display, landscape orientation, theme colours and the 192/512/maskable icons. `src/components/PwaRegistration.tsx` registers `public/sw.js` only in production; the worker precaches the shell, fonts and icons, then caches opened rooms and media at runtime, with `public/offline.html` as the fallback. `src/components/InstallApp.tsx` shows the browser install prompt in the menu and iOS Add to Home Screen guidance. The typeface is self-hosted from `public/fonts/` so the installed app works without Google Fonts.
- `src/components/Cake.tsx` is the birthday cake: one click lifts the cake toward the view, plays the nom-nom sound and fades every cake material to zero before leaving the bare table. A click on the table plays the ta-da sound, throws a large sparkle, and summons a new cake. The profile counts whole cakes, so the score moves once per cake.
- `src/components/CakeBurst.tsx` throws a small random selection of happy emoji sprites out of the cake in two short waves when a whole cake is finished. It builds and animates them imperatively in `useFrame` (no React state per frame) and skips entirely under reduced motion.
- `src/components/ProfileCard.tsx` is the bottom-right stat card: the padded live age sits under the card, with the player model that turns with the camera's yaw and pitch, name, date of birth, cakes eaten and the menu trigger inside it. `src/components/LiveAge.tsx` shows `00y00m00d`, `00h00m00s` and `000ms` as three fixed boxes, or stacked on the compact touch card, and updates through refs without re-rendering React. Its `ProfileAvatar`, `ProfileFacts` and `LiveAge` are reused by the menu.
- `src/content/rooms.ts` is the single source of truth for room order, titles, copy, palettes, text colours, frame captions with photo paths, sticky-note labels and messages, and next-room links. `src/components/RoomStage.tsx` starts the room title and intro at the left wall with padding and keeps their right edge clear of the door; the door label stays centred.
- `src/components/PictureFrame.tsx` shows a substantially larger caption on the photo itself once the visitor is close and hovers or taps it. A still frame is a shared loader texture; an animated frame is a short looping clip played through a parked `<video>` and its `VideoTexture`, because a GIF used as a texture source freezes on one frame on phones. The clip is downloaded with the rest of the intro, so a door transition never fetches one, and the cover-fit waits for the clip's metadata before cropping it. The authored GIFs live in `assets/frames/` as sources and are never served, the same rule the full-size wall textures follow.
- `src/components/StickyNote.tsx` is a paper note on a table: aim at it and click (or tap it) to read it. `src/components/NoteCard.tsx` is the card that message opens into, with a corner close button; opening one plays the book sound, releases the pointer so the button is clickable, closing it re-locks the pointer from that same click, and Esc closes it too.
- `src/scene/SceneRoot.tsx` holds the open note, so a note card suppresses the menu, the pause overlay and walking while it is on screen.
- `src/components/Model.tsx` loads a GLB through the shared cache in `src/scene/assets.ts`, clones it, scales it to a target height or width, puts its base on the floor and centres it, and drops only that prop if the file fails. Rooms therefore give a file and a size, never a hand-tuned scale. Clones share cached geometry and materials, and the primitive opts out of R3F disposal so one unmount cannot free another room's copy. `merge` collapses the file's many small meshes into one mesh per material (the cake and profile avatar are the main cases), which keeps the draw count low enough to stay smooth; the same helper is applied to the avatar clone in `ProfileCard`. Optional `animate` plays the file's cached clips, and optional `outline` adds additive backface shells while preserving the original materials.
- `src/components/RoomShell.tsx` builds the shared room from the model assets: tiled floor (only the texture is usable, the export's index buffer is degenerate), rug, ceiling tiles, pendant lamp, two mirrored window pairs built procedurally, the glass wall with its repeating railing, and the wall boxes. Walls take a downscaled plaster photo from `public/wall-textures/`; the full-size sources live in `assets/wall-textures/` and are never served. Wall UVs are projected from world position, so the plaster keeps one tile size across every panel and every room. Each room uses a different space backdrop (`space1/2/3`); it turns continuously about the room's vertical axis, and the point-cloud version is cleared in a cylinder around the room so nothing intersects the walls.
- Lighting is one soft top-centre source per room: ambient, a downward directional and a point light under the pendant. No light casts shadows, so models and windows stay out of shadow maps and the room costs less to draw.
- Model furniture per room: the greatness room has the bookcase plus the reading table with its book stack and one note; the birthday room has the cake table under the model cake and twelve colour-varied balloons that drift through the air on wiggling threads; the wishes room has the victorian coffee table turned across the room with the candlestick, melted candles and three fanned notes.
- `src/components/WanderingCats.tsx` places ten `cat_box_meme` cats on fixed floor spots in the greatness room. They wander without clipping the player, walls, furniture or each other. On desktop a nearby cat shows a pet prompt, and aiming at its body and clicking plays a yipee sound, swaps it to the animated `limca_cat` model facing the player for 2.16 seconds, then restores it. On a coarse pointer there is no prompt and no tap: the crosshair resting on a cat's body changes it, within the same 1.9 m range. A tap still works on touch as a fallback. Every cat is tracked separately, so any number can be changed at once, and a cat that has changed back waits two seconds as itself before it can change again.
- `src/components/FloorBalls.tsx` fills the birthday room with two hundred instanced bouncy balls of varied size. They collide with the player, walls, and the room's furniture boxes, and can be batted around. The room's twelve helium balloons wander and bob on all three axes, tilt and turn independently, and show a pop prompt only when the aimed ray hits the balloon body; a left click or a tap then pops it, their strings trail backward against the drift and wobble in the air, and a small HUD counter tracks the pops through the session.
- `src/components/FloatingCats.tsx` hangs five larger cats in the wishes room; they wander widely and bob on all three axes, keep their original colours, show an additive outline, and spin immediately when the aimed ray crosses the small body hitbox. Sparkles stream from a spinning cat's body, and while any cat spins the oiia loop plays over the root music; looking away stops the effect.
- `src/components/SpaceTheater.tsx` is the wishes room's red alarm button on the wall beside the door. Pressing it (aim and click, or tap) starts `public/vid/oiiaoiia.mp4` on a screen hanging in the space past the balcony glass, square to the sofa, looping with its own sound; pressing it again pauses the screen. The element is created with `preload="none"`, so nothing is fetched until the press; after that the browser streams the file in range requests and the picture appears on its first decoded frame, while the button blinks a faster alarm until then. The show plays a tenth below its authored level so it sits under the root music. One point light between the glass and the picture samples the frame four times a second on a 16×9 canvas for its colour and follows its brightness every frame, so the room, the sofa and the visitor pick up whatever is on screen; nothing casts shadows, so that one light already reaches the whole room. While the screen plays, `SceneRoot` pauses the root playlist and resumes it on stop or on leaving the room.
- On a phone the room is driven from the HUD: `src/components/OrientationGate.tsx` is the portrait gate that reloads into landscape, `src/components/FullscreenOnTouch.tsx` asks for fullscreen and a landscape lock on the first real touch (never on load, and skipped in an installed PWA), `src/components/TouchJoystick.tsx` is the left walk stick and the right look stick, and everything else is a direct tap on the object or on the room. The stats card is left out on touch, and the seated "tap the room to stand" cue sits at the bottom of the screen, clear of the sticks. Both sticks are drawn at thumb size, 20% larger than the first proof of concept, and a coarse pointer starts from look sensitivity 1.00× and walk speed 4 m/s — the same values the menu's Reset restores, so the defaults follow the pointer rather than one shared pair of numbers.
- `src/content/layout.ts` holds the furniture placements and collision footprints. `PlayerControls` keeps the walker out of those boxes, lets low tops be jumped onto, and leaves the cake table solid.
- `src/components/Door.tsx` builds the door from boxes: a glossy dark lacquer leaf with a raised panel, a brass handle and the room's trim. It loads no model file. Opening a door plays the FNAF door sound before the fade.
- The quality control in the menu trades render resolution, antialiasing and shader precision only (`low` / `balanced` / `high`). Room changes fade out for two seconds, swap while the screen is dark, then fade back in for two seconds.
- `src/rooms/` contains the three room compositions.
- `src/components/` contains the shared room shell, stage, door, picture frame, and wall text primitives.
- `src/tests/rooms.test.ts` checks the navigation loop, door labels, placeholder captions, wall-text colours, that every configured photo exists under `public/`, that every manifest model, interaction sound and space-cinema video exists on disk, and that every file in `public/music` appears in the alphabetical playlist. `src/tests/pwa.test.ts` checks the install icons, manifest display/orientation, offline shell and service worker hooks.
- The architecture diagram and data flow are documented in `DESIGN.md` §16.

## 4. Loading and graceful failure

The priority is a truthful, finished-looking intro while every room warms, followed by a smooth reveal.

1. Render a lightweight, server-rendered HTML/CSS shell immediately.
2. Show the intro and its progress bar before mounting the WebGL canvas.
3. Read the checked-in file index once, then load the `core` assets and the landing room through one shared loader module.
4. Report completed files, total files and the current file; never fake progress.
5. Cap oversized model textures at runtime while keeping every authored PBR map, and close decoded bitmaps once the smaller copy exists.
6. Warm shaders and draw a few frames behind the intro before revealing the room.
7. Warm the other two rooms at low concurrency after the reveal, in door order.
8. Leave the scene functional if one decorative asset is slow, missing, or invalid.

Specific rules:

- Do not put every image and every room inside one large `Suspense` boundary. One unresolved picture must not hide the whole room.
- The intro is the one intentional blocking wait, and it covers only the core plus the landing room. Door transitions must never start a fetch; when the destination is still warming, the door waits with visible progress.
- Do not `React.lazy` every small room component. Split code only if the bundle or load timing demonstrates a need.
- Use the shared loader/cache in `src/scene/assets.ts` instead of creating a loader on every render.
- Reuse the same asset URL when an asset should share the loader cache.
- Serve 3D textures and models from `public/` at root-relative URLs such as `/assets/rooms/greatness/portrait-01.webp`. If `basePath` is configured, build those URLs through one small helper instead of hard-coding the base path in each room.
- Use `next/image` for HTML-level images in the shell or overlays. R3F textures bypass `next/image`; expose accessible captions or alt text in the surrounding HTML for the same content.
- Use Next.js `loading.tsx` only for route-level transitions. It does not replace the initial asset preload.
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
- Typography is one typeface — **Montenegrin Gothic One** — self-hosted from `public/fonts/` and declared in `globals.css`, then preloaded in `layout.tsx`. The generated `font-sans`, `font-display`, `font-mono` and `font-script` utilities all resolve to it; do not add a second font family, an ad-hoc font stack, a second font pipeline, or a remote font request. Body text and 3D wall text carry a small dark shadow for readability.
- Overlays use the `.glass` / `.glass-chip` classes in `globals.css` for frosted transparency, with `rounded-lg` panels and `rounded-md` buttons. Do not reintroduce pill corners or opaque panels. On the `low` profile `data-quality` disables the live blur and strengthens the tint, because backdrop blur over the canvas forces a compositor readback every frame.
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
