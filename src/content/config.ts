import { PROFILE } from "./profile";

const ROOMS_COPY = {
  greatness: {
    eyebrow: "Room one",
    title: "Aura overloaded!",
    intro: "Looks like I was able to trap a soul eating goddess for few moments!",
    doorLead: "Aaaannddd!!!!",
    frames: [
      {
        id: "greatness-01",
        caption: "Hehe! You got trapped here in this multiverse!!!",
        tone: "#d8c4a4",
        image: "/images/room1/room1_1.mp4",
      },
      {
        id: "greatness-02",
        caption: "I know you'll break through this universe with your mighty power, but it's still worth it.",
        tone: "#9fae9d",
        image: "/images/room1/room1_2.mp4",
      },
      {
        id: "greatness-03",
        caption: "Feel free to move around! I've tried my best to make this temporary cage fun, even if only for a few seconds. I've put some notes on the tables.",
        tone: "#c5a8a0",
        image: "/images/room1/room1_3.mp4",
      },
    ],
    notes: [
      {
        id: "greatness-note-1",
        label: "For The BossLady",
        message:
          "Thanks for the s! No fr, it's been exactly 2 months of nonstop yapping about absolutely nothing and everything. And the roasts! Oh boy! Yeah, I definitely earned those lol. Alright, let's meet in the next room, I guess.",
      },
    ],
  },
  birthday: {
    eyebrow: "Room two",
    title: "Birthday Girl!!!!!",
    intro: "HAPPY FREAKING BIRTHDAY TO YOU!!!! MAY THE BEST THINGS KEEP HAPPENING TO YOU!!!!",
    doorLead: "Wait, there's more?",
    frames: [
      {
        id: "birthday-01",
        caption: "28=2+8=10=1+0=1, even the day itself has too much aura.",
        tone: "#f3d1b8",
        image: "/images/room2/room2_1.mp4",
      },
      {
        id: "birthday-02",
        caption: "Eat that damn cake already, before it ends up in my stomach. And if you've already eaten it? eat another one!",
        tone: "#e7b2a5",
        image: "/images/room2/room2_2.mp4",
      },
      {
        id: "birthday-03",
        caption: "This you?",
        tone: "#f2cfae",
        image: "/images/room2/room2_3.mp4",
      },
    ],
    notes: [],
  },
  wishes: {
    eyebrow: "Room three",
    title: "'She was a fairyyy'",
    intro: "I've left you a few notes on the table...",
    doorLead: "Back to Room One (dont forget the red button in this room)",
    frames: [
      {
        id: "wishes-01",
        caption: "Wishing you many happy returns of the day! MORE THAN 1,000 YEARS! Become a high elf, lol.",
        tone: "#e7dcf2",
        image: "/images/room3/room3_1.mp4",
      },
      {
        id: "wishes-02",
        caption: "Keep being awesome! Btw, aura loan pe mil sakta hai kya? Interest rate kitna hai? Aise toh mera business loss mein hi jayega.",
        tone: "#d5c7e3",
        image: "/images/room3/room3_2.mp4",
      },
      {
        id: "wishes-03",
        caption: "I'm so honored that you've let me waste some of your time making you read my 'god-knows-what' ahh texts.",
        tone: "#f0e6d4",
        image: "/images/room3/room3_3.mp4",
      },
    ],
    notes: [
      {
        id: "wishes-note-1",
        label: "You're dope af fr!",
        message:
          "I hope you overcome any kind of pain with ease. Matter of fact, I hope you don't have to face any of it at all. But, as we know, life gets shitty sometimes. Still, you'll be fine, I believe it. I hope you heal from the things you don't want to remember. Your name symbolizes one of nature’s most beautiful creations, Well... you carry that aura with you anyway! (But please don't shout 'kuoo… kuoo…' right now. lol, I can already hear 'mere kimchi kore debo'.)",
      },
      {
        id: "wishes-note-2",
        label: "Facts tho",
        message:
          "Jokes aside! You really inspire me a lot, ngl. Yeah, sometimes you seem scary, but that's the best part about you because you don't sugarcoat things. And that's one of the many reasons why talking to you feels so light.",
      },
      {
        id: "wishes-note-3",
        label: "See ya!",
        message:
          "Well, wishing you extreamly great health for the year ahead and next and next! I never run out of yapping and i will be very happy to discuss those meaningless random sentences with you! Again, happy birthday!",
      },
    ],
  },
} as const;

