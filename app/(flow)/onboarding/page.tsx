"use client";
/**
 * F1 Onboarding and guidance.
 * Research: 80% want process guidance, people believe it needs paperwork, and only
 * 27% understood what a 20% fall does to the loan (Q8). So: "no documents" first,
 * four animated scenes (one idea per screen) with a video slot, then the same Q8 question with feedback.
 * Skippers still get the question, so we can compare understanding (F9).
 */
import {
  Check,
  CircleCheck,
  ShieldCheck,
  TrendingDown,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { GuideScene, PlantArt } from "@/components/las/Art";
import { Button } from "@/components/las/Button";
import { FlowBar, StickyFooter } from "@/components/las/Chrome";
import { FreshFlow } from "@/components/las/FreshFlow";
import { Hydrated } from "@/components/las/Providers";
import { VideoSlot } from "@/components/las/VideoSlot";
import { useT, type Key } from "@/lib/i18n";
import { type CheckAnswer, useApp } from "@/lib/state/store";

type Phase = "intro" | "steps" | "check";

const STEPS = [
  { title: "ob.step1.title", body: "ob.step1.body" },
  { title: "ob.step2.title", body: "ob.step2.body" },
  { title: "ob.step3.title", body: "ob.step3.body" },
  { title: "ob.step4.title", body: "ob.step4.body" },
] as const satisfies readonly { title: Key; body: Key }[];

// Same four options, same order, as research question Q8.
const OPTIONS: CheckAnswer[] = ["fixed", "dont_know", "add_or_sell", "lender_takes_all"];
const CORRECT: CheckAnswer = "add_or_sell";

export default function OnboardingPage() {
  return (
    <FreshFlow>
      <Onboarding />
    </FreshFlow>
  );
}

function Onboarding() {
  const [phase, setPhase] = useState<Phase>("intro");
  const [step, setStep] = useState(0);
  const router = useRouter();
  const t = useT();
  const progress = { intro: 1 / 6, steps: (step + 2) / 6, check: 1 }[phase];

  const back = () => {
    if (phase === "check") setPhase("steps");
    else if (phase === "steps" && step > 0) setStep(step - 1);
    else if (phase === "steps") setPhase("intro");
    else router.back();
  };

  return (
    <>
      <FlowBar onBack={back} progress={progress} progressLabel={t("ob.steps.title")} />
      <main className="flex flex-1 flex-col">
        <Hydrated>
          {phase === "intro" && <Intro onNext={() => setPhase("steps")} onSkip={() => setPhase("check")} />}
          {phase === "steps" && <Steps step={step} setStep={setStep} onNext={() => setPhase("check")} />}
          {phase === "check" && <CheckQuestion />}
        </Hydrated>
      </main>
    </>
  );
}

function Intro({ onNext, onSkip }: { onNext: () => void; onSkip: () => void }) {
  const t = useT();
  const track = useApp((s) => s.track);
  const finishTutorial = useApp((s) => s.finishTutorial);
  const points: { key: Key; Icon: typeof ShieldCheck }[] = [
    { key: "ob.intro.point1", Icon: ShieldCheck },
    { key: "ob.intro.point2", Icon: CircleCheck },
    { key: "ob.intro.point3", Icon: TrendingDown },
  ];

  return (
    <div key="intro" className="enter flex flex-1 flex-col">
      <div className="flex flex-col gap-4 px-5 pt-4">
        <PlantArt className="mx-auto w-full max-w-64" />
        <p className="text-[0.9375rem] font-medium text-primary">{t("ob.intro.eyebrow")}</p>
        <h1 className="text-balance text-[2rem] font-semibold leading-[1.15] tracking-tight">{t("ob.intro.title")}</h1>
        <p className="text-[1.0625rem] text-ink-muted">{t("ob.intro.body")}</p>
        <ul className="mt-2 flex flex-col gap-3">
          {points.map(({ key, Icon }) => (
            <li key={key} className="flex items-start gap-3 text-[1rem]">
              <Icon aria-hidden size={22} strokeWidth={1.75} className="mt-0.5 shrink-0 text-safe" />
              {t(key)}
            </li>
          ))}
        </ul>
      </div>
      <StickyFooter screen="onboarding_intro">
        <Button
          onClick={() => {
            track("tutorial_started");
            onNext();
          }}
        >
          {t("ob.intro.cta")}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            finishTutorial("skipped");
            onSkip();
          }}
        >
          {t("ob.intro.skip")}
        </Button>
      </StickyFooter>
    </div>
  );
}

