"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import {
  CanvasTexture,
  SRGBColorSpace,
  Sprite,
  SpriteMaterial,
  type Group,
} from "three";

const EMOJIS = ["🎉", "🎂", "🎈", "✨", "🥳"];

const WAVES = 3;
const PER_WAVE = 9;
const WAVE_DELAY = 0.36;
const LIFETIME = 1.7;
const TOTAL_TIME = (WAVES - 1) * WAVE_DELAY + LIFETIME;
const SPRITE_SCALE = 1.6;

// The five emoji bitmaps are built once and reused by every celebration.
let cachedTextures: CanvasTexture[] | null = null;

function getEmojiTextures() {
  if (cachedTextures) return cachedTextures;

  const size = 128;
  cachedTextures = EMOJIS.map((emoji) => {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;

    const context = canvas.getContext("2d");
    if (context) {
      context.font =
        "104px 'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(emoji, size / 2, size / 2 + 8);
    }

    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  });

  return cachedTextures;
}

/** Small deterministic PRNG, so a remount never reshuffles the burst. */
function seeded(seed: number) {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Per-sprite motion, kept on the three.js object so React never tracks it. */
type BurstMotion = {
  originX: number;
  originZ: number;
  velocityX: number;
  velocityY: number;
  velocityZ: number;
  delay: number;
  spin: number;
  size: number;
};

function spawnEmojis(node: Group, y: number) {
  const textures = getEmojiTextures();
  const random = seeded(0x9e3779b9);
  const sprites: Sprite[] = [];

  for (let wave = 0; wave < WAVES; wave += 1) {
    for (let index = 0; index < PER_WAVE; index += 1) {
      const material = new SpriteMaterial({
        map: textures[(wave * PER_WAVE + index) % textures.length],
        transparent: true,
        depthWrite: false,
      });
      const sprite = new Sprite(material);
      const angle = random() * Math.PI * 2;
      const speed = 0.4 + random() * 0.65;

      sprite.position.set(0, y, 0);
      sprite.visible = false;
      sprite.userData = {
        originX: (random() - 0.5) * 0.24,
        originZ: (random() - 0.5) * 0.24,
        velocityX: Math.cos(angle) * speed,
        velocityY: 1.05 + random() * 0.75,
        velocityZ: Math.sin(angle) * speed,
        delay: wave * WAVE_DELAY + random() * 0.12,
        spin: (random() - 0.5) * 2.6,
        size: 0.16 + random() * 0.08,
      } satisfies BurstMotion;

      node.add(sprite);
      sprites.push(sprite);
    }
  }

  return sprites;
}

export function CakeBurst({ y }: { y: number }) {
  const group = useRef<Group>(null);
  const started = useRef(false);
  const elapsed = useRef(0);
  const finished = useRef(false);
  const spawned = useRef<Sprite[]>([]);

  // The sprites are created imperatively, so leaving the room mid-burst has to
  // release them here: React only disposes the objects it rendered itself.
  useEffect(
    () => () => {
      for (const sprite of spawned.current) {
        sprite.material.dispose();
        sprite.parent?.remove(sprite);
      }
      spawned.current = [];
    },
    [],
  );

  useFrame((_, delta) => {
    const node = group.current;
    if (!node || finished.current) return;

    if (!started.current) {
      started.current = true;

      // Reduced motion gets the counted cake, not the spray.
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        finished.current = true;
        node.visible = false;
        return;
      }

      spawned.current = spawnEmojis(node, y);
    }

    elapsed.current += Math.min(delta, 0.05);
    const time = elapsed.current;

    if (time > TOTAL_TIME) {
      finished.current = true;

      for (const child of [...node.children]) {
        (child as Sprite).material.dispose();
        node.remove(child);
      }
      spawned.current = [];

      node.visible = false;
      return;
    }

    for (const child of node.children) {
      const sprite = child as Sprite;
      const motion = sprite.userData as BurstMotion;
      const age = time - motion.delay;
      const progress = age / LIFETIME;

      if (age < 0 || progress >= 1) {
        sprite.visible = false;
        continue;
      }

      sprite.visible = true;
      // A sideways sway keeps the streams from looking like straight lines.
      const sway = Math.sin(age * 3.6 + motion.spin * 4) * 0.16;

      sprite.position.set(
        motion.originX + motion.velocityX * age + sway,
        y + motion.velocityY * age - 1.05 * age * age,
        motion.originZ + motion.velocityZ * age,
      );

      const scale =
        motion.size *
        SPRITE_SCALE *
        (0.85 + progress * 0.55) *
        (1 - progress * 0.3);
      sprite.scale.setScalar(scale);

      const material = sprite.material as SpriteMaterial;
      material.opacity = Math.min(1, (1 - progress) * 1.8);
      material.rotation = motion.spin * age;
    }
  });

  return <group ref={group} />;
}
