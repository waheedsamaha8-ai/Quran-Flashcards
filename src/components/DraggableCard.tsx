import React, { useCallback, useEffect, useRef } from 'react';

export interface SwipeReleaseState {
  x: number;
  y: number;
  rotate: number;
  vx: number;
  vy: number;
}

interface DraggableCardProps {
  children: React.ReactNode;
  onSwipe: (
    direction: 'up' | 'down' | 'left' | 'right',
    releaseState?: SwipeReleaseState
  ) => boolean | void;
  onDragStateChange?: (isDragging: boolean) => void;
  showMasteryIndicators?: boolean;
  className?: string;
}

interface TopPullCardProps {
  children: React.ReactNode;
  disabled?: boolean;
  onPullDown: (offsetY: number, velocityY: number) => boolean | void;
  onDragStateChange?: (isDragging: boolean) => void;
  className?: string;
}

interface PointerSample {
  x: number;
  y: number;
  t: number;
}

const triggerHaptic = (pattern: number | number[]) => {
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore on unsupported devices
  }
};

// Effortless thresholds tuned for 1:1 finger-glued thumb swiping:
// Horizontal lean past ±28px strictly classifies as LEFT ("للمراجعة") or RIGHT ("متقن").
const HORIZONTAL_LEAN_THRESHOLD = 28;
const SWIPE_DISTANCE_THRESHOLD = 36;
const SWIPE_VELOCITY_THRESHOLD = 185; // px/s
const SNAP_BACK_TRANSITION = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
const OVERLAY_FADE_TRANSITION = 'opacity 180ms ease-out';

const computeVelocity = (samples: PointerSample[]): { vx: number; vy: number } => {
  if (samples.length < 2) return { vx: 0, vy: 0 };
  const last = samples[samples.length - 1];
  // Compare against oldest sample within the last 75ms for noise-free mobile flick velocity
  let ref = samples[0];
  for (let i = samples.length - 2; i >= 0; i--) {
    ref = samples[i];
    if (last.t - ref.t >= 35) break;
  }
  const dt = Math.max(8, last.t - ref.t) / 1000;
  return {
    vx: (last.x - ref.x) / dt,
    vy: (last.y - ref.y) / dt,
  };
};

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

