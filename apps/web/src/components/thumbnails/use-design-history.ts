import { useCallback, useRef, useState } from "react";
import type { ThumbnailDesign } from "@aas/shared";

const LIMIT = 100;
const COALESCE_MS = 700;

type State = { past: ThumbnailDesign[]; present: ThumbnailDesign; future: ThumbnailDesign[] };

/**
 * Undo/redo history for a thumbnail design.
 * - `commit` records a step (optionally coalescing rapid edits by `key`).
 * - `transientStart/Change/End` handle drags: one history entry per gesture.
 */
export function useDesignHistory(initial: ThumbnailDesign) {
  const [state, setState] = useState<State>({ past: [], present: initial, future: [] });
  const transientBase = useRef<ThumbnailDesign | null>(null);
  const lastKey = useRef<{ key: string; at: number } | null>(null);

  const commit = useCallback((next: ThumbnailDesign, key?: string) => {
    setState((s) => {
      const now = Date.now();
      const coalesce =
        key !== undefined &&
        lastKey.current?.key === key &&
        now - lastKey.current.at < COALESCE_MS &&
        s.past.length > 0;
      lastKey.current = key !== undefined ? { key, at: now } : null;
      if (coalesce) return { ...s, present: next, future: [] };
      return {
        past: [...s.past, s.present].slice(-LIMIT),
        present: next,
        future: [],
      };
    });
  }, []);

  const transientStart = useCallback(() => {
    setState((s) => {
      transientBase.current = s.present;
      return s;
    });
    lastKey.current = null;
  }, []);

  const transientChange = useCallback((next: ThumbnailDesign) => {
    setState((s) => ({ ...s, present: next }));
  }, []);

  const transientEnd = useCallback(() => {
    setState((s) => {
      const base = transientBase.current;
      transientBase.current = null;
      if (!base || base === s.present) return s;
      return { past: [...s.past, base].slice(-LIMIT), present: s.present, future: [] };
    });
  }, []);

  const undo = useCallback(() => {
    lastKey.current = null;
    setState((s) => {
      const prev = s.past[s.past.length - 1];
      if (!prev) return s;
      return {
        past: s.past.slice(0, -1),
        present: prev,
        future: [s.present, ...s.future],
      };
    });
  }, []);

  const redo = useCallback(() => {
    lastKey.current = null;
    setState((s) => {
      const next = s.future[0];
      if (!next) return s;
      return {
        past: [...s.past, s.present],
        present: next,
        future: s.future.slice(1),
      };
    });
  }, []);

  /** Replace everything (e.g. after loading from server). Clears history. */
  const reset = useCallback((design: ThumbnailDesign) => {
    lastKey.current = null;
    transientBase.current = null;
    setState({ past: [], present: design, future: [] });
  }, []);

  return {
    design: state.present,
    canUndo: state.past.length > 0,
    canRedo: state.future.length > 0,
    commit,
    transientStart,
    transientChange,
    transientEnd,
    undo,
    redo,
    reset,
  };
}
