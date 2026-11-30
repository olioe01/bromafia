import clsx from 'clsx';
import { useCallback, useEffect, useRef } from 'react';
import { CANVAS_ASPECT } from '@shared/constants/index';
import type { GameEvent, Stroke } from '@shared/types/index';
import { emit, socket } from '../../services/socket';

interface Props {
  strokes: Stroke[];
  /** A soron lévő rajzoló vagyok-e (és még nem húztam vonalat ebben a körben). */
  canDraw: boolean;
  myColor: string;
  myId: string;
  /** Kör azonosító – változáskor a helyi "már rajzoltam" állapot nullázódik. */
  turnKey: string;
  className?: string;
}

const FLUSH_MS = 45;
const MIN_DIST = 0.0025;
const LINE_WIDTH = 0.009;

function newStrokeId(): string {
  return Math.random().toString(36).slice(2, 12);
}

/**
 * Közös rajzvászon. A koordináták 0..1 között normalizáltak, a képarány rögzített (4:3),
 * így minden képernyőn azonos a rajz. Az élő vonalak `game:event`-ként érkeznek,
 * a teljes rajz pedig az állapotból (újracsatlakozáskor is) helyreáll.
 */
export function DrawingCanvas({ strokes, canDraw, myColor, myId, turnKey, className }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const live = useRef(new Map<string, Stroke>());
  const drawing = useRef<{ id: string; pending: [number, number][]; last: [number, number] | null } | null>(null);
  const usedTurn = useRef<string | null>(null);
  const flushTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  const allStrokes = useCallback((): Stroke[] => {
    const byId = new Map(strokes.map((s) => [s.id, s]));
    for (const s of live.current.values()) {
      const base = byId.get(s.id);
      if (!base || s.points.length > base.points.length) byId.set(s.id, s);
    }
    return [...byId.values()];
  }, [strokes]);

  const drawStroke = (ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number, from = 0) => {
    const pts = s.points;
    if (pts.length === 0) return;
    ctx.strokeStyle = s.color;
    ctx.fillStyle = s.color;
    ctx.lineWidth = LINE_WIDTH * w;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (pts.length === 1) {
      const [x, y] = pts[0]!;
      ctx.beginPath();
      ctx.arc(x * w, y * h, (LINE_WIDTH * w) / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.beginPath();
    const start = Math.max(0, from - 1);
    ctx.moveTo(pts[start]![0] * w, pts[start]![1] * h);
    for (let i = start + 1; i < pts.length; i++) ctx.lineTo(pts[i]![0] * w, pts[i]![1] * h);
    ctx.stroke();
  };

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (const s of allStrokes()) drawStroke(ctx, s, w, h);
  }, [allStrokes]);

  // Méretezés (DPR-helyes) és újrarajzolás.
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = wrap.clientWidth;
      const h = w / CANVAS_ASPECT;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      redraw();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [redraw]);

  // Állapotfrissítéskor a szerver a hiteles forrás: a már beépült élő vonalakat eldobjuk.
  useEffect(() => {
    for (const s of strokes) {
      const l = live.current.get(s.id);
      if (l && l.points.length <= s.points.length) live.current.delete(s.id);
    }
    redraw();
  }, [strokes, redraw]);

  // Élő vonalak más játékosoktól.
  useEffect(() => {
    const onEvent = (e: GameEvent) => {
      if (e.type !== 'stroke' || e.playerId === myId) return;
      const existing = live.current.get(e.strokeId) ?? strokes.find((s) => s.id === e.strokeId);
      const stroke: Stroke = existing
        ? { ...existing, points: [...existing.points] }
        : { id: e.strokeId, playerId: e.playerId, color: e.color, points: [] };
      const from = stroke.points.length;
      stroke.points.push(...e.points);
      live.current.set(stroke.id, stroke);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        const dpr = window.devicePixelRatio || 1;
        drawStroke(ctx, stroke, canvas.width / dpr, canvas.height / dpr, from);
      }
    };
    socket.on('game:event', onEvent);
    return () => {
      socket.off('game:event', onEvent);
    };
  }, [myId, strokes]);

  const flush = (done: boolean) => {
    const d = drawing.current;
    if (!d) return;
    if (d.pending.length === 0 && !done) return;
    const points = d.pending.splice(0, 200);
    void emit('game:action', { action: { type: 'stroke', strokeId: d.id, points, done: done && d.pending.length === 0 } });
    if (done && d.pending.length > 0) flush(true);
  };

  const stopDrawing = () => {
    if (!drawing.current) return;
    if (flushTimer.current) clearInterval(flushTimer.current);
    flushTimer.current = null;
    flush(true);
    drawing.current = null;
  };

  // Kör váltásakor (pl. lejárt az idő) a helyi rajzolás leáll.
  useEffect(() => {
    if (!canDraw && drawing.current) {
      if (flushTimer.current) clearInterval(flushTimer.current);
      flushTimer.current = null;
      drawing.current = null;
    }
  }, [canDraw, turnKey]);

  const toPoint = (e: React.PointerEvent): [number, number] => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    return [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000];
  };

  const addPoint = (p: [number, number]) => {
    const d = drawing.current;
    if (!d) return;
    if (d.last && Math.hypot(p[0] - d.last[0], p[1] - d.last[1]) < MIN_DIST) return;
    d.pending.push(p);
    d.last = p;
    const stroke = live.current.get(d.id);
    if (!stroke) return;
    const from = stroke.points.length;
    stroke.points.push(p);
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      const dpr = window.devicePixelRatio || 1;
      drawStroke(ctx, stroke, canvas.width / dpr, canvas.height / dpr, from);
    }
  };

  const active = canDraw && usedTurn.current !== turnKey;

  return (
    <div
      ref={wrapRef}
      className={clsx(
        'relative w-full overflow-hidden rounded-2xl border-2 bg-[#f7f1e3]',
        active ? 'border-gold-400 shadow-[0_0_30px_-5px_rgb(212_175_55/0.6)]' : 'border-gold-400/20',
        className,
      )}
    >
      <canvas
        ref={canvasRef}
        className={clsx('block touch-none', active ? 'cursor-crosshair' : 'cursor-default')}
        onPointerDown={(e) => {
          if (!active || drawing.current) return;
          e.preventDefault();
          (e.target as Element).setPointerCapture(e.pointerId);
          usedTurn.current = turnKey;
          const id = newStrokeId();
          drawing.current = { id, pending: [], last: null };
          live.current.set(id, { id, playerId: myId, color: myColor, points: [] });
          addPoint(toPoint(e));
          flushTimer.current = setInterval(() => flush(false), FLUSH_MS);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          const events = (e.nativeEvent as PointerEvent).getCoalescedEvents?.() ?? [];
          if (events.length > 0) {
            const rect = canvasRef.current!.getBoundingClientRect();
            for (const ce of events) {
              addPoint([
                Math.round(Math.min(1, Math.max(0, (ce.clientX - rect.left) / rect.width)) * 1000) / 1000,
                Math.round(Math.min(1, Math.max(0, (ce.clientY - rect.top) / rect.height)) * 1000) / 1000,
              ]);
            }
          } else addPoint(toPoint(e));
        }}
        onPointerUp={stopDrawing}
        onPointerCancel={stopDrawing}
      />
    </div>
  );
}
