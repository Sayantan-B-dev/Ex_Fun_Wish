# DESIGN.md — Visual Direction

## 1. Art direction

**A cozy, cinematic anime-inspired room with believable 3D materials.** The result should feel like stepping into a beautifully lit illustrated world: expressive colours and clean silhouettes from anime backgrounds, but grounded with natural light falloff, material texture, soft shadows, and restrained reflections.

Do not make the scene a flat cartoon, and do not chase photorealism so hard that the room loses its charm. Aim for stylized semi-realism: intentional shapes, slightly idealized proportions, painterly colour choices, and physically plausible light.

The three rooms should feel like chapters in one story. Their colours and decoration can change, but they share a consistent camera scale, door language, picture-frame system, material quality, and lighting finish.

## 2. Visual priorities

Use this priority order when making trade-offs:

1. The story is instantly clear: the current room, its title, and the next door destination are easy to understand.
2. The room feels like a place, not a flat UI screenshot: walls, floor, depth, shadows, and readable perspective.
3. Personal content is the emotional focus: photos and messages should be more noticeable than decorative clutter.
4. Lighting and materials create atmosphere.
5. Motion and effects support the room instead of competing with it.
6. Performance stays smooth on an ordinary laptop and a modern phone.

Do not sacrifice the first three priorities for a glow, particle, or reflection effect.

## 3. Shared visual language

### Shapes

- Use simple architectural geometry with softened corners and selective bevels where they add warmth.
- Picture frames should share a consistent family: slim trim, a subtle inner mat, and a clean photo opening.
- The door is the main interactive object. Make its silhouette and label easy to read at a glance.
- Avoid scattering too many floating objects around the room. Keep clear negative space around titles, pictures, and doorways.

### Materials

- Walls: matte or lightly textured plaster with gentle colour variation.
- Floor: wood, warm stone, or a stylized finish with a broad, soft highlight; it should not look like a mirror.
- Frames and door details: painted wood, muted brass, or other warm accents.
- Glass: only where it helps the design. Use it sparingly because transparency and transmission can be expensive and visually noisy.
- Cloth, paper, and printed photos: mostly diffuse, with subtle surface response rather than plastic shine.

Use `MeshStandardMaterial` for most surfaces. Reserve more expensive physical-material features for a few visible accents. A convincing lighting setup will do more for the look than applying a complicated material to every object.

## 4. Palette system

These are starting tokens, not restrictions. Keep colours low-noise and let room-specific accents provide identity.

| Token | Value | Use |
| --- | --- | --- |
| `ink` | `#25233A` | Main text, dark trim, deep shadow colours |
| `warm-paper` | `#F4E9D8` | Photo mats, message cards, light wall accents |
| `soft-cream` | `#F6EBDD` | General warm highlights |
| `wood` | `#8A5B43` | Floor and warm timber |
| `brass` | `#C99B52` | Fine frame and door accents, used sparingly |
| `lavender` | `#B9A7D9` | Wishes room accents |
| `birthday-coral` | `#F08E91` | Birthday-room accents |
| `blue-shadow` | `#526B93` | Cool fill and evening tones |

Avoid pure white lighting and pure black shadows everywhere. Warm lights and cool shadow tones help the scene feel illustrated without losing depth.

## 5. Room-by-room direction

### Room 1 — BossLady HQ

**Mood:** a small personal gallery at golden hour; meaningful, composed, quietly special.

- Use a deeper blue-violet or muted teal background with warm wood and restrained brass accents.
- Let one clear headline establish the chapter. Supporting wall text should be short.
- Give the most meaningful photos the best positions and slightly more space.
- Place ten cat figures on fixed floor spots around the edges; they wander without clipping the player, furniture, walls or each other, and must not crowd the table, bookcase or door. A nearby cat plays a short yipee and swaps to a short animated pet model that looks at the visitor when they click or tap it.
- Use a warm key light as though sunlight is entering from outside the frame, plus soft cool fill to retain shadow detail.
- Avoid a trophy-room cliché. The room should celebrate personality and memories, not feel corporate.

Suggested door label: **“Continue to Birthday Girl”**.

### Room 2 — Happy Birthday

**Mood:** a joyful, softly glowing celebration; brighter and more playful than Room 1.

