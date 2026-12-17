import { memo, ReactNode, useRef, useCallback } from "react";
import { motion, PanInfo, useDragControls } from "framer-motion";
import { cn } from "@/lib/utils";
import { useHapticFeedback } from "@/hooks/useHaptics";

type GestureDirection = "up" | "down" | "left" | "right";

interface GestureHandlerProps {
  children: ReactNode;
  className?: string;
  /** Callback for swipe gestures */
  onSwipe?: (direction: GestureDirection) => void;
  /** Callback for long press */
  onLongPress?: () => void;
  /** Callback for double tap */
  onDoubleTap?: () => void;
  /** Callback for pinch gesture; `scale` is relative to the start of the gesture (1 = unchanged) */
  onPinch?: (scale: number) => void;
  /** Called when the fingers leave the screen and the pinch gesture ends */
  onPinchEnd?: () => void;
  /** Minimum swipe distance to trigger */
  swipeThreshold?: number;
  /** Long press duration in ms */
  longPressDuration?: number;
  /** Enable haptic feedback */
  hapticEnabled?: boolean;
  /** Disable all gestures */
  disabled?: boolean;
}

type Ponto = { x: number; y: number };

const distancia = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * GestureHandler - Universal gesture handler for mobile
 */
export const GestureHandler = memo(function GestureHandler({
  children,
  className,
  onSwipe,
  onLongPress,
  onDoubleTap,
  onPinch,
  onPinchEnd,
  swipeThreshold = 50,
  longPressDuration = 500,
  hapticEnabled = true,
  disabled = false,
}: GestureHandlerProps) {
  const haptic = useHapticFeedback();
  const dragControls = useDragControls();

  const longPressTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastTap = useRef<number>(0);
  const isLongPressing = useRef(false);
  const ponteiros = useRef(new Map<number, Ponto>());
  const distanciaInicial = useRef<number | null>(null);
  const pinchAtivo = useRef(false);

  const triggerHaptic = useCallback((type: "selection" | "success" | "medium") => {
    if (hapticEnabled) {
      haptic.trigger(type);
    }
  }, [haptic, hapticEnabled]);

  const registrarPonteiro = useCallback((evento: React.PointerEvent) => {
    if (disabled || !onPinch) return;
    ponteiros.current.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
    if (ponteiros.current.size === 2) {
      const [a, b] = Array.from(ponteiros.current.values());
      const d = distancia(a, b);
      distanciaInicial.current = d > 0 ? d : null;
      pinchAtivo.current = true;
    }
  }, [disabled, onPinch]);

  const medirPinch = useCallback((evento: React.PointerEvent) => {
    if (disabled || !onPinch) return;
    if (!ponteiros.current.has(evento.pointerId)) return;
    ponteiros.current.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
    if (ponteiros.current.size < 2 || distanciaInicial.current === null) return;
    const [a, b] = Array.from(ponteiros.current.values());
    onPinch(distancia(a, b) / distanciaInicial.current);
  }, [disabled, onPinch]);

  const encerrarPinch = useCallback(() => {
    if (!pinchAtivo.current) return;
    pinchAtivo.current = false;
    distanciaInicial.current = null;
    onPinchEnd?.();
  }, [onPinchEnd]);

  const liberarPonteiro = useCallback((evento: React.PointerEvent) => {
    if (!ponteiros.current.delete(evento.pointerId)) return;
    if (ponteiros.current.size >= 2) return;
    encerrarPinch();
  }, [encerrarPinch]);

  const handlePointerDown = useCallback((evento: React.PointerEvent) => {
    registrarPonteiro(evento);

    if (disabled || !onLongPress) return;

    isLongPressing.current = false;
    longPressTimer.current = setTimeout(() => {
      isLongPressing.current = true;
      triggerHaptic("medium");
      onLongPress();
    }, longPressDuration);
  }, [disabled, onLongPress, longPressDuration, triggerHaptic, registrarPonteiro]);

  const handlePointerUp = useCallback((evento: React.PointerEvent) => {
    liberarPonteiro(evento);

    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = undefined;
    }

    if (disabled || isLongPressing.current) return;

    // Double tap detection
    if (onDoubleTap) {
      const now = Date.now();
      if (now - lastTap.current < 300) {
        triggerHaptic("selection");
        onDoubleTap();
        lastTap.current = 0;
      } else {
        lastTap.current = now;
      }
    }
  }, [disabled, onDoubleTap, triggerHaptic, liberarPonteiro]);

  const handlePointerCancel = useCallback(() => {
    clearTimeout(longPressTimer.current);
    longPressTimer.current = undefined;
    ponteiros.current.clear();
    encerrarPinch();
  }, [encerrarPinch]);

  const handleDragEnd = useCallback((_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (disabled || !onSwipe) return;

    const { offset, velocity } = info;
    const absX = Math.abs(offset.x);
    const absY = Math.abs(offset.y);

    // Need minimum distance or velocity to trigger
    const triggered =
      absX > swipeThreshold ||
      absY > swipeThreshold ||
      Math.abs(velocity.x) > 300 ||
      Math.abs(velocity.y) > 300;

    if (!triggered) return;

    let direction: GestureDirection;

    if (absX > absY) {
      direction = offset.x > 0 ? "right" : "left";
    } else {
      direction = offset.y > 0 ? "down" : "up";
    }

    triggerHaptic("selection");
    onSwipe(direction);
  }, [disabled, onSwipe, swipeThreshold, triggerHaptic]);

  if (disabled) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      className={cn("touch-pan-y", className)}
      // `pan-y` mantem a rolagem vertical e reserva o gesto de dois dedos para o pinch,
      // em vez de deixar o navegador dar zoom na pagina inteira.
      style={onPinch ? { touchAction: "pan-y" } : undefined}
      drag={onSwipe ? true : false}
      dragConstraints={{ top: 0, bottom: 0, left: 0, right: 0 }}
      dragElastic={0.1}
      dragControls={dragControls}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerMove={medirPinch}
      onPointerLeave={liberarPonteiro}
      onPointerCancel={handlePointerCancel}
      onDragEnd={handleDragEnd}
    >
      {children}
    </motion.div>
  );
});

// Specialized gesture hooks
export function useSwipeBack(onBack: () => void, threshold = 50) {
  const handleSwipe = useCallback((direction: GestureDirection) => {
    if (direction === "right") {
      onBack();
    }
  }, [onBack]);
  
  return { onSwipe: handleSwipe, swipeThreshold: threshold };
}
