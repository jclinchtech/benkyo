"use client";

import { useEffect, useRef, useState } from "react";
import { Eraser, PenLine } from "lucide-react";
import { GurenEmblem } from "@/components/GurenEmblem";
import { getStrokeCoachCue } from "@/lib/ai/guren-coach";

interface StrokeCanvasProps {
  character: string;
  romaji?: string;
  strokeCount?: number;
}

/**
 * Interactive pointer/touch HTML5 stroke practice pad with ghost guide character
 * and automatic Guren stroke-order hints after 2+ consecutive clears.
 */
export function StrokeCanvas({ character, romaji, strokeCount }: StrokeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [strokesDrawn, setStrokesDrawn] = useState(0);
  const [clearCount, setClearCount] = useState(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setStrokesDrawn(0);
    setClearCount(0);
  }, [character]);

  function getCoords(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function handlePointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    const { x, y } = getCoords(event);
    ctx.strokeStyle = "#1c1917";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCoords(event);
    ctx.lineTo(x, y);
    ctx.stroke();
  }

  function handlePointerUp() {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    setStrokesDrawn((prev) => prev + 1);
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setStrokesDrawn(0);
    setClearCount((prev) => prev + 1);
  }

  const strokeCue = clearCount >= 2 ? getStrokeCoachCue(character, strokeCount) : null;

  return (
    <div className="space-y-2 rounded-md border border-[var(--border)] bg-[var(--bg)] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1 font-semibold text-[var(--text)]">
          <PenLine className="h-3.5 w-3.5 text-[var(--primary)]" aria-hidden="true" />
          <span>
            Trace{" "}
            <strong className="font-jp text-sm text-[var(--primary)]">{character}</strong>
            {romaji ? ` (${romaji})` : ""}
          </span>
        </span>
        <span className="text-[var(--text-muted)]">
          Drawn: {strokesDrawn}
          {strokeCount ? ` / Target: ${strokeCount}` : ""}
        </span>
      </div>

      <div className="relative mx-auto aspect-square w-full max-w-[220px] overflow-hidden rounded-md border border-dashed border-[var(--border)] bg-[var(--surface)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex select-none items-center justify-center font-jp text-8xl font-bold text-[var(--text)]/10"
        >
          {character}
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-1/2 w-px border-l border-dashed border-[var(--border)]/60"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 h-px border-t border-dashed border-[var(--border)]/60"
        />
        <canvas
          ref={canvasRef}
          width={240}
          height={240}
          aria-label={`Stroke practice pad for ${character}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          className="relative z-10 h-full w-full touch-none cursor-crosshair"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={clearCanvas}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold text-[var(--text)] hover:border-[var(--primary)]"
        >
          <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Clear Pad</span>
        </button>
      </div>

      {strokeCue && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-[var(--primary)]/25 bg-[var(--surface)] p-2.5 text-xs animate-step-in"
        >
          <GurenEmblem size="xs" state="idle" className="mt-0.5" />
          <div>
            <p className="font-semibold text-[var(--primary)]">
              Guren Stroke Tip ({strokeCue.startQuadrant} start)
            </p>
            <p className="mt-0.5 text-[var(--text-muted)]">{strokeCue.tip}</p>
          </div>
        </div>
      )}
    </div>
  );
}