- Use coral, blush, peach, cream, and a small amount of gold.
- Use a dozen loose balloons with different colours and gently moving strings. They drift slowly on all three axes with independent tilts and facings, and their strings trail against the air and wobble as they move. Aim at the balloon body to see a pop prompt; a click or a tap plays a pop, throws a short spark burst, respawns a balloon elsewhere, and raises a small HUD counter.
- Scatter two hundred small bouncy balls across the floor in clearly varied sizes. Keep them low so the cake, table and wall text stay the focus.
- Make �?oHappy Birthday�?? the dominant text element.
- Use warmer light and slightly stronger highlights, but avoid blowing out pale walls or skin tones in photos.
- Prefer a few deliberate decorations over a dense party asset pack.
- The cake is the interactive centrepiece: one click lifts it toward the view, plays the nom-nom sound and fades it to zero before leaving the empty table. The table then plays the ta-da sound and summons a fresh cake. The profile counts whole cakes, and the random happy-emoji burst plays after the eat beat. Keep its prompt close to the cake and its feedback immediate.

Suggested door label: **“Enter Make a Wish”**.

### Room 3 — All the Wishes

**Mood:** a warm, intimate memory wall; softer and more reflective, with a sense of a thoughtful finale.

- Use lavender, soft blue, warm paper, and small golden light accents.
- Treat wishes like notes or framed messages. Use clear typography and sufficient spacing.
- Let the wall feel collected over time without making every item equally prominent.
- Hang five soft cats above the furniture. They keep their original colours, drift through the air on all three axes, carry a soft glowing outline, and spin when the aimed ray crosses a small body hitbox, not the empty space around them. The oiia loop plays over the root music while they spin; looking away stops it.
- Light the text and message surfaces evenly enough to remain readable.
- The route back to Room 1 should still be obvious; this is a loop, not a dead end.

Suggested door label: **“Begin BossLady HQ”**.

## 6. Lighting

The desired look is cinematic and stylized, not a physically exhaustive lighting simulation.

- Start with one main directional or area-like light that establishes a clear light direction.
- Add gentle ambient/hemi fill so unlit faces and wall pictures do not collapse into black.
- Use a subtle rim or accent light only when it separates the door, frames, or important objects from the background.
- Let the birthday room feel warmer; let Room 1 use a more gallery-like warm/cool contrast; let Room 3 feel soft and intimate.
- Use contact shadows to ground furniture and frames, but keep shadow maps modest and only cast important shadows.
- Test colour management and tone mapping once with real assets. Do not stack excessive glow, bloom, vignette, chromatic aberration, and film grain.
- Use lighting to establish hierarchy: the title, selected photographs, and door should read before background decoration.

## 7. Reflections and highlights

Reflections should add material richness, not turn every surface glossy.

- Use a small, licensed, self-hosted environment map for image-based reflections and ambient material lighting.
- Put the clearest highlights on metal trim, the door handle, glass accents, or polished frame edges.
- Give floors medium-to-high roughness so highlights are broad and soft. Avoid mirror-like floors unless a room concept specifically calls for one.
- Prefer an environment map for stable, low-cost reflections. Reserve live planar or cube-camera reflections for one clearly justified feature, if any.
- Do not use high-cost transparent/transmissive materials on many objects.
- If a surface looks wrong, first check its roughness, environment map, light direction, and colour management before adding a shader.

## 8. Toon style with realistic depth

Use art direction first, effects second.

- Establish readable silhouettes, deliberate colour blocks, slightly simplified forms, and carefully controlled light/shadow regions.
- Keep some edge definition through material contrast, frame geometry, and lighting.
- Let textures be subtle and scaled appropriately; avoid noisy, high-frequency surface detail on every wall.
- If a more explicit toon ramp or outline effect is later requested, add it as a contained experiment and compare it against the simpler standard-material version. Keep a non-effect fallback and measure performance.
- Do not add a global outline shader or a full post-processing stack at the blockout stage.

## 9. Camera and room composition

- Start with a fixed interior camera at a believable standing eye level. The first view should show the room title/content and the door without requiring exploration.
- Keep the initial camera motion minimal. A subtle settle or short transition is enough.
- A limited look-around interaction may be added later, but it must not make the door hard to find or move important text out of view.
- Keep wall pictures aligned to the wall plane, with consistent spacing and margins. Test their size from the actual camera angle, not only from a front-facing editor view.
- Use the camera frustum as a layout constraint: wall content near edges may need extra margins because perspective can make it hard to read.
- Do not introduce first-person walking, physics, and collision just to make the scene feel 3D. The initial concept is an interior viewpoint with clickable portal navigation.

