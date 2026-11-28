import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { Flip } from 'gsap/Flip';
import { ScrollToPlugin } from 'gsap/ScrollToPlugin';

// Register GSAP 3.13+ plugins once across the application.
gsap.registerPlugin(ScrollTrigger, SplitText, Flip, ScrollToPlugin);

gsap.defaults({
  ease: 'power3.out',
  duration: 0.8,
});

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export { gsap, ScrollTrigger, SplitText, Flip, ScrollToPlugin };
