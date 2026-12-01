import { useEffect, useRef, useState } from 'react';
import { compile } from '../sim/compile';
import { Simulator } from '../sim/simulator';
import type { Project } from '../sim/types';

export interface SpeedPreset {
  id: string;
  label: string;
  /** Gate delays per second; Infinity settles fully every frame. */
  ticksPerSecond: number;
}

export const SPEEDS: SpeedPreset[] = [
  { id: 'slow', label: 'Slow motion', ticksPerSecond: 6 },
  { id: 'medium', label: 'Medium', ticksPerSecond: 60 },
  { id: 'fast', label: 'Fast', ticksPerSecond: 2000 },
  { id: 'instant', label: 'Instant', ticksPerSecond: Infinity },
];

/** Upper bound on gate evaluations per animation frame, so a runaway circuit can never freeze the tab. */
const FRAME_EVAL_BUDGET = 400_000;
const INSTANT_TICK_CAP = 5_000;

export type SimStatus = 'stable' | 'settling' | 'oscillating' | 'paused';

/**
 * Owns the Simulator and drives it from requestAnimationFrame.
 * The netlist is rebuilt only when `structVersion` changes (wiring edits);
 * latch and clock state carries over to the new build.
 */
export function useSimulation(project: Project, structVersion: number, running: boolean, speedId: string) {
  const [sim, setSim] = useState(() => new Simulator(compile(project)));
  const [builtFor, setBuiltFor] = useState(structVersion);
  if (builtFor !== structVersion) {
    // React's "adjust state when a prop changes" pattern: rebuild during render.
    setBuiltFor(structVersion);
    setSim(new Simulator(compile(project), sim));
  }

  const [frame, setFrame] = useState(0);
  const [status, setStatus] = useState<SimStatus>('stable');
  const live = useRef({ sim, running, speedId });
  useEffect(() => {
    live.current = { sim, running, speedId };
  }, [sim, running, speedId]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let shownVersion = -1;
    let shownSim: Simulator | null = null;
    let unstableFrames = 0;
    let lastStatus: SimStatus | null = null;

    const loop = (now: number) => {
      const dt = Math.min(100, now - last);
      last = now;
      const { sim, running, speedId } = live.current;
      let next: SimStatus = 'paused';
      if (running) {
        sim.advanceClocks(dt);
        const speed = SPEEDS.find((s) => s.id === speedId) ?? SPEEDS[3];
        if (speed.ticksPerSecond === Infinity) {
          const r = sim.run(INSTANT_TICK_CAP, FRAME_EVAL_BUDGET);
          unstableFrames = r.stable ? 0 : unstableFrames + 1;
          next = r.stable ? 'stable' : unstableFrames > 30 ? 'oscillating' : 'settling';
          acc = 0;
        } else {
          acc += (dt / 1000) * speed.ticksPerSecond;
          const n = Math.floor(acc);
          acc -= n;
          if (n > 0) sim.run(n, FRAME_EVAL_BUDGET);
          next = sim.stable ? 'stable' : 'settling';
        }
      }
      if (next !== lastStatus) {
        lastStatus = next;
        setStatus(next);
      }
      // Repaint only when some signal actually changed.
      if (sim.version !== shownVersion || sim !== shownSim) {
        shownVersion = sim.version;
        shownSim = sim;
        setFrame((f) => f + 1);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return { sim, frame, status };
}
