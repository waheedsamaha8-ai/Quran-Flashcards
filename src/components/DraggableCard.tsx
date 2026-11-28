import React, { useEffect, useRef } from 'react';
import { motion, useMotionValue, useTransform, PanInfo } from 'motion/react';

export interface SwipeReleaseState {
  x: number;
  y: number;
  rotate: number;
  vx: number;
  vy: number;
}

interface DraggableCardProps {
  children: React.ReactNode;
  onSwipe: (direction: 'up' | 'down' | 'left' | 'right', releaseState?: SwipeReleaseState) => void;
  onDragStateChange?: (isDragging: boolean) => void;
  showMasteryIndicators?: boolean;
  className?: string;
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

// Horizontal lean threshold: any swipe (including diagonal bottom-to-top swipes)
// leaning past ±28px is strictly classified as LEFT ("للمراجعة") or RIGHT ("متقن").
const HORIZONTAL_LEAN_THRESHOLD = 28;
const SWIPE_DISTANCE_THRESHOLD = 44;
const SWIPE_VELOCITY_THRESHOLD = 240;

const DraggableCard: React.FC<DraggableCardProps> = ({
  children,
  onSwipe,
  onDragStateChange,
  showMasteryIndicators = true,
  className = '',
}) => {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const crossedThresholdRef = useRef(false);

  useEffect(() => {
    return () => {
      onDragStateChange?.(false);
    };
  }, [onDragStateChange]);

  const rotate = useTransform(x, [-260, 260], [-5.5, 5.5]);
  const reviewOpacity = useTransform(x, [-76, -HORIZONTAL_LEAN_THRESHOLD, -12], [0.92, 0.68, 0]);
  const masteredOpacity = useTransform(x, [12, HORIZONTAL_LEAN_THRESHOLD, 76], [0, 0.68, 0.92]);
  // Show green vertical-up feedback ONLY when dragging straight up (never while leaning left!)
  const verticalOpacity = useTransform([x, y], ([latestX, latestY]: number[]) => {
    if (!showMasteryIndicators) return 0;
    if (Math.abs(latestX) >= HORIZONTAL_LEAN_THRESHOLD - 6) return 0;
    const absY = Math.abs(latestY);
    if (absY < 24) return 0;
    return Math.min(0.82, (absY - 24) / 68);
  });

  const handleDragStart = () => {
    onDragStateChange?.(true);
  };

  const handleDrag = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const pastThreshold =
      Math.abs(info.offset.x) > SWIPE_DISTANCE_THRESHOLD ||
      Math.abs(info.offset.y) > SWIPE_DISTANCE_THRESHOLD;
    if (pastThreshold && !crossedThresholdRef.current) {
      crossedThresholdRef.current = true;
      triggerHaptic(8);
    } else if (!pastThreshold && crossedThresholdRef.current) {
      crossedThresholdRef.current = false;
    }
  };

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    crossedThresholdRef.current = false;

    const absX = Math.abs(info.offset.x);
    const absY = Math.abs(info.offset.y);
    const triggeredSwipe =
      absX > SWIPE_DISTANCE_THRESHOLD ||
      absY > SWIPE_DISTANCE_THRESHOLD ||
      Math.abs(info.velocity.x) > SWIPE_VELOCITY_THRESHOLD ||
      Math.abs(info.velocity.y) > SWIPE_VELOCITY_THRESHOLD;

    if (!triggeredSwipe) {
      onDragStateChange?.(false);
      return;
    }

    const releaseState: SwipeReleaseState = {
      x: x.get(),
      y: y.get(),
      rotate: rotate.get(),
      vx: info.velocity.x,
      vy: info.velocity.y,
    };

    // Prioritize left/right lean even on upward diagonal drags so dragging bottom-to-top-left
    // ALWAYS registers as 'left' ("للمراجعة" / unmemorized) — matching the visible red indicator 100%!
    const leanedLeft =
      info.offset.x <= -HORIZONTAL_LEAN_THRESHOLD ||
      (info.velocity.x < -220 && info.offset.x < -8);
    const leanedRight =
      info.offset.x >= HORIZONTAL_LEAN_THRESHOLD ||
      (info.velocity.x > 220 && info.offset.x > 8);

    if (leanedLeft) {
      triggerHaptic([10, 26, 10]);
      onSwipe('left', releaseState);
    } else if (leanedRight) {
      triggerHaptic(12);
      onSwipe('right', releaseState);
    } else if (
      info.offset.y < -SWIPE_DISTANCE_THRESHOLD ||
      info.velocity.y < -SWIPE_VELOCITY_THRESHOLD
    ) {
      triggerHaptic(12);
      onSwipe('up', releaseState);
    } else if (
      info.offset.y > SWIPE_DISTANCE_THRESHOLD ||
      info.velocity.y > SWIPE_VELOCITY_THRESHOLD
    ) {
      triggerHaptic(12);
      onSwipe('down', releaseState);
    } else {
      onDragStateChange?.(false);
    }
  };

  return (
    <motion.div
      drag
      dragSnapToOrigin
      dragMomentum={false}
      dragTransition={{ bounceStiffness: 520, bounceDamping: 36 }}
      onDragStart={handleDragStart}
      onDrag={handleDrag}
      onDragEnd={handleDragEnd}
      style={{ x, y, rotate, borderRadius: 0 }}
      whileDrag={{ scale: 1.015 }}
      whileTap={{ cursor: 'grabbing' }}
      className={`relative w-full h-full cursor-grab touch-none rounded-none will-change-transform ${className}`}
    >
      {children}

      {/* Directional feedback overlays — visible only when Automatic Mastery is enabled */}
      {showMasteryIndicators && (
        <>
          <motion.div
            style={{ opacity: reviewOpacity }}
            className="pointer-events-none absolute inset-0 border-4 border-red-600/80 bg-red-600/10 flex items-start justify-start p-3 z-30 will-change-[opacity]"
          >
            <span className="bg-red-700 text-white text-xs font-bold px-2.5 py-1 shadow">
              للمراجعة
            </span>
          </motion.div>

          <motion.div
            style={{ opacity: masteredOpacity }}
            className="pointer-events-none absolute inset-0 border-4 border-emerald-600/80 bg-emerald-600/10 flex items-start justify-end p-3 z-30 will-change-[opacity]"
          >
            <span className="bg-emerald-700 text-white text-xs font-bold px-2.5 py-1 shadow">
              متقن
            </span>
          </motion.div>

          <motion.div
            style={{ opacity: verticalOpacity }}
            className="pointer-events-none absolute inset-0 border-4 border-emerald-600/60 bg-emerald-600/5 z-30 will-change-[opacity]"
          />
        </>
      )}
    </motion.div>
  );
};

export default React.memo(DraggableCard);
