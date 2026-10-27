"use client";

import { useCallback, useEffect, useRef } from "react";

const OIIA_URL = "/sfx/oiia-oiia-sound.mp3";
const POP_URL = "/sfx/pop_7e9Is8L.mp3";
const PET_URL = "/sfx/chikns-cute-yipee.mp3";
const WALK_URL = "/sfx/cs2-walking-sfx.mp3";
const EAT_URL = "/sfx/nom-nom-nom_gPJiWn4.mp3";
const DOOR_URL = "/sfx/fnaf-4-door-opening.mp3";
const BOOK_URL = "/sfx/book-opening.mp3";
const SUMMON_URL = "/sfx/ta-da_yrvBrlS.mp3";

function replay(audio: HTMLAudioElement | null) {
  if (!audio) return;
  audio.currentTime = 0;
  void audio.play().catch(() => {});
}

export function useSfx() {
  const oiiaRef = useRef<HTMLAudioElement | null>(null);
  const popRef = useRef<HTMLAudioElement | null>(null);
  const petRef = useRef<HTMLAudioElement | null>(null);
  const walkRef = useRef<HTMLAudioElement | null>(null);
  const eatRef = useRef<HTMLAudioElement | null>(null);
  const doorRef = useRef<HTMLAudioElement | null>(null);
  const bookRef = useRef<HTMLAudioElement | null>(null);
  const summonRef = useRef<HTMLAudioElement | null>(null);
  const oiiaActive = useRef(false);
  const walkingActive = useRef(false);

  useEffect(() => {
    const oiia = new Audio(OIIA_URL);
    oiia.preload = "auto";
    oiia.loop = true;
    oiia.volume = 0.72;

    const pop = new Audio(POP_URL);
    pop.preload = "auto";
    pop.volume = 0.82;

    const pet = new Audio(PET_URL);
    pet.preload = "auto";
    pet.volume = 0.78;

    const walk = new Audio(WALK_URL);
    walk.preload = "auto";
    walk.loop = true;
    walk.volume = 0.55;

    const eat = new Audio(EAT_URL);
    eat.preload = "auto";
    eat.volume = 0.76;

    const door = new Audio(DOOR_URL);
    door.preload = "auto";
    door.volume = 0.54;

    const book = new Audio(BOOK_URL);
    book.preload = "auto";
    book.volume = 0.7;

    const summon = new Audio(SUMMON_URL);
    summon.preload = "auto";
    summon.volume = 0.8;

    oiiaRef.current = oiia;
    popRef.current = pop;
    petRef.current = pet;
    walkRef.current = walk;
    eatRef.current = eat;
    doorRef.current = door;
    bookRef.current = book;
    summonRef.current = summon;
    if (walkingActive.current) void walk.play().catch(() => {});

    return () => {
      oiia.pause();
      pop.pause();
      pet.pause();
      walk.pause();
      eat.pause();
      door.pause();
      book.pause();
      summon.pause();
      oiiaRef.current = null;
      popRef.current = null;
      petRef.current = null;
      walkRef.current = null;
      eatRef.current = null;
      doorRef.current = null;
      bookRef.current = null;
      summonRef.current = null;
    };
  }, []);

  const setOiiaActive = useCallback((active: boolean) => {
    if (oiiaActive.current === active) return;

    oiiaActive.current = active;
    const audio = oiiaRef.current;
    if (!audio) return;

    if (active) {
      replay(audio);
    } else {
      audio.pause();
      audio.currentTime = 0;
    }
  }, []);

  const setWalkingActive = useCallback((active: boolean) => {
    if (walkingActive.current === active) return;

    walkingActive.current = active;
    const audio = walkRef.current;
    if (!audio) return;

    if (active) {
      void audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  }, []);

  const playPop = useCallback(() => replay(popRef.current), []);
  const playPet = useCallback(() => replay(petRef.current), []);
  const playEat = useCallback(() => replay(eatRef.current), []);
  const playDoor = useCallback(() => replay(doorRef.current), []);
  const playBook = useCallback(() => replay(bookRef.current), []);
  const playSummon = useCallback(() => replay(summonRef.current), []);

  return {
    setOiiaActive,
    setWalkingActive,
    playPop,
    playPet,
    playEat,
    playDoor,
    playBook,
    playSummon,
  };
}