/** One idea per screen: an animated scene, one line of text, one button. Back steps through them. */
function Steps({ step, setStep, onNext }: { step: number; setStep: (n: number) => void; onNext: () => void }) {
  const t = useT();
  const finishTutorial = useApp((s) => s.finishTutorial);
  const last = step === STEPS.length - 1;
  const { title, body } = STEPS[step];

  return (
    <div key="steps" className="enter flex flex-1 flex-col">
      <div className="flex flex-col gap-5 px-5 pt-3">
        <p className="text-balance text-[0.9375rem] font-medium text-primary">{t("ob.steps.title")}</p>
        {/* Remount per step so each scene plays from the start. */}
        <div key={step} className="enter flex flex-col gap-5">
          <GuideScene step={step} />
          <div aria-live="polite" className="text-center">
            <p className="text-[0.875rem] font-medium text-ink-muted">{t("ob.step", { n: step + 1 })}</p>
            <h1 className="mt-1 text-balance text-[1.5rem] font-semibold leading-tight">{t(title)}</h1>
            <p className="mx-auto mt-2 max-w-80 text-pretty text-[1.0625rem] text-ink-muted">{t(body)}</p>
          </div>
        </div>
        <div className="flex justify-center">
          {STEPS.map((x, i) => (
            <button
              key={x.title}
              type="button"
              aria-label={t("ob.step", { n: i + 1 })}
              aria-current={i === step ? "step" : undefined}
              onClick={() => setStep(i)}
              className="grid size-11 place-items-center"
            >
              <span className={`h-2.5 rounded-full ${i === step ? "w-7 bg-primary" : "w-2.5 bg-ink-muted/40"}`} />
            </button>
          ))}
        </div>
        <VideoSlot label={t("ob.video.label")} duration={t("ob.video.duration")} soonMessage={t("ob.video.soon")} />
      </div>
      <StickyFooter screen={`onboarding_step_${step + 1}`}>
        <Button
          onClick={() => {
            if (!last) return setStep(step + 1);
            finishTutorial("completed");
            onNext();
          }}
        >
          {t(last ? "common.continue" : "common.next")}
        </Button>
      </StickyFooter>
    </div>
  );
}

function CheckQuestion() {
  const t = useT();
  const router = useRouter();
  const answerCheck = useApp((s) => s.answerCheck);
  const track = useApp((s) => s.track);
  const [answer, setAnswer] = useState<CheckAnswer | null>(null);
  const right = answer === CORRECT;

  const goToLimit = () => {
    track("borrow_tapped", { from: "onboarding" });
    router.push("/eligibility");
  };

  return (
    <div key="check" className="enter flex flex-1 flex-col">
      <div className="flex flex-col gap-4 px-5 pt-4">
        <p className="text-[0.9375rem] font-medium text-primary">{t("ob.check.eyebrow")}</p>
        <h1 id="check-q" className="text-balance text-[1.5rem] font-semibold leading-tight">
          {t("ob.check.title")}
        </h1>

        <div role="radiogroup" aria-labelledby="check-q" className="flex flex-col gap-2.5">
          {OPTIONS.map((opt) => {
            const chosen = answer === opt;
            const isCorrect = opt === CORRECT;
            // After answering: the right option turns green; a wrong pick turns red. Text + icon carry the meaning too.
            const state = !answer ? "idle" : isCorrect ? "correct" : chosen ? "wrong" : "muted";
            return (
              <button
                key={opt}
                type="button"
                role="radio"
                aria-checked={chosen}
                disabled={!!answer}
                onClick={() => {
                  setAnswer(opt);
                  answerCheck(opt);
                }}
                className={`pressable flex min-h-14 items-center gap-3 rounded-xl border px-4 py-3 text-left text-[1rem] disabled:cursor-default ${
                  {
                    idle: "border-border bg-card active:bg-surface-muted",
                    correct: "border-safe bg-safe-tint text-ink",
                    wrong: "border-risk bg-risk-tint text-ink",
                    muted: "border-border bg-card text-ink-muted",
                  }[state]
                }`}
              >
                <span className="flex-1">{t(`ob.check.${opt}` as Key)}</span>
                {state === "correct" && <Check aria-label={t("ob.check.right")} size={20} className="shrink-0 text-safe" />}
                {state === "wrong" && <X aria-hidden size={20} className="shrink-0 text-risk" />}
              </button>
            );
          })}
        </div>

        {answer && (
          <section aria-live="polite" className="enter rounded-2xl border border-border bg-card p-4">
            <p className={`text-[1.0625rem] font-semibold ${right ? "text-safe" : "text-ink"}`}>
              {right ? t("ob.check.right") : t("ob.check.notQuite")}
            </p>
            <ol className="mt-2 flex flex-col gap-2 text-[0.9375rem]">
              {(["ob.check.explain1", "ob.check.explain2", "ob.check.explain3"] as const).map((k, i) => (
                <li key={k} className="flex gap-2.5">
                  <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-surface-muted text-[0.8125rem] font-medium">
                    {i + 1}
                  </span>
                  <span>{t(k)}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 flex items-start gap-2 text-[0.9375rem] text-safe">
              <ShieldCheck aria-hidden size={18} className="mt-0.5 shrink-0" />
              {t("ob.check.reassure")}
            </p>
          </section>
        )}
      </div>

      <StickyFooter screen="onboarding_check">
        {answer ? (
          <Button onClick={goToLimit}>{t("ob.check.cta")}</Button>
        ) : (
          <Button variant="ghost" onClick={goToLimit}>
            {t("ob.check.skip")}
          </Button>
        )}
      </StickyFooter>
    </div>
  );
}