const SITE_ICONS: import("next").Metadata["icons"] = {
  icon: [
    { url: "/favicon.ico", sizes: "any" },
    { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
  ],
  apple: "/apple-touch-icon.png",
};

const SITE = {
  name: ROOMS_COPY.greatness.title,
  shortName: "Aura",
  title: `${PROFILE.name} - ${ROOMS_COPY.greatness.title}`,
  heading: `${PROFILE.name}'s ${ROOMS_COPY.greatness.title}`,
  description: `A small 3D birthday experience for ${PROFILE.name}, with three connected rooms.`,
  themeColor: "#c99b52",
  backgroundColor: "#10101a",
  manifestIcons: [
    {
      src: "/android-chrome-192x192.png",
      sizes: "192x192",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/android-chrome-512x512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "any",
    },
    {
      src: "/android-chrome-maskable-512x512.png",
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
  ],
  icons: SITE_ICONS,
} as const;

const UI = {
  shell: {
    firstPaint: "Lighting the room",
  },
  intro: {
    title: "Loading all rooms",
    ariaLabel: "Loading all rooms",
    assets: (completed: number, total: number) =>
      `${completed} / ${total} assets`,
    starting: "Starting the room",
    preparing: "Preparing",
  },
  rotate: {
    ariaLabel: "Rotate your device",
    eyebrow: "Landscape only",
    title: "Please rotate your phone",
    body: "This room is built for landscape. Turn your device sideways, or open it on a bigger screen (recommanded) for better experience.",
    reloading: "The room reloads automatically once you rotate.",
  },
  pause: {
    ariaLabel: "Paused",
    eyebrow: "Paused",
    title: "Click to interact",
    body: "Walking and looking wait while the pointer is free.",
    resume: "Resume",
    menu: "Menu",
  },
  clickHint: {
    default: "Click outside to continue",
  },
  menu: {
    profile: "Profile",
    settings: "Settings",
    controls: "Controls",
    dragAvatar: "Drag to turn the model",
    lookSensitivity: "Look sensitivity",
    wasdSpeed: "WASD speed",
    walkSpeedCoarse: "Walk speed",
    fieldOfView: "Field of view",
    quality: "Quality",
    qualityLevels: {
      low: "Low",
      balanced: "Balanced",
      high: "High",
    },
    recentre: "Recentre view",
    reset: "Reset",
    install: "Install app",
    installHint: "Add the room to your home screen. It opens fullscreen and keeps working offline.",
    installIosHint: "On iPhone or iPad, use Share, then Add to Home Screen.",
    controlList: {
      walkKeys: "WASD",
      walk: "walk",
      runKeys: "Shift",
      run: "run",
      jumpKeys: "Space",
      jump: "jump",
      lookKeys: "Mouse",
      look: "look around",
      lookFine: "click the room to grab it",
      enterKeys: "E",
      enter: "enter the door",
      interactKeys: "Click",
      interact: "pet cats, pop balloons and eat the cake",
      noteKeys: "Click",
      note: "a note to read it",
      menuKeys: "Esc",
      menu: "menu",
    },
    tapOutside: "Tap outside this panel to resume",
    clickOutside: "Click outside to resume",
    closeWithEsc: "to close",
    close: "Close menu",
    touchControls: {
      move: "Left stick — walk",
      look: "Right stick — look around and aim",
      enter: "Tap the door to continue",
      interact: "Tap cats, balloons and the cake",
      note: "Tap a note to read it",
      menu: "Tap your avatar for this menu",
    },
  },
  touch: {
    move: "Move",
    look: "Look around",
  },
  cinema: {
    label: "CINEMA",
  },
  hud: {
    greeting: "For The BossLady",
    roomProgressAria: "Room progress",
    roomOf: (index: number, total: number) => `Room ${index} of ${total}`,
    balloonsPopped: "Balloons popped",
    movementFine: "WASD walk · Space jumps · Shift runs · Esc menu",
    doorPress: "Press",
    doorToEnter: "to enter",
  },
  prompts: {
    cinemaFine: "Click to start the show",
    cinemaCoarse: "Tap to start the show",
    cinemaStopFine: "Click to stop the show",
    cinemaStopCoarse: "Tap to stop the show",
    petCoarse: "Tap to pet",
    petFine: "Click the cat to pet",
    note: "Click to read the note",
    balloonCoarse: "Tap to pop",
    balloonFine: "Click to pop",
    cakeReady: "Click to eat the cake",
    cakeEating: "Picking it up...",
    cakeEmpty: "Click to summon a new cake",
    sit: "Click here to sit",
    sitCoarse: "Tap here to sit",
    stand: "Shift to stand",
    standCoarse: "Tap the room to stand",
  },
  music: {
    title: "Root music",
    previous: "Previous music track",
    pause: "Pause music",
    play: "Play music",
    next: "Next music track",
    mute: "Mute music",
    unmute: "Unmute music",
    playback: "Playback position",
    volume: "Volume",
    volumeAria: "Music volume",
  },
  stats: {
    title: "Performance",
    labels: {
      fps: "FPS",
      frameMs: "Frame ms",
      jitter: "Jitter ms",
      draws: "Draws",
      triangles: "Tris",
      textures: "Tex",
      geometries: "Geo",
      heapMb: "Heap MB",
      heapPercent: "Heap %",
      nodes: "Nodes",
      tasks: "Tasks",
      ping: "Ping",
    },
    unavailable: "n/a",
    local: "local",
  },
  profileFacts: {
    name: "Name",
    dateOfBirth: "Date of birth",
    liveAge: "Live age",
    cakesEaten: "Cakes eaten",
    menuMobile: "Menu",
    menuDesktop: "for menu",
    openMenu: "Open the menu",
  },
  noteCard: {
    close: "Close note",
  },
  fallback: {
    title: "WebGL is unavailable",
    body: "This experience needs WebGL. Enable hardware acceleration or try a current browser, then reload the page.",
  },
} as const;

export const CONTENT = {
  profile: PROFILE,
  site: SITE,
  rooms: ROOMS_COPY,
  ui: UI,
} as const;
