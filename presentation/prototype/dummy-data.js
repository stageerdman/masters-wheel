/* =====================================================================
   DUMMY DATA: everything the prototype shows. Edit freely, then run
   `node presentation/prototype/build.mjs` (or edit this block straight
   inside masters-wheel-prototype.html and reload).
   All people, companies, calls and numbers below are invented.

   calls[].state: "closed" | "failed" | "postponed" | "notQualified" | null (open)
   transcript lines: [seconds, speaker, text]  ("You" = the salesperson)
   scorecard ratings: 1 poor, 2 good, 3 great, 4 outstanding
   victoryWall types: great-question, objection-handled, strong-close,
     rapport, value-made-clear, active-listening, next-step-locked
   ===================================================================== */
window.PROTOTYPE_DATA = {
  space: { name: "Sales", icon: "compass" },
  business: "B2B onboarding software for fast-growing teams.",
  criteria: [
    { id: "opening", name: "Opening", prompt: "Opens with the client's world." },
    { id: "discovery", name: "Discovery", prompt: "Finds the real problem and its cost." },
    { id: "value", name: "Value", prompt: "Makes the value concrete in the client's terms." },
    { id: "objection", name: "Objection handling", prompt: "Resolves objections when they appear." },
    { id: "close", name: "Close", prompt: "Ends with a booked next step." },
  ],

  calls: [
    {
      title: "Marta Kovac — Discovery call",
      date: "2026-12-01",
      state: null,
      amount: 12000,
      currency: "EUR",
      reviewed: false,
      transcript: [
        [4, "You", "Marta, thanks for making the time. How is the team settling into the new office?"],
        [11, "Marta Kovac", "Honestly? Chaos, but good chaos. We doubled in a year."],
        [17, "You", "Doubled. So what broke first when you grew that fast?"],
        [22, "Marta Kovac", "Onboarding. New people take three months to be useful."],
        [29, "You", "And if nothing changes by March, what does that cost your team?"],
        [36, "Marta Kovac", "I've never put a number on it. Probably two hires' worth of time."],
        [52, "You", "Two hires. What would you do with that time back?"],
        [58, "Marta Kovac", "Ship the mobile app we keep pushing to next quarter."],
        [890, "Marta Kovac", "The price is higher than I expected, to be fair."],
        [897, "You", "Fair. You said onboarding costs you two hires. Put the price next to that."],
        [905, "Marta Kovac", "Put that way, it's cheaper than waiting."],
        [2290, "You", "Great talking, Marta. I'll send over the summary."],
      ],
      scorecard: {
        summary: "",
        items: [
          { criterion: "opening", rating: 3, reasoning: "You opened with her world, the new office, before any pitch.", at: [4] },
          { criterion: "discovery", rating: 3, reasoning: "Marta put her own number on the cost of waiting.", at: [29] },
          { criterion: "value", rating: 2, reasoning: "The value stayed general until the price came up.", at: [52] },
          { criterion: "objection", rating: 4, reasoning: "You put the price next to the hires she had already named.", at: [897] },
          { criterion: "close", rating: 1, reasoning: "The call ended without a booked next step.", at: [2290] },
        ],
      },
      victoryWall: [
        { type: "rapport", quote: "How is the team settling into the new office?", at: 4, why: "You started in her world, so she opened up straight away." },
        { type: "great-question", quote: "And if nothing changes by March, what does that cost your team?", at: 29, why: "She named the cost herself: two hires' worth of time." },
        { type: "objection-handled", quote: "You said onboarding costs you two hires. Put the price next to that.", at: 897, why: "You answered the price with her own number, not a discount." },
      ],
      questions: [
        { q: "What broke first when you grew that fast?", a: "Onboarding: new people take three months to be useful.", at: 17 },
        { q: "What does it cost if nothing changes by March?", a: "About two hires' worth of time.", at: 29 },
        { q: "What would you do with that time back?", a: "Ship the delayed mobile app.", at: 52 },
      ],
      clientCard: {
        problem: "New hires take three months to become productive.",
        avoiding: "Losing two hires' worth of time while the team keeps growing.",
        whyNow: "The team doubled in a year and more hires start in January.",
        ifNotResolved: "The mobile app slips another quarter.",
        whyNotYet: "No one has owned onboarding since the move.",
        offered: "Annual plan for 40 seats, 12,000 EUR.",
        nextStep: "None booked yet: send the summary and propose a date.",
      },
    },
    {
      title: "Jonas Weber — Intro call",
      date: "2026-11-30",
      state: "postponed",
      amount: 9000,
      currency: "EUR",
      reviewed: true,
      transcript: [
        [3, "You", "Thanks for joining today, Jonas."],
        [9, "Jonas Weber", "Sure. I only have twenty minutes, though."],
        [15, "You", "Then let's use them well. What made you take this call?"],
      ],
      victoryWall: [
        { type: "active-listening", quote: "Then let's use them well.", at: 15, why: "You respected his time and kept control of the call." },
      ],
    },
    { title: "Northwind Logistics — Demo", date: "2026-11-27", state: "closed", amount: 8400, currency: "EUR", reviewed: true },
    { title: "Elena Varga — Renewal", date: "2026-11-26", state: "closed", amount: 5200, currency: "EUR", reviewed: true },
    { title: "Tomas Hruby — Pricing call", date: "2026-11-24", state: "failed", amount: 4500, currency: "EUR", reviewed: true },
    { title: "Brightline Studio — Discovery", date: "2026-11-23", state: "notQualified", reviewed: true },
  ],

  // Second chance: a roleplay drill in the Training Room, cut from a real call.
  drill: {
    name: "Close drill — Marta Kovac",
    from: "From Marta Kovac — Discovery call",
    objective: "Book the next step before the call ends.",
    persona: "Marta Kovac",
    lines: [
      ["persona", "Honestly, the price is still the problem."],
      ["user", "Fair. You said onboarding costs you two hires. Put the price next to that."],
      ["persona", "Put that way, it's cheaper than waiting."],
    ],
    // What the persona answers, in order, when you type a line.
    replies: [
      "Thursday could work. What would we cover?",
      "Fine. Thursday, 10 am. Send the invite.",
      "Anything else you need from me before then?",
    ],
  },

  coach: {
    name: "Coach",
    description: "Reviews your calls and names the next thing to practise.",
    instructions: "You are a sales coach.",
    // What the Coach answers, in order, when you send a message.
    replies: [
      "Tie the date to her own number. She said waiting costs two hires, so a date is help, not pressure.\n\n*Your line: \"Shall we lock Thursday, so March doesn't cost you those two hires?\"*",
      "Your discovery is strong: you got Marta to name her own cost. The gap is the close. Run the Close drill once more today.",
      "Keep it short. Name her number, then ask for the date.",
    ],
  },

  chats: [
    {
      title: "Before Jonas",
      messages: [
        ["user", "Am I ready for Jonas?"],
        ["assistant", "Ask for the date before he asks for a discount.\n\n*Your line: \"Thursday or Friday?\"*"],
      ],
    },
  ],
};