## 10. Wall text and photographs

- Keep the primary title large and short.
- Start the front-wall title and intro near the left wall with clear padding, and keep their right edge well clear of the door and its trim.
- Use smaller text only for captions, names, dates, and brief messages that remain readable at the intended resolution.
- Long wishes can be placed on a framed note, a focused panel, or an accessible overlay rather than squeezed onto a wall.
- Use the same reusable picture-frame component so replacing a photo does not alter the geometry.
- Keep the caption on the photo itself: a low scrim at the bottom edge that appears on hover once the visitor is close enough to read it, and on tap for touch screens.
- Keep image crop/fit configurable. Use consistent frame ratios unless the photograph makes another ratio clearly better.
- Show a tasteful placeholder while an image loads. A failed picture should not make the frame disappear.
- Use descriptive filenames and alt text where the content is represented in HTML. Avoid adding invented personal details or generic filler messages.
- Typography is a single typeface across the project — **Montenegrin Gothic One**, self-hosted in `public/fonts/` and declared in `globals.css`, then preloaded in `layout.tsx`. Every font utility (`font-sans`, `font-display`, `font-mono`, `font-script`) resolves to it, and 3D wall and caption text draws from the same family; text carries a small drop shadow so light copy stays readable over bright walls.
- Overlays (menu, pause prompt, profile card, HUD chips) use frosted glass: translucent dark fill, backdrop blur, thin light border and a soft inner highlight. Corners stay sharp — panels `rounded-lg`, buttons and chips `rounded-md` — not pill-shaped.

## 11. Door interaction and transitions

- Each room has one visible, obvious, clickable door.
- The door's label must match the destination configured in the room data.
- Make the interaction work with a pointer, touch, and keyboard. Include a visible hover/focus response.
- Let the door swing on its hinge as the visitor enters with the door sound, then use one short fade for the room change. Skip the hinge animation under reduced motion.
- Keep viewer preferences (look sensitivity, WASD speed, field of view), the profile card and the short room message in one menu. It opens on first load and on `Esc`. Closing it leaves the room paused behind a centred “Click to interact” prompt: the browser refuses a fresh pointer lock requested from the same `Esc` press, so the click is the reliable way back in. A quiet walk loop overlays the root music only while the player's horizontal movement actually changes position, so walls and furniture do not produce footsteps.
- Keep the next room title or destination visible enough to orient the visitor after the transition.
- Do not make a long, silent intro or image crawl mandatory before users can continue. The one intentional wait is the intro preload of the core assets plus the landing room; it must show real progress and reveal the room as soon as they are warm.
- Respect reduced-motion preferences by shortening or disabling non-essential movement.

## 12. Intro and loading reveal

The intro is the one blocking wait, and it loads only the core assets plus the room the visitor lands in:

1. Show the server-rendered HTML/CSS intro immediately.
2. Read the checked-in file index once and preload the `core` scope plus the landing room through one shared module.
3. Show completed files, total files and the current file; never fake progress.
4. Cap oversized textures at runtime while keeping every authored map, then release replaced decoded originals.
5. Compile shaders and paint a few frames behind the intro.
6. Reveal the room once it is warm, then warm the other two rooms in the background, at low concurrency and in door order.
7. When a door points at a room that is still warming, the door waits and shows that room's real progress instead of starting a fetch inside the transition.

Keep the HTML shell server-rendered by Next.js and the 3D layer client-only. A visitor should see an intentional background and loading state before the WebGL scene hydrates. Keep the intro as a separate, replaceable module. It must not become entangled with room geometry or room content. The active tier is chosen once per page load: Save-Data, a 2G/3G connection or a coarse pointer selects the reduced `-low.glb` exports, and the index marks those entries `low` while files without a reduced version are `both`. The intro and the background warmers never fetch the other tier.

## 13. Responsive and performance expectations

