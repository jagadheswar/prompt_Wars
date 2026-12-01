import { useCallback, useEffect, useRef, useState } from 'react';
import { Circle, Radio, Video } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { renderFrame } from '../simulation/render';
import { Badge, Panel } from './ui';

export function VideoCanvas() {
  const { scenario, results, frameIndex, hasRun } = useAppStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const lastTick = useRef(0);
  const [fps, setFps] = useState(0);
  const frames = scenario.frames.length;
  const detections = results.georeferencing?.detections ?? [];

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const width = Math.max(320, wrap.clientWidth);
    const height = Math.max(220, wrap.clientHeight);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderFrame(ctx, width, height, scenario, frameIndex, detections, {
      showBoxes: hasRun,
      showTruth: false,
      edgeMode: false,
    });
  }, [scenario, frameIndex, detections, hasRun]);

  useEffect(() => { draw(); }, [draw]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => draw());
    observer.observe(el);
    return () => observer.disconnect();
  }, [draw]);

  // The feed advances by itself; there are no playback controls.
  useEffect(() => {
    let raf = 0;
    const intervalMs = 1000 / (scenario.frameRate / 2);
    const loop = (now: number) => {
      if (lastTick.current === 0) lastTick.current = now;
      if (now - lastTick.current >= intervalMs) {
        const elapsed = now - lastTick.current;
        const steps = Math.max(1, Math.floor(elapsed / intervalMs));
        lastTick.current = now - (elapsed % intervalMs);
        const state = useAppStore.getState();
        state.setFrameIndex((state.frameIndex + steps) % state.scenario.frames.length);
        setFps(Math.round(1000 / intervalMs));
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); lastTick.current = 0; };
  }, [scenario.frameRate]);

  return (
    <Panel
      title="UAV Live Feed"
      subtitle="Camera 01 · automatic detection overlay"
      action={<div className="flex items-center gap-1.5"><Badge tone="red"><Circle size={9} fill="currentColor" /> LIVE</Badge><Badge tone="slate">{fps || scenario.frameRate / 2} FPS</Badge></div>}
      bodyClassName="flex flex-col"
    >
      <div ref={wrapRef} className="relative h-[300px] w-full overflow-hidden rounded-xl border border-slate-700 bg-black">
        <canvas ref={canvasRef} className="h-full w-full" aria-label="Live UAV video frame with detection overlay" />
        <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-1.5 rounded-lg border border-slate-600/70 bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-slate-100 backdrop-blur">
          <Video size={13} className="text-cyan-300" /> UAV-CAM-01
        </div>
        <div className="pointer-events-none absolute right-3 top-3 rounded-lg border border-slate-600/70 bg-black/70 px-2.5 py-1 font-mono text-[11px] text-cyan-200 backdrop-blur">
          T+{(frameIndex / scenario.frameRate).toFixed(1)}s
        </div>
        <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-lg border border-slate-600/70 bg-black/70 px-2.5 py-1 text-[11px] text-slate-200 backdrop-blur">
          <Radio size={12} className="text-emerald-400" /> Streaming · {frames} frames
        </div>
      </div>
    </Panel>
  );
}
