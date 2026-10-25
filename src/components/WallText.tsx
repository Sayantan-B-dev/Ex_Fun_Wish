"use client";

import { useLayoutEffect, useState } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";

type WallTextProps = {
  text: string;
  position: [number, number, number];
  size: [number, number];
  fontSize?: number;
  fontWeight?: number;
  color?: string;
  opacity?: number;
  fontFamily?: string;
};

const TEXTURE_WIDTH = 1024;
const HORIZONTAL_PADDING = 24;

function wrapLines(
  context: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (line && context.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }

  if (line) lines.push(line);
  return lines;
}

export function WallText({
  text,
  position,
  size,
  fontSize = 96,
  fontWeight = 600,
  color = "#f6ebdd",
  opacity = 1,
  fontFamily = 'Georgia, "Times New Roman", serif',
}: WallTextProps) {
  const [width, height] = size;
  const [texture, setTexture] = useState<CanvasTexture | null>(null);

  // Layout effect so the untextured material is never shown for a frame.
  useLayoutEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = TEXTURE_WIDTH;
    canvas.height = Math.max(64, Math.round((TEXTURE_WIDTH * height) / width));

    const context = canvas.getContext("2d");
    if (!context) return;

    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = color;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = `${fontWeight} ${fontSize}px ${fontFamily}`;

    const lines = wrapLines(
      context,
      text,
      canvas.width - HORIZONTAL_PADDING * 2,
    );
    const lineHeight = fontSize * 1.18;
    const startY = canvas.height / 2 - ((lines.length - 1) * lineHeight) / 2;

    lines.forEach((line, index) => {
      context.fillText(line, canvas.width / 2, startY + index * lineHeight);
    });

    const nextTexture = new CanvasTexture(canvas);
    nextTexture.colorSpace = SRGBColorSpace;
    nextTexture.anisotropy = 4;
    setTexture(nextTexture);

    return () => nextTexture.dispose();
  }, [text, width, height, fontSize, fontWeight, color, fontFamily]);

  return (
    <mesh position={position}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial
        map={texture}
        transparent
        opacity={opacity}
        toneMapped={false}
        depthWrite={false}
      />
    </mesh>
  );
}