- The scene should adapt to wide screens and narrow phone screens without clipping core navigation.
- Keep the door activation area generous even if the visual handle is small.
- Keep page metadata, headings, and essential help text in server-rendered HTML; the 3D scene is a client enhancement, not the only way to understand the page.
- If the door is rendered only in WebGL, add an HTML control or overlay label for keyboard and assistive access instead of relying on a canvas hit target alone.
- Use Tailwind for the HTML shell and controls; keep material and appearance decisions in Three.js materials.
- Scale texture dimensions to visible size; a wall photograph does not need a massive source image when it occupies a modest part of the viewport.
- Share materials/geometries, limit live shadows, and do not render unused detailed rooms.
- If frame rate drops, simplify in this order: shadows, reflection complexity, texture sizes, decorative object count, and then optional effects.
- Keep the scene attractive even when optional post-processing is disabled.
- Test at least one mobile-sized viewport and one desktop-sized viewport before calling the visual pass complete.

## 14. Visual acceptance checklist

- [ ] The scene reads as an anime-inspired, softly realistic 3D environment.
- [ ] The three rooms feel related but have distinct emotional palettes.
- [ ] The first room appears before decorative content finishes loading.
- [ ] Photos and text are the visual focus; decorations stay secondary.
- [ ] The door is obvious, operable, and labelled with the correct destination.
- [ ] Lighting adds depth without hiding important content.
- [ ] Reflections are selective and believable, not mirror-like everywhere.
- [ ] The experience remains usable at phone-sized dimensions.
- [ ] The scene still works if non-essential effects and assets are unavailable.

## 15. Next.js presentation notes

- `layout.tsx` and `page.tsx` stay server-rendered. Put WebGL and room interaction in client components so the first HTML paint remains cheap and reliable.
- Keep first-paint styling (background, loading copy, fallback) in plain HTML/CSS/Tailwind; do not depend on the canvas mounting to look finished.
- The 3D scene may hydrate a moment after the shell. Avoid large layout shifts when it appears.
- Static deployment is the default assumption. Self-host fonts, textures, models, and environment maps under `public/` and keep their URLs compatible with `basePath`.
- The site is installable as a PWA: `src/app/manifest.ts` declares landscape fullscreen with a standalone fallback, `public/sw.js` caches the shell and opened rooms for offline use, and `src/components/InstallApp.tsx` offers the browser prompt in the menu. Registration is production-only so the dev server never serves stale chunks.
- On a coarse pointer, `src/components/FullscreenOnTouch.tsx` requests fullscreen and a landscape orientation lock from the first real touch, never on page load. An installed PWA skips the request, and the room skips its orientation reload while fullscreen is active so the one-shot gesture is not lost.
- Page title and description belong in Next.js metadata. They should describe the experience in plain language, with no AI branding.

## 16. Implementation architecture

The first milestone is a single-route Next.js app. The page is server-rendered; the 3D room is a client-only layer with an HTML overlay for navigation, status, and fallbacks.

```text
src/app/page.tsx                  server component, hidden page heading, static shell
  └─ src/scene/SceneRoot.tsx      "use client"; WebGL check, Canvas, active room
       ├─ src/rooms/              GreatnessRoom / BirthdayRoom / WishesRoom
       │    └─ RoomStage         shared title, intro, frame slot, and door
       │         ├─ RoomShell     walls, floor, ceiling, trim, and lights
       │         ├─ WallText      local canvas texture, no remote font
       │         ├─ PictureFrame  photo loading, placeholder, hover captions
       │         ├─ Cake          pickup-and-eat beat, then cake respawn
       │         ├─ CakeBurst     random happy-emoji waves after a cake is eaten
       │         ├─ SpaceTheater  wishes-room button, space screen, picture-driven lights
       │         └─ Door          procedural glossy door, destination label, hinge swing
       ├─ src/scene/assets.ts    scoped index, per-room readiness, texture cap, caches
       ├─ IntroOverlay            HTML intro and real asset progress until the scene is warm
       ├─ OptionsDialog           Esc menu: profile and live age, settings, controls
       ├─ PauseOverlay            paused prompt: blurred room, click to interact, menu shortcut
       ├─ ProfileCard             live age under the card, camera-following model, name, date of birth, cakes eaten, menu
       └─ HTML overlay            header, progress, control hint, cake prompt, status

src/content/rooms.ts              room data and navigation graph
src/tests/rooms.test.ts           loop, label, and placeholder checks
```

**Data flow:** `content/rooms.ts` defines `greatness -> birthday -> wishes -> greatness` and each room's content. `SceneRoot` owns the active room. The door label is computed from the current room's `next` field, so the visible destination and the actual destination cannot drift. The 3D door and the HTML button call the same transition function.

