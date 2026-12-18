/** English strings. Hindi lives in hi.ts with the same keys. `{x}` is filled at runtime. */
export const en = {
  // Shell
  "nav.portfolio": "Portfolio",
  "nav.loan": "Loan",
  "nav.more": "More",
  "footer.prototype": "Prototype · simulated lender · not investment advice",
  "lang.switch": "हिंदी",
  "lang.switchLabel": "Switch to Hindi",
  "common.back": "Back",
  "common.next": "Next",
  "common.skip": "Skip",
  "common.close": "Close",
  "common.continue": "Continue",

  // Help
  "help.cta": "Need help? Request a call",
  "help.toast": "Call requested. We'll ring you within 10 minutes.",
  "help.toastSub": "Demo: no real call is made.",

  // Home
  "home.greeting": "Hello, Demo investor",
  "home.value": "Portfolio value",
  "home.holdings": "Your holdings",
  "home.units": "{units} units",
  "home.unit": "{units} unit",
  "home.notEligibleNote": "Not eligible for a loan",
  "home.empty.title": "No holdings yet",
  "home.empty.body": "Funds and shares you buy show up here, with how much you could borrow against them.",
  "home.offer.eyebrow": "Need cash for an emergency?",
  "home.offer.title": "Borrow up to {limit} without selling",
  "home.offer.body": "Your investments stay invested. You pay interest only on what you use.",
  "home.offer.cta": "See how it works",
  "home.offer.ctaReturning": "Check my limit",
  "home.notEligible": "Not eligible",

  // Onboarding: intro
  "ob.intro.eyebrow": "Loan against your investments",
  "ob.intro.title": "No documents to upload",
  "ob.intro.body": "Just your PAN, an OTP and your bank account. It takes a few taps.",
  "ob.intro.point1": "Keep your funds and shares invested",
  "ob.intro.point2": "Pay interest only on what you use",
  "ob.intro.point3": "We warn you early if markets fall",
  "ob.intro.cta": "Show me how",
  "ob.intro.skip": "I've done this before",

  // Onboarding: walkthrough
  "ob.steps.title": "How to get a loan in a few taps",
  "ob.step": "Step {n} of 4",
  "ob.step1.title": "Check your limit",
  "ob.step1.body": "We show how much you can borrow against each fund or share. Nothing is pledged yet.",
  "ob.step2.title": "Pick what to pledge",
  "ob.step2.body": "Choose the holdings to pledge. Keep some aside as a reserve for bad days.",
  "ob.step3.title": "Confirm with an OTP",
  "ob.step3.body": "One OTP on your phone confirms the pledge. Your holdings stay in your name.",
  "ob.step4.title": "Money in your bank",
  "ob.step4.body": "Take only what you need, when you need it. Repay any time, no penalty.",
  "ob.video.label": "Watch: how it works",
  "ob.video.duration": "1 min",
  "ob.video.soon": "Video coming soon. The steps above cover everything.",

  // Onboarding: check question (research Q8)
  "ob.check.eyebrow": "Quick check",
  "ob.check.title": "If your investments fall 20%, what might happen to your loan?",
  "ob.check.fixed": "Nothing, the loan is fixed",
  "ob.check.dont_know": "I don't know",
  "ob.check.add_or_sell": "I may need to add money, or some units get sold",
  "ob.check.lender_takes_all": "The lender takes all my investments",
  "ob.check.right": "That's right",
  "ob.check.notQuite": "Not quite. Here's what happens",
  "ob.check.explain1": "When markets fall, your limit falls with them.",
  "ob.check.explain2":
    "If your loan becomes bigger than your limit, you get 7 days to pledge more or repay a part.",
  "ob.check.explain3": "If you don't, the lender sells only enough units to cover the gap, in the order you choose.",
  "ob.check.reassure": "We'll warn you well before this happens, and show the fix.",
  "ob.check.cta": "Check my limit",
  "ob.check.skip": "Skip question",

  // Placeholders for flows not built yet
  "soon.title": "Coming in the next step",
  "soon.body": "This part of the prototype is being built.",

  // Loan tab (empty)
  "loan.empty.title": "No loan yet",
  "loan.empty.body": "Pledge some holdings to get a limit. You pay nothing until you withdraw.",
  "loan.empty.cta": "Check my limit",

  // More tab
  "more.title": "More",
  "more.language": "Language",
  "more.howItWorks": "How this works",
  "more.demo": "Demo controls",
  "more.reset": "Reset demo",
  "more.resetDone": "Demo reset. Start again from the portfolio.",
  "more.about":
    "This is a prototype with a simulated lender. No real money, KYC, OTP or bank transfer, and nothing here is investment advice.",
};

export type Key = keyof typeof en;