const DraggableCard: React.FC<DraggableCardProps> = ({
  children,
  onSwipe,
  onDragStateChange,
  showMasteryIndicators = true,
  className = '',
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const reviewOverlayRef = useRef<HTMLDivElement>(null);
  const masteredOverlayRef = useRef<HTMLDivElement>(null);
  const verticalOverlayRef = useRef<HTMLDivElement>(null);

  const activePointerIdRef = useRef<number | null>(null);
  const startPosRef = useRef({ x: 0, y: 0 });
  const currentOffsetRef = useRef({ x: 0, y: 0, rot: 0 });
  const samplesRef = useRef<PointerSample[]>([]);
  const crossedThresholdRef = useRef(false);
  const hasMovedRef = useRef(false);
  const swipedAwayRef = useRef(false);

  const updateOverlays = useCallback(
    (dx: number, dy: number, animate = false) => {
      if (!showMasteryIndicators) return;

      let reviewOp = 0;
      if (dx <= -12) {
        if (dx <= -HORIZONTAL_LEAN_THRESHOLD) {
          reviewOp =
            0.68 +
            clamp((-dx - HORIZONTAL_LEAN_THRESHOLD) / (76 - HORIZONTAL_LEAN_THRESHOLD), 0, 1) *
              0.24;
        } else {
          reviewOp = clamp((-dx - 12) / (HORIZONTAL_LEAN_THRESHOLD - 12), 0, 1) * 0.68;
        }
      }

      let masteredOp = 0;
      if (dx >= 12) {
        if (dx >= HORIZONTAL_LEAN_THRESHOLD) {
          masteredOp =
            0.68 +
            clamp((dx - HORIZONTAL_LEAN_THRESHOLD) / (76 - HORIZONTAL_LEAN_THRESHOLD), 0, 1) * 0.24;
        } else {
          masteredOp = clamp((dx - 12) / (HORIZONTAL_LEAN_THRESHOLD - 12), 0, 1) * 0.68;
        }
      }

      let verticalOp = 0;
      if (Math.abs(dx) < HORIZONTAL_LEAN_THRESHOLD - 6) {
        const absY = Math.abs(dy);
        if (absY >= 20) {
          verticalOp = Math.min(0.82, (absY - 20) / 64);
        }
      }

      const transition = animate ? OVERLAY_FADE_TRANSITION : 'none';
      if (reviewOverlayRef.current) {
        reviewOverlayRef.current.style.transition = transition;
        reviewOverlayRef.current.style.opacity = String(reviewOp);
      }
      if (masteredOverlayRef.current) {
        masteredOverlayRef.current.style.transition = transition;
        masteredOverlayRef.current.style.opacity = String(masteredOp);
      }
      if (verticalOverlayRef.current) {
        verticalOverlayRef.current.style.transition = transition;
        verticalOverlayRef.current.style.opacity = String(verticalOp);
      }
    },
    [showMasteryIndicators]
  );

  const snapBackToOrigin = useCallback(() => {
    const el = cardRef.current;
    if (el) {
      el.style.transition = SNAP_BACK_TRANSITION;
      el.style.transform = 'translate3d(0px, 0px, 0px) rotate(0deg) scale(1)';
      el.style.cursor = 'grab';
    }
    currentOffsetRef.current = { x: 0, y: 0, rot: 0 };
    updateOverlays(0, 0, true);
    onDragStateChange?.(false);
  }, [onDragStateChange, updateOverlays]);

  useEffect(() => {
    return () => {
      onDragStateChange?.(false);
    };
  }, [onDragStateChange]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Only primary button for mouse; all primary touch/pen pointers allowed
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (activePointerIdRef.current !== null || swipedAwayRef.current) return;

    const el = cardRef.current;
    if (!el) return;

    activePointerIdRef.current = e.pointerId;
    startPosRef.current = { x: e.clientX, y: e.clientY };
    currentOffsetRef.current = { x: 0, y: 0, rot: 0 };
    crossedThresholdRef.current = false;
    hasMovedRef.current = false;
    samplesRef.current = [{ x: e.clientX, y: e.clientY, t: performance.now() }];

    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointerId
    }

    // Immediate zero-latency finger lock: remove any running snap-back transition right away
    el.style.transition = 'none';
    el.style.cursor = 'grabbing';
    onDragStateChange?.(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    const el = cardRef.current;
    if (!el) return;

    const dx = e.clientX - startPosRef.current.x;
    const dy = e.clientY - startPosRef.current.y;
    const rot = clamp((dx / 260) * 5.5, -9, 9);

    if (!hasMovedRef.current && (Math.abs(dx) > 1 || Math.abs(dy) > 1)) {
      hasMovedRef.current = true;
    }

    currentOffsetRef.current = { x: dx, y: dy, rot };

    // Direct 1:1 GPU compositor transform — glued to finger with zero React re-renders!
    el.style.transform = `translate3d(${dx}px, ${dy}px, 0px) rotate(${rot}deg) scale(1.014)`;
    updateOverlays(dx, dy, false);

    const now = performance.now();
    const samples = samplesRef.current;
    samples.push({ x: e.clientX, y: e.clientY, t: now });
    // Keep only recent samples within ~90ms
    while (samples.length > 2 && now - samples[0].t > 90) {
      samples.shift();
    }

    const pastThreshold =
      Math.abs(dx) > SWIPE_DISTANCE_THRESHOLD || Math.abs(dy) > SWIPE_DISTANCE_THRESHOLD;
    if (pastThreshold && !crossedThresholdRef.current) {
      crossedThresholdRef.current = true;
      triggerHaptic(8);
    } else if (!pastThreshold && crossedThresholdRef.current) {
      crossedThresholdRef.current = false;
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    activePointerIdRef.current = null;
    crossedThresholdRef.current = false;

    const el = cardRef.current;
    if (el) {
      try {
        if (el.hasPointerCapture(e.pointerId)) {
          el.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    }

    if (cancelled) {
      snapBackToOrigin();
      return;
    }

    const dx = e.clientX - startPosRef.current.x;
    const dy = e.clientY - startPosRef.current.y;
    const rot = clamp((dx / 260) * 5.5, -9, 9);
    const { vx, vy } = computeVelocity(samplesRef.current);

    const absX = Math.abs(dx);
    const absY = Math.abs(dy);
    const triggeredSwipe =
      absX > SWIPE_DISTANCE_THRESHOLD ||
      absY > SWIPE_DISTANCE_THRESHOLD ||
      Math.abs(vx) > SWIPE_VELOCITY_THRESHOLD ||
      Math.abs(vy) > SWIPE_VELOCITY_THRESHOLD;

    if (!triggeredSwipe) {
      snapBackToOrigin();
      return;
    }

    const releaseState: SwipeReleaseState = {
      x: dx,
      y: dy,
      rotate: rot,
      vx,
      vy,
    };

    // Prioritize left/right lean even on upward diagonal drags so dragging bottom-to-top-left
    // ALWAYS registers as 'left' ("للمراجعة" / unmemorized) — matching the visible red indicator 100%!
    const leanedLeft = dx <= -HORIZONTAL_LEAN_THRESHOLD || (vx < -200 && dx < -8);
    const leanedRight = dx >= HORIZONTAL_LEAN_THRESHOLD || (vx > 200 && dx > 8);

    let dir: 'up' | 'down' | 'left' | 'right' | null = null;
    if (leanedLeft) {
      dir = 'left';
      triggerHaptic([10, 26, 10]);
    } else if (leanedRight) {
      dir = 'right';
      triggerHaptic(12);
    } else if (dy < -SWIPE_DISTANCE_THRESHOLD || vy < -SWIPE_VELOCITY_THRESHOLD) {
      dir = 'up';
      triggerHaptic(12);
    } else if (dy > SWIPE_DISTANCE_THRESHOLD || vy > SWIPE_VELOCITY_THRESHOLD) {
      dir = 'down';
      triggerHaptic(12);
    }

    if (!dir) {
      snapBackToOrigin();
      return;
    }

    const accepted = onSwipe(dir, releaseState);
    if (accepted === false) {
      snapBackToOrigin();
      return;
    }

    // Zero snap-back flicker: keep source card invisible on the exact handoff tick
    // while flyingForwardCard takes over at the exact release coordinates!
    swipedAwayRef.current = true;
    if (el) {
      el.style.transition = 'none';
      el.style.opacity = '0';
      el.style.pointerEvents = 'none';
    }
    onDragStateChange?.(false);
  };

  return (
    <div
      ref={cardRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishDrag(e, false)}
      onPointerCancel={(e) => finishDrag(e, true)}
      style={{
        borderRadius: 0,
        transform: 'translate3d(0px, 0px, 0px)',
        touchAction: 'none',
      }}
      className={`relative w-full h-full cursor-grab select-none touch-none rounded-none will-change-transform ${className}`}
    >
      {children}

      {/* Directional feedback overlays — driven directly via refs for zero-latency 120fps feedback */}
      {showMasteryIndicators && (
        <>
          <div
            ref={reviewOverlayRef}
            style={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 border-4 border-red-600/80 bg-red-600/10 flex items-start justify-start p-3 z-30 will-change-[opacity]"
          >
            <span className="bg-red-700 text-white text-xs font-bold px-2.5 py-1 shadow">
              للمراجعة
            </span>
          </div>

          <div
            ref={masteredOverlayRef}
            style={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 border-4 border-emerald-600/80 bg-emerald-600/10 flex items-start justify-end p-3 z-30 will-change-[opacity]"
          >
            <span className="bg-emerald-700 text-white text-xs font-bold px-2.5 py-1 shadow">
              متقن
            </span>
          </div>

          <div
            ref={verticalOverlayRef}
            style={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 border-4 border-emerald-600/60 bg-emerald-600/5 z-30 will-change-[opacity]"
          />
        </>
      )}
    </div>
  );
};

/**
 * Direct 1:1 Pointer-Capture vertical pull-down wrapper for the Top Card.
 * Preserves instant taps (audio replay, word tap, flip, meta buttons) while giving
 * zero-latency finger-glued pull-down rewinding.
 */
export const TopPullCard: React.FC<TopPullCardProps> = React.memo(
  ({ children, disabled = false, onPullDown, onDragStateChange, className = '' }) => {
    const wrapRef = useRef<HTMLDivElement>(null);
    const pointerIdRef = useRef<number | null>(null);
    const startRef = useRef({ x: 0, y: 0 });
    const isDraggingRef = useRef(false);
    const suppressNextClickRef = useRef(false);
    const samplesRef = useRef<PointerSample[]>([]);

    const resetVisual = useCallback(
      (animate: boolean) => {
        const el = wrapRef.current;
        if (el) {
          el.style.transition = animate ? SNAP_BACK_TRANSITION : 'none';
          el.style.transform = 'translate3d(0px, 0px, 0px) scale(1)';
          el.style.boxShadow = '';
        }
        onDragStateChange?.(false);
      },
      [onDragStateChange]
    );

    useEffect(() => {
      return () => {
        onDragStateChange?.(false);
      };
    }, [onDragStateChange]);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (pointerIdRef.current !== null) return;

      // Never steal clicks on explicit interactive buttons (meta footer, Mutashabihat, hard quick button)
      const target = e.target as HTMLElement | null;
      if (target?.closest('button')) return;

      pointerIdRef.current = e.pointerId;
      startRef.current = { x: e.clientX, y: e.clientY };
      isDraggingRef.current = false;
      samplesRef.current = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (pointerIdRef.current !== e.pointerId) return;
      const el = wrapRef.current;
      if (!el) return;

      const rawDx = e.clientX - startRef.current.x;
      const rawDy = e.clientY - startRef.current.y;

      // Keep crisp tap detection: engage pull drag once finger travels > 7px vertically
      if (!isDraggingRef.current) {
        if (Math.abs(rawDy) < 7 && Math.abs(rawDx) < 7) return;
        // Require downward/vertical intent so horizontal micro-jitter doesn't hijack taps
        if (Math.abs(rawDy) >= 7) {
          isDraggingRef.current = true;
          suppressNextClickRef.current = true;
          el.style.transition = 'none';
          try {
            el.setPointerCapture(e.pointerId);
          } catch {
            // Ignore
          }
          onDragStateChange?.(true);
        } else {
          return;
        }
      }

      // 1:1 finger tracking downward; subtle natural rubber-band resistance if pushing upward past 0
      const visualY = rawDy >= 0 ? Math.min(rawDy, 360) : rawDy * 0.16;
      el.style.transform = `translate3d(0px, ${visualY}px, 0px) scale(1.014)`;
      el.style.boxShadow = '0 16px 32px rgba(0, 0, 0, 0.22)';

      const now = performance.now();
      const samples = samplesRef.current;
      samples.push({ x: e.clientX, y: e.clientY, t: now });
      while (samples.length > 2 && now - samples[0].t > 90) {
        samples.shift();
      }
    };

    const finishPull = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
      if (pointerIdRef.current !== e.pointerId) return;
      pointerIdRef.current = null;

      const el = wrapRef.current;
      if (el) {
        try {
          if (el.hasPointerCapture(e.pointerId)) {
            el.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore
        }
      }

      if (!isDraggingRef.current) {
        return;
      }
      isDraggingRef.current = false;

      // Clear click suppression right after this event turn finishes
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 60);

      if (cancelled) {
        resetVisual(true);
        return;
      }

      const dy = e.clientY - startRef.current.y;
      const { vy } = computeVelocity(samplesRef.current);
      const shouldTriggerRewind = dy > 52 || (dy > 18 && vy > 260);

      if (shouldTriggerRewind) {
        triggerHaptic(10);
        const accepted = onPullDown(Math.max(40, dy), vy);
        if (accepted !== false) {
          resetVisual(false);
          return;
        }
      }

      resetVisual(true);
    };

    const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
      if (suppressNextClickRef.current) {
        e.stopPropagation();
        e.preventDefault();
        suppressNextClickRef.current = false;
      }
    };

    return (
      <div
        ref={wrapRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPull(e, false)}
        onPointerCancel={(e) => finishPull(e, true)}
        onClickCapture={handleClickCapture}
        style={{
          transform: 'translate3d(0px, 0px, 0px)',
          touchAction: 'none',
        }}
        className={`w-full h-full cursor-pointer select-none touch-none will-change-transform ${className}`}
      >
        {children}
      </div>
    );
  }
);

interface HorizontalVerseCardProps {
  children: React.ReactNode;
  canGoNext: boolean;
  canGoPrev: boolean;
  disabled?: boolean;
  onSwipeHorizontal: (
    direction: 'next' | 'prev',
    releaseState: SwipeReleaseState
  ) => boolean | void;
  onPeekDirectionChange?: (dir: 'next' | 'prev') => void;
  onDragProgress?: (progress: number, isDragging: boolean) => void;
  className?: string;
}

/**
 * Direct 1:1 Pointer-Capture horizontal swipe card for Full-Ayah mode:
 * - Swipe RIGHT (dx > 0) -> Next Ayah
 * - Swipe LEFT  (dx < 0) -> Previous Ayah
 * Preserves taps (play/pause, word-tap seek, footer modal) and vertical scrolling on long Ayahs.
 */
export const HorizontalVerseCard: React.FC<HorizontalVerseCardProps> = React.memo(
  ({
    children,
    canGoNext,
    canGoPrev,
    disabled = false,
    onSwipeHorizontal,
    onPeekDirectionChange,
    onDragProgress,
    className = '',
  }) => {
    const cardRef = useRef<HTMLDivElement>(null);
    const pointerIdRef = useRef<number | null>(null);
    const startRef = useRef({ x: 0, y: 0 });
    const axisLockRef = useRef<'none' | 'horizontal' | 'vertical'>('none');
    const suppressNextClickRef = useRef(false);
    const lastPeekDirRef = useRef<'next' | 'prev' | null>(null);
    const crossedThresholdRef = useRef(false);
    const swipedAwayRef = useRef(false);
    const samplesRef = useRef<PointerSample[]>([]);

    const snapBack = useCallback(() => {
      const el = cardRef.current;
      if (el) {
        el.style.transition = SNAP_BACK_TRANSITION;
        el.style.transform = 'translate3d(0px, 0px, 0px) rotate(0deg) scale(1)';
        el.style.cursor = 'grab';
      }
      onDragProgress?.(0, false);
    }, [onDragProgress]);

    useEffect(() => {
      return () => {
        onDragProgress?.(0, false);
      };
    }, [onDragProgress]);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabled || swipedAwayRef.current) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (pointerIdRef.current !== null) return;

      const target = e.target as HTMLElement | null;
      if (target?.closest('button')) return;

      pointerIdRef.current = e.pointerId;
      startRef.current = { x: e.clientX, y: e.clientY };
      axisLockRef.current = 'none';
      crossedThresholdRef.current = false;
      samplesRef.current = [{ x: e.clientX, y: e.clientY, t: performance.now() }];
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (pointerIdRef.current !== e.pointerId) return;
      const el = cardRef.current;
      if (!el) return;

      const rawDx = e.clientX - startRef.current.x;
      const rawDy = e.clientY - startRef.current.y;

      if (axisLockRef.current === 'vertical') return;

      if (axisLockRef.current === 'none') {
        const absX = Math.abs(rawDx);
        const absY = Math.abs(rawDy);
        if (absX < 6 && absY < 6) return;

        // Allow smooth vertical scroll inside long Ayahs (e.g. Al-Baqarah 282) when gesture leans vertical
        if (absY >= 6 && absY > absX * 1.15) {
          axisLockRef.current = 'vertical';
          pointerIdRef.current = null;
          return;
        }

        if (absX >= 8 && absX >= absY * 1.15) {
          axisLockRef.current = 'horizontal';
          suppressNextClickRef.current = true;
          el.style.transition = 'none';
          el.style.cursor = 'grabbing';
          try {
            el.setPointerCapture(e.pointerId);
          } catch {
            // Ignore
          }
        } else {
          return;
        }
      }

      // Swipe RIGHT (dx > 0) = Next Ayah; Swipe LEFT (dx < 0) = Previous Ayah
      const wantsNext = rawDx >= 0;
      const allowed = wantsNext ? canGoNext : canGoPrev;
      const visualX = allowed ? rawDx : rawDx * 0.22;
      const visualY = rawDy * 0.1;
      const rot = clamp((visualX / 300) * 5.2, -8.5, 8.5);

      const peekDir: 'next' | 'prev' = wantsNext ? 'next' : 'prev';
      if (lastPeekDirRef.current !== peekDir) {
        lastPeekDirRef.current = peekDir;
        onPeekDirectionChange?.(peekDir);
      }

      el.style.transform = `translate3d(${visualX}px, ${visualY}px, 0px) rotate(${rot}deg) scale(1.012)`;

      const progress = allowed ? clamp(Math.abs(visualX) / 140, 0, 1) : 0;
      onDragProgress?.(progress, true);

      const now = performance.now();
      const samples = samplesRef.current;
      samples.push({ x: e.clientX, y: e.clientY, t: now });
      while (samples.length > 2 && now - samples[0].t > 90) {
        samples.shift();
      }

      const past = allowed && Math.abs(rawDx) > 42;
      if (past && !crossedThresholdRef.current) {
        crossedThresholdRef.current = true;
        triggerHaptic(8);
      } else if (!past && crossedThresholdRef.current) {
        crossedThresholdRef.current = false;
      }
    };

    const finishHorizontalDrag = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
      if (pointerIdRef.current !== e.pointerId) return;
      pointerIdRef.current = null;

      const el = cardRef.current;
      if (el) {
        try {
          if (el.hasPointerCapture(e.pointerId)) {
            el.releasePointerCapture(e.pointerId);
          }
        } catch {
          // Ignore
        }
      }

      if (axisLockRef.current !== 'horizontal') {
        axisLockRef.current = 'none';
        return;
      }
      axisLockRef.current = 'none';
      crossedThresholdRef.current = false;

      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 60);

      if (cancelled) {
        snapBack();
        return;
      }

      const rawDx = e.clientX - startRef.current.x;
      const rawDy = e.clientY - startRef.current.y;
      const { vx, vy } = computeVelocity(samplesRef.current);

      const triggerNext = canGoNext && (rawDx > 42 || (rawDx > 14 && vx > 200));
      const triggerPrev = canGoPrev && (rawDx < -42 || (rawDx < -14 && vx < -200));

      if (!triggerNext && !triggerPrev) {
        snapBack();
        return;
      }

      const direction: 'next' | 'prev' = triggerNext ? 'next' : 'prev';
      const rot = clamp((rawDx / 300) * 5.2, -8.5, 8.5);
      const releaseState: SwipeReleaseState = {
        x: rawDx,
        y: rawDy * 0.1,
        rotate: rot,
        vx,
        vy: vy * 0.1,
      };

      triggerHaptic(10);
      const accepted = onSwipeHorizontal(direction, releaseState);
      if (accepted === false) {
        snapBack();
        return;
      }

      swipedAwayRef.current = true;
      if (el) {
        el.style.transition = 'none';
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
      }
      onDragProgress?.(0, false);
    };

    const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
      if (suppressNextClickRef.current) {
        e.stopPropagation();
        e.preventDefault();
        suppressNextClickRef.current = false;
      }
    };

    return (
      <div
        ref={cardRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishHorizontalDrag(e, false)}
        onPointerCancel={(e) => finishHorizontalDrag(e, true)}
        onClickCapture={handleClickCapture}
        style={{
          borderRadius: 0,
          transform: 'translate3d(0px, 0px, 0px)',
          touchAction: 'pan-y',
        }}
        className={`relative w-full h-full cursor-grab select-none rounded-none will-change-transform ${className}`}
      >
        {children}
      </div>
    );
  }
);

export default React.memo(DraggableCard);
