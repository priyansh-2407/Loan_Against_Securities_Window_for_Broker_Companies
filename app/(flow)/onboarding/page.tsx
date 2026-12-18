"use client";
/**
 * F1 Onboarding and guidance.
 * Research: 80% want process guidance, people believe it needs paperwork, and only
 * 27% understood what a 20% fall does to the loan (Q8). So: "no documents" first,
 * a 4-step walkthrough with a video slot, then the same Q8 question with feedback.
 * Skippers still get the question, so we can compare understanding (F9).
 */
import {
  Check,
  CircleCheck,
  FileX2,
  Gauge,
  Landmark,
  ListChecks,
  MessageSquareLock,
  ShieldCheck,
  TrendingDown,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/las/Button";
import { FlowBar, HelpCallButton } from "@/components/las/Chrome";
import { Hydrated } from "@/components/las/Providers";
import { VideoSlot } from "@/components/las/VideoSlot";
import { useT, type Key } from "@/lib/i18n";
import { type CheckAnswer, useApp } from "@/lib/state/store";

type Phase = "intro" | "steps" | "check";

const STEPS = [
  { Icon: Gauge, title: "ob.step1.title", body: "ob.step1.body" },
  { Icon: ListChecks, title: "ob.step2.title", body: "ob.step2.body" },
  { Icon: MessageSquareLock, title: "ob.step3.title", body: "ob.step3.body" },
  { Icon: Landmark, title: "ob.step4.title", body: "ob.step4.body" },
] as const satisfies readonly { title: Key; body: Key; Icon: unknown }[];

// Same four options, same order, as research question Q8.
const OPTIONS: CheckAnswer[] = ["fixed", "dont_know", "add_or_sell", "lender_takes_all"];
const CORRECT: CheckAnswer = "add_or_sell";

export default function Onboarding() {
  const [phase, setPhase] = useState<Phase>("intro");
  const router = useRouter();
  const t = useT();
  const progress = { intro: 1 / 3, steps: 2 / 3, check: 1 }[phase];

  const back = () => {
    if (phase === "check") setPhase("steps");
    else if (phase === "steps") setPhase("intro");
    else router.back();
  };

  return (
    <>
      <FlowBar onBack={back} progress={progress} progressLabel={t("ob.steps.title")} />
      <main className="flex flex-1 flex-col">
        <Hydrated>
          {phase === "intro" && <Intro onNext={() => setPhase("steps")} onSkip={() => setPhase("check")} />}
          {phase === "steps" && <Steps onNext={() => setPhase("check")} />}
          {phase === "check" && <CheckQuestion />}
        </Hydrated>
      </main>
    </>
  );
}

/** Pins the primary action to the bottom, above the safe area, with the help button under it. */
function Footer({ children, screen }: { children: React.ReactNode; screen: string }) {
  return (
    <div className="sticky bottom-0 mt-auto flex flex-col gap-2 bg-gradient-to-t from-bg from-70% to-bg/0 px-5 pb-[calc(12px+var(--safe-bottom))] pt-6">
      {children}
      <HelpCallButton screen={screen} />
    </div>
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
        <span className="grid size-14 place-items-center rounded-2xl bg-primary-tint text-primary">
          <FileX2 aria-hidden size={28} strokeWidth={1.75} />
        </span>
        <p className="text-[15px] font-medium text-primary">{t("ob.intro.eyebrow")}</p>
        <h1 className="text-balance text-[32px] font-semibold leading-[1.15] tracking-tight">{t("ob.intro.title")}</h1>
        <p className="text-[17px] text-ink-muted">{t("ob.intro.body")}</p>
        <ul className="mt-2 flex flex-col gap-3">
          {points.map(({ key, Icon }) => (
            <li key={key} className="flex items-start gap-3 text-[16px]">
              <Icon aria-hidden size={22} strokeWidth={1.75} className="mt-0.5 shrink-0 text-safe" />
              {t(key)}
            </li>
          ))}
        </ul>
      </div>
      <Footer screen="onboarding_intro">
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
      </Footer>
    </div>
  );
}

function Steps({ onNext }: { onNext: () => void }) {
  const t = useT();
  const finishTutorial = useApp((s) => s.finishTutorial);

  return (
    <div key="steps" className="enter flex flex-1 flex-col">
      <div className="flex flex-col gap-5 px-5 pt-4">
        <h1 className="text-balance text-[24px] font-semibold leading-tight">{t("ob.steps.title")}</h1>
        <VideoSlot label={t("ob.video.label")} duration={t("ob.video.duration")} soonMessage={t("ob.video.soon")} />
        {/* Vertical timeline: the whole process at a glance, so it feels short and knowable. */}
        <ol className="flex flex-col">
          {STEPS.map(({ Icon, title, body }, i) => (
            <li key={title} className="relative flex gap-4 pb-5 last:pb-0">
              {i < STEPS.length - 1 && (
                <span aria-hidden className="absolute left-[21px] top-12 bottom-1 w-0.5 rounded-full bg-border" />
              )}
              <span className="relative grid size-11 shrink-0 place-items-center rounded-full border border-border bg-card text-primary">
                <Icon aria-hidden size={20} strokeWidth={1.75} />
              </span>
              <div className="min-w-0 pt-0.5">
                <p className="text-[13px] font-medium text-ink-muted">{t("ob.step", { n: i + 1 })}</p>
                <h2 className="text-[17px] font-semibold">{t(title)}</h2>
                <p className="mt-0.5 text-[15px] text-ink-muted">{t(body)}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <Footer screen="onboarding_steps">
        <Button
          onClick={() => {
            finishTutorial("completed");
            onNext();
          }}
        >
          {t("common.continue")}
        </Button>
      </Footer>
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
        <p className="text-[15px] font-medium text-primary">{t("ob.check.eyebrow")}</p>
        <h1 id="check-q" className="text-balance text-[24px] font-semibold leading-tight">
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
                className={`pressable flex min-h-14 items-center gap-3 rounded-xl border px-4 py-3 text-left text-[16px] disabled:cursor-default ${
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
            <p className={`text-[17px] font-semibold ${right ? "text-safe" : "text-ink"}`}>
              {right ? t("ob.check.right") : t("ob.check.notQuite")}
            </p>
            <ol className="mt-2 flex flex-col gap-2 text-[15px]">
              {(["ob.check.explain1", "ob.check.explain2", "ob.check.explain3"] as const).map((k, i) => (
                <li key={k} className="flex gap-2.5">
                  <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-surface-muted text-[13px] font-medium">
                    {i + 1}
                  </span>
                  <span>{t(k)}</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 flex items-start gap-2 text-[15px] text-safe">
              <ShieldCheck aria-hidden size={18} className="mt-0.5 shrink-0" />
              {t("ob.check.reassure")}
            </p>
          </section>
        )}
      </div>

      <Footer screen="onboarding_check">
        {answer ? (
          <Button onClick={goToLimit}>{t("ob.check.cta")}</Button>
        ) : (
          <Button variant="ghost" onClick={goToLimit}>
            {t("ob.check.skip")}
          </Button>
        )}
      </Footer>
    </div>
  );
}
