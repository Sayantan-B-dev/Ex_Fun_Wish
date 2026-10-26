import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ROOMS,
  ROOM_ORDER,
  START_ROOM,
  getDoorLabel,
  getNextRoom,
  type RoomId,
} from "../content/rooms";

describe("room navigation", () => {
  it("lists every configured room exactly once", () => {
    expect([...ROOM_ORDER].sort()).toEqual(Object.keys(ROOMS).sort());
  });

  it("starts in the greatness room", () => {
    expect(START_ROOM).toBe("greatness");
    expect(ROOMS[START_ROOM]).toBeDefined();
  });

  it("points every door at a real room", () => {
    for (const id of ROOM_ORDER) {
      expect(ROOMS[ROOMS[id].next]).toBeDefined();
    }
  });

  it("cycles greatness -> birthday -> wishes -> greatness", () => {
    let room: RoomId = START_ROOM;
    const visited: RoomId[] = [room];

    for (let step = 0; step < 3; step += 1) {
      room = ROOMS[room].next;
      visited.push(room);
    }

    expect(visited).toEqual(["greatness", "birthday", "wishes", "greatness"]);
  });

  it("derives the displayed door label from the destination", () => {
    for (const id of ROOM_ORDER) {
      const destination = getNextRoom(id);
      expect(getDoorLabel(id)).toContain(destination.arrivalTitle);
    }
  });

  it("shows the intended door copy for every room", () => {
    expect(ROOM_ORDER.map(getDoorLabel)).toEqual([
      "Continue to Her Birthday",
      "Enter All Your Wishes",
      "Begin Her Story Again",
    ]);
  });

  it("keeps placeholder frames identified and captioned", () => {
    for (const id of ROOM_ORDER) {
      for (const frame of ROOMS[id].frames) {
        expect(frame.id).toBeTruthy();
        expect(frame.caption).toBeTruthy();
      }
    }
  });

  it("gives every room one hero photograph", () => {
    for (const id of ROOM_ORDER) {
      expect(ROOMS[id].frames.some((frame) => Boolean(frame.image))).toBe(true);
    }
  });

  it("points every photo at a file inside public/", () => {
    const publicDir = resolve(process.cwd(), "public");

    for (const id of ROOM_ORDER) {
      for (const frame of ROOMS[id].frames) {
        if (!frame.image) continue;

        expect(frame.image.startsWith("/")).toBe(true);
        expect(existsSync(resolve(publicDir, frame.image.slice(1)))).toBe(true);
      }
    }
  });

  it("points every room model at a file inside public/modles", () => {
    const srcDir = resolve(process.cwd(), "src");
    const publicDir = resolve(process.cwd(), "public");
    const urls = new Set<string>();

    for (const file of readdirSync(srcDir, { recursive: true, encoding: "utf8" })) {
      if (!file.endsWith(".ts") && !file.endsWith(".tsx")) continue;

      const source = readFileSync(resolve(srcDir, file), "utf8");
      for (const match of source.matchAll(/["'`](\/modles\/[^"'`]+\.glb)["'`]/g)) {
        urls.add(match[1]);
      }
    }

    expect(urls.size).toBeGreaterThan(0);
    for (const url of urls) {
      expect(existsSync(resolve(publicDir, url.slice(1)))).toBe(true);
    }
  });

  it("serves a downscaled wall texture for every room", () => {
    const publicDir = resolve(process.cwd(), "public");

    for (const id of ROOM_ORDER) {
      const texture = ROOMS[id].wallTexture;
      expect(texture.startsWith("/wall-textures/")).toBe(true);
      expect(existsSync(resolve(publicDir, texture.slice(1)))).toBe(true);
    }
  });

  it("keeps every sticky note identified and readable", () => {
    for (const id of ROOM_ORDER) {
      const ids = ROOMS[id].notes.map((note) => note.id);
      expect(new Set(ids).size).toBe(ids.length);

      for (const note of ROOMS[id].notes) {
        expect(note.id).toBeTruthy();
        expect(note.label.trim()).not.toBe("");
        expect(note.message.trim().length).toBeGreaterThan(12);
      }
    }
  });

  it("puts notes only where a table carries them", () => {
    expect(ROOMS.greatness.notes).toHaveLength(1);
    expect(ROOMS.birthday.notes).toHaveLength(0);
    expect(ROOMS.wishes.notes).toHaveLength(3);
  });

  it("chooses a readable wall-copy colour per room", () => {
    for (const id of ROOM_ORDER) {
      expect(ROOMS[id].palette.text).toMatch(/^#[0-9a-f]{6}$/i);
      expect(ROOMS[id].palette.text).not.toBe(ROOMS[id].palette.wall);
    }
  });
});
