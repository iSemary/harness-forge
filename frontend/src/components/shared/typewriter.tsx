"use client";

import * as React from "react";
import { useReducedMotion } from "motion/react";

interface TypewriterProps {
  text: string;
  speed?: number;
  delay?: number;
  loop?: boolean;
  className?: string;
  cursor?: boolean;
}

export function Typewriter({
  text,
  speed = 35,
  delay = 500,
  loop = true,
  className,
  cursor = true,
}: TypewriterProps) {
  const shouldReduceMotion = useReducedMotion();
  const [displayedText, setDisplayedText] = React.useState(shouldReduceMotion ? text : "");
  const [isTyping, setIsTyping] = React.useState(true);

  React.useEffect(() => {
    if (shouldReduceMotion) {
      setDisplayedText(text);
      return;
    }

    let timeoutId: NodeJS.Timeout;
    let currentIndex = 0;
    let isDeleting = false;

    const startTyping = () => {
      timeoutId = setTimeout(() => {
        const intervalId = setInterval(() => {
          if (!isDeleting) {
            if (currentIndex < text.length) {
              setDisplayedText(text.slice(0, currentIndex + 1));
              currentIndex++;
            } else {
              clearInterval(intervalId);
              if (loop) {
                timeoutId = setTimeout(() => {
                  isDeleting = true;
                  startTyping();
                }, 3000);
              }
            }
          } else {
            if (currentIndex > 0) {
              setDisplayedText(text.slice(0, currentIndex - 1));
              currentIndex--;
            } else {
              clearInterval(intervalId);
              isDeleting = false;
              timeoutId = setTimeout(() => {
                startTyping();
              }, 600);
            }
          }
        }, isDeleting ? speed / 2 : speed);
      }, delay);
    };

    startTyping();

    return () => {
      clearTimeout(timeoutId);
    };
  }, [text, speed, delay, loop, shouldReduceMotion]);

  return (
    <span className={className}>
      {displayedText}
      {cursor && (
        <span className="inline-block w-1.5 h-3.5 ml-0.5 align-middle bg-primary animate-pulse" />
      )}
    </span>
  );
}
