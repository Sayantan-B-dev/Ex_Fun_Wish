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

### Room 1 — Her Greatness

**Mood:** a small personal gallery at golden hour; meaningful, composed, quietly special.

- Use a deeper blue-violet or muted teal background with warm wood and restrained brass accents.
- Let one clear headline establish the chapter. Supporting wall text should be short.
- Give the most meaningful photos the best positions and slightly more space.
- Use a warm key light as though sunlight is entering from outside the frame, plus soft cool fill to retain shadow detail.
- Avoid a trophy-room cliché. The room should celebrate personality and memories, not feel corporate.

Suggested door label: **“Continue to Her Birthday”**.

### Room 2 — Happy Birthday

**Mood:** a joyful, softly glowing celebration; brighter and more playful than Room 1.

- Use coral, blush, peach, cream, and a small amount of gold.
- Use balloons, ribbons, or confetti only if they stay low in count and do not obstruct wall content.
- Make “Happy Birthday” the dominant text element.
- Use warmer light and slightly stronger highlights, but avoid blowing out pale walls or skin tones in photos.
- Prefer a few deliberate decorations over a dense party asset pack.
- The cake is the interactive centrepiece: `F` blows out the candles and cuts it into eight separated slices, a right-click eats a slice, and once the stand is empty a click summons a fresh cake. The profile counts whole cakes, not slices. Keep its prompt close to the cake and its feedback immediate.

Suggested door label: **“Enter All Your Wishes”**.

### Room 3 — All the Wishes

**Mood:** a warm, intimate memory wall; softer and more reflective, with a sense of a thoughtful finale.

- Use lavender, soft blue, warm paper, and small golden light accents.
- Treat wishes like notes or framed messages. Use clear typography and sufficient spacing.
- Let the wall feel collected over time without making every item equally prominent.
- Light the text and message surfaces evenly enough to remain readable.
- The route back to Room 1 should still be obvious; this is a loop, not a dead end.

Suggested door label: **“Begin Her Story Again”**.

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
- Use smaller text only for captions, names, dates, and brief messages that remain readable at the intended resolution.
- Long wishes can be placed on a framed note, a focused panel, or an accessible overlay rather than squeezed onto a wall.
- Use the same reusable picture-frame component so replacing a photo does not alter the geometry.
- Keep the caption on the photo itself: a low scrim at the bottom edge that appears on hover once the visitor is close enough to read it, and on tap for touch screens.
- Keep image crop/fit configurable. Use consistent frame ratios unless the photograph makes another ratio clearly better.
- Show a tasteful placeholder while an image loads. A failed picture should not make the frame disappear.
- Use descriptive filenames and alt text where the content is represented in HTML. Avoid adding invented personal details or generic filler messages.
- Typography is a single typeface across the project — **Montenegrin Gothic One**, loaded with the Google Fonts `<link>` embed in `layout.tsx`. Every font utility (`font-sans`, `font-display`, `font-mono`, `font-script`) resolves to it, and 3D wall and caption text draws from the same family; text carries a small drop shadow so light copy stays readable over bright walls.
- Overlays (menu, pause prompt, profile card, HUD chips) use frosted glass: translucent dark fill, backdrop blur, thin light border and a soft inner highlight. Corners stay sharp — panels `rounded-lg`, buttons and chips `rounded-md` — not pill-shaped.

## 11. Door interaction and transitions

- Each room has one visible, obvious, clickable door.
- The door's label must match the destination configured in the room data.
- Make the interaction work with a pointer, touch, and keyboard. Include a visible hover/focus response.
- Let the door swing on its hinge as the visitor enters, then use one short fade for the room change. Skip the hinge animation under reduced motion.
- Keep viewer preferences (look sensitivity, WASD speed, field of view), the profile card and the short room message in one menu. It opens on first load and on `Esc`. Closing it leaves the room paused behind a centred “Click to interact” prompt: the browser refuses a fresh pointer lock requested from the same `Esc` press, so the click is the reliable way back in.
- Keep the next room title or destination visible enough to orient the visitor after the transition.
- Do not make a long intro, animation, sound, or image load mandatory before users can continue.
- Respect reduced-motion preferences by shortening or disabling non-essential movement.

## 12. Intro and progressive reveal

The final loading/intro experience is a later milestone. When it is added:

1. Show the server-rendered HTML/CSS intro immediately.
2. Initialise the client-only canvas and room shell without waiting for every texture.
3. Reveal the first meaningful content as soon as its critical assets are ready.
4. Continue loading decorative assets quietly and show frame placeholders when needed.
5. Preload the next room's likely-needed content after the current room is interactive.
6. Never show a fake percentage that implies exact progress if the app cannot measure it.

Keep the HTML shell server-rendered by Next.js and the 3D layer client-only. A visitor should see an intentional background and loading state before the WebGL scene hydrates. Keep the intro as a separate, replaceable module. It must not become entangled with room geometry or room content.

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
       │         ├─ Cake          candle cake, slice eating, flame flicker
       │         ├─ CakeBurst     emoji waves fired when a whole cake is eaten
       │         ├─ Candle        shared lathed flame and wobble, used by both rooms
       │         └─ Door          clickable 3D door, destination label, hinge swing
       ├─ IntroOverlay            replaceable HTML intro, fades on first frame
       ├─ OptionsDialog           Esc menu: profile, settings (incl. FOV), controls
       ├─ PauseOverlay            paused prompt: blurred room, click to interact, menu shortcut
       ├─ ProfileCard             camera-following model, name, aura, cakes eaten, menu
       └─ HTML overlay            header, progress, control hint, cake prompt, status

src/content/rooms.ts              room data and navigation graph
src/tests/rooms.test.ts           loop, label, and placeholder checks
```

**Data flow:** `content/rooms.ts` defines `greatness -> birthday -> wishes -> greatness` and each room's content. `SceneRoot` owns the active room. The door label is computed from the current room's `next` field, so the visible destination and the actual destination cannot drift. The 3D door and the HTML button call the same transition function.

**Loading and failure:** the server renders the page shell. `SceneRoot` checks WebGL in the browser, then mounts the Canvas. If WebGL is missing, the page shows a plain HTML fallback. The door is reached in the room itself: click it, or walk close and press `E` once the prompt appears. The menu repeats which room the door leads to and is always one `Esc` away.

**Content changes:** copy, captions, palettes, text colours, photo paths, and destinations belong in `rooms.ts`, not in the room geometry. Frame layout lives in the room components; shared layout and materials belong in `components/`. Each frame may carry an `image` path served from `public/`; it loads through Drei's cached texture loader inside its own `Suspense` boundary, and keeps showing its flat placeholder colour while loading or if the file is missing. The demo files currently sit under `public/images/room*/`; real photos can live under `public/assets/rooms/` instead, as long as the path in `rooms.ts` matches.

**Checks:** `npm run test` covers the navigation loop, door labels, and photo paths; `npm run lint` and `npm run build` cover types, the client/server boundary, and static prerendering.
