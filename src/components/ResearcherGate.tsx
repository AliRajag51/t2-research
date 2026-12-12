"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";
import styles from "./ResearcherGate.module.css";

const STORAGE_KEY = "ascend-researcher-verified-v1";

/* Where "Leave site" sends a visitor who does not meet the terms. */
const EXIT_URL = "https://www.google.com/";

const ATTESTATIONS = [
  "I am 21 years of age or older.",
  "I am a qualified researcher purchasing for in-vitro laboratory research only. These compounds are not for human or veterinary use and not for consumption of any kind.",
] as const;

/* Background-free T2 vials, repeated across the twelve drifting slots. */
const VIAL_SOURCES = [
  "/prod-pngs/ghk.png",
  "/prod-pngs/glow.png",
  "/prod-pngs/klow.png",
  "/prod-pngs/bpc.png",
  "/prod-pngs/epita.png",
] as const;

/* Twelve vials across the width, each rising on its own sway angle and bob
   rhythm, popping in once all have loaded. */
const VIAL_LAYOUT = [
  { left: 3, size: 115, opacity: 0.92, duration: 28, delay: -2, drift: 9, tilt: 14, bob: "bobSlow" },
  { left: 12, size: 105, opacity: 0.9, duration: 26, delay: -16, drift: 8, tilt: -10, bob: "bobDelayed" },
  { left: 21, size: 115, opacity: 0.94, duration: 34, delay: -8, drift: 9, tilt: 9, bob: "bob" },
  { left: 30, size: 125, opacity: 0.95, duration: 38, delay: -22, drift: 8, tilt: 6, bob: "bobDelayed" },
  { left: 39, size: 110, opacity: 0.9, duration: 30, delay: -12, drift: 9, tilt: -13, bob: "bobSlow" },
  { left: 48, size: 115, opacity: 0.92, duration: 32, delay: -26, drift: 8, tilt: 10, bob: "bob" },
  { left: 57, size: 105, opacity: 0.86, duration: 30, delay: -19, drift: 8, tilt: -12, bob: "bobDelayed" },
  { left: 66, size: 100, opacity: 0.85, duration: 28, delay: -5, drift: 9, tilt: 11, bob: "bobSlow" },
  { left: 75, size: 110, opacity: 0.88, duration: 36, delay: -27, drift: 8, tilt: -8, bob: "bob" },
  { left: 84, size: 115, opacity: 0.9, duration: 40, delay: -10, drift: 8, tilt: 5, bob: "bobDelayed" },
  { left: 92, size: 105, opacity: 0.85, duration: 31, delay: -24, drift: 8, tilt: 14, bob: "bobSlow" },
  { left: 99, size: 105, opacity: 0.86, duration: 33, delay: -14, drift: 8, tilt: -11, bob: "bob" },
] as const;

type VialStyle = CSSProperties & { [property: `--${string}`]: string | number };

const FLOATING_VIALS = VIAL_LAYOUT.map((layout, index) => {
  const style: VialStyle = {
    left: `${layout.left}%`,
    "--vial-width": `clamp(${layout.size * 0.55 * 0.6}px, ${(layout.size / 14) * 0.6}vw, ${layout.size * 0.6}px)`,
    "--vial-duration": `${layout.duration}s`,
    "--vial-delay": `${layout.delay}s`,
    "--vial-opacity": layout.opacity,
    "--vial-drift": `${layout.drift}px`,
    "--vial-drift-negative": `${-layout.drift}px`,
    "--vial-tilt": `${layout.tilt}deg`,
    "--vial-tilt-negative": `${-layout.tilt}deg`,
    "--vial-pop-delay": `${index * 45}ms`,
    "--vial-rest-y": `${Math.round((-layout.delay / layout.duration) * 160)}vh`,
    "--vial-rest-tilt": `${layout.tilt / 2}deg`,
  };
  return {
    src: VIAL_SOURCES[index % VIAL_SOURCES.length]!,
    bob: layout.bob,
    style,
  };
});

