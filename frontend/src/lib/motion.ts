import { type Variants } from "motion/react";

export const EASING_DEFAULT = [0.22, 1, 0.36, 1] as const;

export const springGentle = {
  type: "spring",
  stiffness: 120,
  damping: 20,
  mass: 1,
} as const;

export const springSnappy = {
  type: "spring",
  stiffness: 260,
  damping: 25,
} as const;

export const springBouncy = {
  type: "spring",
  stiffness: 300,
  damping: 18,
} as const;

export const fadeIn: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      duration: 0.5,
      ease: EASING_DEFAULT,
    },
  },
};

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 24 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.6,
      ease: EASING_DEFAULT,
    },
  },
};

export const scaleIn: Variants = {
  hidden: { opacity: 0, scale: 0.95 },
  visible: {
    opacity: 1,
    scale: 1,
    transition: {
      duration: 0.5,
      ease: EASING_DEFAULT,
    },
  },
};

export const staggerContainer = (
  staggerChildren = 0.08,
  delayChildren = 0
): Variants => ({
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren,
      delayChildren,
    },
  },
});
