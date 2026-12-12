"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import AOS from "aos";
import "aos/dist/aos.css";

let aosInitialized = false;

/**
 * Site-wide scroll reveal (AOS). Each `data-aos` element animates in only
 * once it is ~120px inside the screen, so visitors actually see every section
 * animate as they reach it — on every page, not just the homepage.
 */
export default function ScrollAnimations() {
  const pathname = usePathname();

  useEffect(() => {
    if (!aosInitialized) {
      AOS.init({
        duration: 800,
        easing: "ease-out-cubic",
        once: true,
        offset: 120,
        mirror: false,
        disable: () =>
          window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      });

      aosInitialized = true;
    }

    /* Re-scan after each page change so new sections are picked up. */
    const frame = requestAnimationFrame(() => AOS.refreshHard());

    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  return null;
}