**Loading and failure:** the server renders the page shell. `SceneRoot` checks WebGL in the browser, preloads the core assets plus the landing room through `scene/assets.ts` while the intro reports real progress, compiles shaders, then mounts the Canvas and reveals the room. The other two rooms warm in the background at low concurrency; a door whose room is still warming waits with that room's progress. If WebGL is missing, the page shows a plain HTML fallback. A failed model or photo costs one prop, never the room. The door is reached in the room itself: click it, or walk close and press `E` once the prompt appears. The menu repeats which room the door leads to and is always one `Esc` away.

**Root music:** `content/music.ts` scans every audio file in `public/music` at build/start time and sorts it alphabetically; the page passes that playlist to the scene. `scene/assets.ts` caches a blob URL for each downloaded track, and `scene/useMusic.ts` asks it for only the next two tracks while one plays, so the intro never waits for music and the first track streams in on demand. The same hook owns one persistent audio element so playback survives room changes and loops the playlist. Playback is wanted by default, with a retry on `canplay` and on the first pointer or key gesture because browsers block autoplay. `components/MusicControls.tsx` sits in the Esc menu footer and exposes previous, play/pause, next, mute, the current track, a seek timer and a volume slider. `components/OptionsDialog.tsx` passes those controls through from `SceneRoot`. `scene/useSfx.ts` owns the looping oiia track, the walking loop, and the pet, balloon-pop, cake-eating, cake-summon, book-opening and door effects; the oiia loop plays over the root music without interrupting it.

**Space cinema:** the wishes room carries a red button on the wall beside its door. Aiming at it and clicking (or tapping it) starts `public/vid/oiiaoiia.mp4` on a screen that hangs in the space beyond the balcony glass, square to the sofa, looping with its own audio track; the same button pauses it. The element and its `VideoTexture` are built on the first press with `preload="none"`, so pressing the button — not the intro — pays for the file, and the browser streams it in range requests instead of waiting for the whole 13 MB: the screen appears on the first decoded frame, and the button blinks faster until then. One point light sits between the glass and the picture, samples the playing frame four times a second for its colour, and follows its brightness every frame, so the room reads as a cinema in space. Its audio sits a tenth below the authored level, so the show stays under the root playlist. While the screen plays, the root playlist is paused and resumes when the screen stops or the room is left.

**Touch controls:** an upright phone gets the rotate panel instead of the room. In landscape, `TouchJoystick` gives a left walk stick and a right look stick, and every interaction is a direct tap on the object or on the room — balloons, the cake, notes, frames, the space cinema button, the door and the sofa all keep their existing tap paths. The seated "tap the room to stand" cue sits at the bottom of the screen, clear of both sticks. Both sticks are 20% larger than the proof-of-concept size so a thumb has something to push, and a coarse pointer starts from look sensitivity 1.00× and walk speed 4 m/s: the defaults are chosen per pointer, and Reset restores the pair that matches the device in hand. The greatness-room cats are the one touch-specific rule: `WanderingCats` changes the cat the crosshair rests on without a tap, while each cat keeps a two-second cooldown as itself and several cats may be changed at once.

**Content changes:** copy, captions, palettes, text colours, photo paths, and destinations belong in `rooms.ts`, not in the room geometry. Frame layout lives in the room components; shared layout and materials belong in `components/`. Each frame may carry an `image` path served from `public/`; it enters the shared preload pass, is downscaled before the room mounts, and keeps showing its flat placeholder colour if the file is missing. An animated frame is authored as a GIF in `assets/frames/` and shipped as a short `.mp4` clip next to the stills: the loader recognises the clip by its extension, downloads it with the rest of the intro, and `PictureFrame` plays it through a `VideoTexture` on an element parked in the page, because a GIF used as a texture source stops advancing on one frame on phones while every browser decodes a clip on the media pipeline. The demo files currently sit under `public/images/room*/`; real photos can live under `public/assets/rooms/` instead, as long as the path in `rooms.ts` matches.

**Checks:** `npm run test` covers the navigation loop, door labels, photo paths, profile dates and live age, model references, the full music folder and interaction-sound paths; `npm run lint` and `npm run build` cover types, the client/server boundary, and static prerendering.
