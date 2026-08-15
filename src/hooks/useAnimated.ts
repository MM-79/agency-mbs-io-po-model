import { useEffect, useRef, useState } from "react";

const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);

/** Animates a scalar toward its target with an ease-out curve. */
export function useAnimatedNumber(target: number, duration = 550): number {
  const [value, setValue] = useState(target);
  const current = useRef(target);

  useEffect(() => {
    const from = current.current;
    if (Math.abs(from - target) < 1e-9) return;
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const v = from + (target - from) * easeOut(p);
      current.current = v;
      setValue(v);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return value;
}

/**
 * Animates a set of equal-length numeric series toward new targets.
 * If the shape changes (term length), it snaps instantly.
 */
export function useLerpedSeries(target: number[][], duration = 480): number[][] {
  const [cur, setCur] = useState(target);
  const curRef = useRef(target);

  useEffect(() => {
    const from = curRef.current;
    const sameShape =
      from.length === target.length &&
      from.every((col, i) => col.length === target[i].length);
    if (!sameShape) {
      curRef.current = target;
      setCur(target);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const e = easeOut(p);
      const next = target.map((col, ci) =>
        col.map((v, i) => from[ci][i] + (v - from[ci][i]) * e)
      );
      curRef.current = next;
      setCur(next);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return cur;
}

/** Measures an element's content width via ResizeObserver. */
export function useMeasure<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) setWidth(e.contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return [ref, width] as const;
}
