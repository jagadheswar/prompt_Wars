import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Circle, Pause, Play, Radio } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { renderFrame } from '../simulation/render';
import { Badge, Panel } from './ui';

export function VideoCanvas() {
  const { scenario, results, frameIndex, setFrameIndex, playing, setPlaying, edgeMode, hasRun, showTruthOverlay, setShowTruthOverlay } = useAppStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const lastTick = useRef(0);
  const [recording, setRecording] = useState(false);
  const [fps, setFps] = useState(0);
  const frames = scenario.frames.length;
  const detections = results.georeferencing?.detections ?? [];

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const width = Math.max(320, wrap.clientWidth);
    const height = Math.max(200, wrap.clientHeight);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderFrame(ctx, width, height, scenario, frameIndex, detections, {
      showBoxes: hasRun,
      showTruth: showTruthOverlay,
      edgeMode,
    });
  }, [scenario, frameIndex, detections, hasRun, showTruthOverlay, edgeMode]);

  useEffect(() => { draw(); }, [draw]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => draw());
    observer.observe(el);
    return () => observer.disconnect();
  }, [draw]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const intervalMs = 1000 / (edgeMode ? 6 : scenario.frameRate / 2);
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
  }, [playing, edgeMode, scenario.frameRate]);

  const toggleRecording = () => {
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined') return;
    if (recording) {
      recorderRef.current?.stop();
      return;
    }
    try {
      const stream = canvas.captureStream(20);
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
          ? 'video/webm'
          : '';
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => { if (e.data.size) chunksRef.current.push(e.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'annotated_uav_video.webm';
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
      };
      recorder.start();
      recorderRef.current = recorder;
      setRecording(true);
    } catch {
      setRecording(false);
    }
  };

  return (
    <Panel
      title="Annotated UAV Video"
      subtitle={`${frames} synthetic frames · ${scenario.frameRate} fps · ${edgeMode ? 'frame-skip + reduced resolution' : 'full pipeline'}`}
      action={<div className="flex items-center gap-1"><Badge tone={edgeMode ? 'amber' : 'cyan'}>{fps || (edgeMode ? 6 : scenario.frameRate / 2)} FPS</Badge><Badge tone="slate">T+{(frameIndex / scenario.frameRate).toFixed(1)}s</Badge></div>}
      className="flex h-full flex-col"
      bodyClassName="flex flex-1 flex-col"
    >
      <div ref={wrapRef} className="relative min-h-[220px] w-full flex-1 overflow-hidden rounded-lg border border-slate-700 bg-black">
        <canvas ref={canvasRef} className="h-full w-full" aria-label="Synthetic annotated UAV video frame" />
        {!hasRun && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="rounded border border-slate-600 bg-black/70 px-3 py-1.5 font-mono text-[10px] text-slate-300">Run pipeline to overlay detections</span>
          </div>
        )}
        {recording && (
          <div className="pointer-events-none absolute right-2 top-2 flex items-center gap-1 rounded bg-red-600/90 px-2 py-1 font-mono text-[9px] font-bold text-white"><Circle size={9} fill="white" /> REC</div>
        )}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setPlaying(!playing)}
          aria-label={playing ? 'Pause video' : 'Play video'}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-600 text-slate-200 hover:border-cyan-400 hover:text-cyan-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"
        >
          {playing ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" />}
        </button>
        <input
          type="range"
          min={0}
          max={Math.max(0, frames - 1)}
          value={frameIndex}
          aria-label="Scrub video frame"
          onChange={(e) => { setPlaying(false); setFrameIndex(Number(e.target.value)); }}
          className="h-1.5 min-w-[100px] flex-1 cursor-pointer appearance-none rounded-full bg-slate-700 accent-cyan-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"
        />
        <span className="font-mono text-[10px] text-slate-400">{String(frameIndex + 1).padStart(2, '0')}/{frames}</span>
        <button type="button" onClick={() => setShowTruthOverlay(!showTruthOverlay)} aria-pressed={showTruthOverlay} className={`rounded-md border px-2 py-1 text-[10px] ${showTruthOverlay ? 'border-cyan-400 text-cyan-300' : 'border-slate-600 text-slate-300'} focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400`}>Ground truth</button>
        <button type="button" onClick={() => {
          const canvas = canvasRef.current;
          if (!canvas) return;
          canvas.toBlob((blob) => {
            if (!blob) return;
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `uav_frame_${String(frameIndex).padStart(2, '0')}.png`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          });
        }} title="Export annotated frame" className="inline-flex items-center gap-1 rounded-md border border-slate-600 px-2 py-1 text-[10px] text-slate-300 hover:border-cyan-400 hover:text-cyan-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"><Camera size={12} /> PNG</button>
        <button type="button" onClick={toggleRecording} title="Record WebM" className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] ${recording ? 'border-red-400 text-red-300' : 'border-slate-600 text-slate-300 hover:border-cyan-400 hover:text-cyan-300'} focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400`}><Radio size={12} /> {recording ? 'Stop' : 'WebM'}</button>
      </div>
    </Panel>
  );
}
