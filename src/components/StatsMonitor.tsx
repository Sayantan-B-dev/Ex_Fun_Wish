"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { renderMetrics } from "./renderMetrics";

type Sample = {
  fps: number;
  frameMs: number;
  jitter: number;
  heapMb: number;
  heapLimitMb: number;
  nodes: number;
  longTasks: number;
  rtt: number | null;
};

const EMPTY: Sample = {
  fps: 0,
  frameMs: 0,
  jitter: 0,
  heapMb: 0,
  heapLimitMb: 0,
  nodes: 0,
  longTasks: 0,
  rtt: null,
};

const SAMPLE_MS = 500;

/** Chrome exposes the JS heap; other engines simply leave the row blank. */
function readHeap() {
  const memory = (
    performance as Performance & {
      memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
    }
  ).memory;

  if (!memory) return { heapMb: 0, heapLimitMb: 0 };

  return {
    heapMb: memory.usedJSHeapSize / 1048576,
    heapLimitMb: memory.jsHeapSizeLimit / 1048576,
  };
}

/**
 * Frames are counted on the animation loop, but the numbers are only pushed
 * into state twice a second: a debug card is not worth a render per frame.
 */
export function StatsMonitor() {
  const [sample, setSample] = useState<Sample>(EMPTY);

  useEffect(() => {
    let frames = 0;
    let frameTotal = 0;
    let frameWorst = 0;
    let frameCount = 0;
    let longTasks = 0;
    let previous = performance.now();
    let windowStart = previous;
    let raf = 0;

    const tick = (now: number) => {
      const delta = now - previous;
      previous = now;

      // A tab that was hidden hands back one enormous delta; ignore it.
      if (delta > 0 && delta < 1000) {
        frameTotal += delta;
        frameWorst = Math.max(frameWorst, delta);
        frameCount += 1;
      }
      frames += 1;
      raf = requestAnimationFrame(tick);
    };

    let observer: PerformanceObserver | null = null;
    try {
      observer = new PerformanceObserver((list) => {
        longTasks += list.getEntries().length;
      });
      observer.observe({ entryTypes: ["longtask"] });
    } catch {
      observer = null;
    }

    raf = requestAnimationFrame(tick);

    const timer = window.setInterval(() => {
      const now = performance.now();
      const elapsed = Math.max(now - windowStart, 1);
      const frameMs = frameCount > 0 ? frameTotal / frameCount : 0;
      const connection = (
        navigator as Navigator & { connection?: { rtt?: number } }
      ).connection;

      setSample({
        fps: (frames * 1000) / elapsed,
        frameMs,
        // How far the slowest frame in the window ran past the average.
        jitter: frameCount > 0 ? Math.max(frameWorst - frameMs, 0) : 0,
        ...readHeap(),
        nodes: document.getElementsByTagName("*").length,
        longTasks,
        rtt: typeof connection?.rtt === "number" ? connection.rtt : null,
      });

      frames = 0;
      frameTotal = 0;
      frameWorst = 0;
      frameCount = 0;
      longTasks = 0;
      windowStart = now;
    }, SAMPLE_MS);

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(timer);
      observer?.disconnect();
    };
  }, []);

  const slow = sample.fps > 0 && sample.fps < 45;

  return (
    <div className="w-56 rounded-md border border-[#f6ebdd]/15 bg-[#0b0b12]/70 px-3 py-2 text-[0.62rem] leading-4 text-[#f6ebdd]/70 backdrop-blur-sm">
      <p className="text-[0.58rem] font-semibold uppercase tracking-[0.24em] text-[#c99b52]">
        Performance
      </p>

      <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-2">
        <Row label="FPS" value={sample.fps.toFixed(0)} alert={slow} />
        <Row label="Frame ms" value={sample.frameMs.toFixed(1)} alert={slow} />
        <Row label="Jitter ms" value={sample.jitter.toFixed(1)} />
        <Row label="Draws" value={String(renderMetrics.calls)} />
        <Row label="Tris" value={formatCount(renderMetrics.triangles)} />
        <Row label="Tex" value={String(renderMetrics.textures)} />
        <Row label="Geo" value={String(renderMetrics.geometries)} />
        <Row
          label="Heap MB"
          value={sample.heapMb > 0 ? sample.heapMb.toFixed(0) : "n/a"}
        />
        <Row label="Nodes" value={String(sample.nodes)} />
        <Row label="Tasks" value={String(sample.longTasks)} />
        <Row
          label="Ping"
          value={sample.rtt === null ? "local" : `${sample.rtt} ms`}
        />
      </dl>
    </div>
  );
}

function Row({
  label,
  value,
  alert = false,
}: {
  label: string;
  value: string;
  alert?: boolean;
}) {
  return (
    <>
      <dt className="uppercase tracking-[0.08em] text-[#f6ebdd]/45">{label}</dt>
      <dd
        className={`text-right tabular-nums ${alert ? "text-[#e6a08c]" : "text-[#f6ebdd]/85"}`}
      >
        {value}
      </dd>
    </>
  );
}

function formatCount(value: number) {
  if (value >= 1000000) return `${(value / 1000000).toFixed(1)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return String(value);
}

/**
 * Lives inside the canvas: copies three's counters into the shared object once
 * per frame. It must be the last writer, so it does not touch React state.
 */
export function RenderMetricsBridge() {
  const gl = useThree((state) => state.gl);

  useFrame(() => {
    const info = gl.info;
    renderMetrics.calls = info.render.calls;
    renderMetrics.triangles = info.render.triangles;
    renderMetrics.geometries = info.memory.geometries;
    renderMetrics.textures = info.memory.textures;
  });

  return null;
}