function CheckIcon() {
  return (
    <svg
      aria-hidden="true"
      width="12"
      height="12"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

type ResearcherGateProps = {
  children: ReactNode;
};

type GatePhase = "checking" | "prompt" | "accepted";

export default function ResearcherGate({ children }: ResearcherGateProps) {
  const [phase, setPhase] = useState<GatePhase>("checking");
  const [checked, setChecked] = useState([false, false]);
  const [leaving, setLeaving] = useState(false);
  const [exiting, setExiting] = useState(false);
  const [vialsReady, setVialsReady] = useState(false);

  const firstChoiceRef = useRef<HTMLInputElement>(null);
  const exitTimerRef = useRef<number | undefined>(undefined);
  const acceptedNowRef = useRef(false);
  const loadedVialsRef = useRef(new Set<number>());

  const allConfirmed = checked.every(Boolean);
  const confirmedCount = checked.filter(Boolean).length;

  const markVialLoaded = useCallback((index: number) => {
    loadedVialsRef.current.add(index);
    if (loadedVialsRef.current.size === FLOATING_VIALS.length) {
      setVialsReady(true);
    }
  }, []);

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) === "accepted") {
        setPhase("accepted");
        return;
      }
    } catch {}

    setPhase("prompt");
  }, []);

  useEffect(() => {
    if (phase !== "prompt") return;

    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const frame = window.requestAnimationFrame(() =>
      firstChoiceRef.current?.focus({ preventScroll: true }),
    );

    return () => {
      window.cancelAnimationFrame(frame);
      if (exitTimerRef.current) window.clearTimeout(exitTimerRef.current);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== "accepted" || !acceptedNowRef.current) return;

    acceptedNowRef.current = false;

    window.dispatchEvent(new Event("researcher-gate:accepted"));
  }, [phase]);

  const finishAcceptance = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, "accepted");
    } catch {}

    acceptedNowRef.current = true;
    setPhase("accepted");
  }, []);

  const accept = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!allConfirmed || leaving) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finishAcceptance();
      return;
    }

    setLeaving(true);
    exitTimerRef.current = window.setTimeout(finishAcceptance, 520);
  };

  const setChoice = (index: number, value: boolean) => {
    setChecked((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? value : item)),
    );
  };

  const leaveSite = () => {
    setExiting(true);
    window.location.assign(EXIT_URL);
  };

  if (phase === "checking") {
    return (
      <div aria-hidden="true" className="fixed inset-0 z-[99999] bg-[#f2fbfe]" />
    );
  }

  if (phase === "accepted") {
    return <>{children}</>;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="verification-title"
      aria-describedby="verification-description"
      className={`${styles.gate} ${leaving ? styles.leaving : ""}`}
    >
      <div className={styles.stage}>
        <span className={styles.grid} aria-hidden="true" />
        <span className={styles.glow} aria-hidden="true" />

        {FLOATING_VIALS.map((vial, index) => (
          <span
            key={`${vial.src}-${index}`}
            aria-hidden="true"
            className={styles.vial}
            style={vial.style}
          >
            <span
              className={`${styles.vialReveal} ${vialsReady ? styles.vialRevealReady : ""}`}
            >
              <Image
                alt=""
                className={`${styles.vialImage} ${styles[vial.bob]}`}
                draggable={false}
                width={164}
                height={405}
                loading="eager"
                onLoad={() => markVialLoaded(index)}
                onError={() => markVialLoaded(index)}
                sizes="(max-width: 767px) 69px, (max-width: 1500px) 9vw, 125px"
                src={vial.src}
              />
            </span>
          </span>
        ))}

        <div className={styles.stack}>
          <Image
            className={styles.logo}
            src="/assets-t/t2-logo.png"
            alt="T2 Research Labs"
            width={508}
            height={332}
            priority
          />

          <form className={styles.card} onSubmit={accept}>
            <div className={styles.topline}>
              <span className={styles.badge}>
                <span />
                Research use only
              </span>
              <span className={styles.count} aria-live="polite">
                {confirmedCount} of 2 confirmed
              </span>
            </div>

            <h1 id="verification-title">
              <span className={styles.age}>21+</span> Verify before you{" "}
              <em>enter.</em>
            </h1>
            <p id="verification-description" className={styles.intro}>
              T2 Research Labs supplies research compounds for in-vitro
              laboratory use only. Confirm both statements to open the
              catalogue.
            </p>

            <div className={styles.choices}>
              {ATTESTATIONS.map((attestation, index) => (
                <label
                  className={checked[index] ? styles.choiceChecked : ""}
                  key={attestation}
                >
                  <input
                    ref={index === 0 ? firstChoiceRef : undefined}
                    className={styles.choiceInput}
                    type="checkbox"
                    checked={checked[index]}
                    onChange={(event) => setChoice(index, event.target.checked)}
                  />
                  <span className={styles.checkBox}>
                    <CheckIcon />
                  </span>
                  <span>{attestation}</span>
                </label>
              ))}
            </div>

            <button
              className={styles.enter}
              type="submit"
              disabled={!allConfirmed || leaving}
            >
              {leaving ? "Opening catalogue" : "Enter T2 Research Labs"}
              <span className="arrow" aria-hidden="true">
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M7 17 17 7M8 7h9v9" />
                </svg>
              </span>
            </button>

            <p className={styles.finePrint}>
              Not evaluated or approved by the FDA. Not a drug, food, dietary
              supplement or cosmetic. Supplied for laboratory research use only.
              Not for human consumption. By entering you accept our{" "}
              <Link href="/terms-and-conditions">Terms</Link> and{" "}
              <Link href="/privacy-policy">Privacy Policy</Link>.
            </p>

            <div className={styles.decline}>
              <span>Under 21 or not a researcher?</span>
              <button type="button" onClick={leaveSite} disabled={exiting}>
                {exiting ? "Leaving…" : "Leave site"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
