import type { TweetData } from "../src/core/types";

let n = 0;
function tw(text: string, opts: Partial<TweetData> = {}): TweetData {
  n++;
  return {
    tweetId: String(1000 + n),
    handle: opts.handle ?? `user${n}`,
    text,
    isReply: opts.isReply ?? false,
  };
}

/** Posts that should score >= the medium flag threshold (60). */
export const SLOP: TweetData[] = [
  tw(
    "The future of AI isn't about replacing humans — it's about unlocking human potential.\n\nLet that sink in.\n\nWhat do you think? 👇",
  ),
  tw(
    "Most people don't realize this.\n\nAI is a game-changer for productivity:\n\n1. Automate the boring stuff\n2. Leverage your time\n3. Elevate your output\n\nRepost if you agree 🔁",
  ),
  tw(
    "I asked ChatGPT to build a business. What happened next will surprise you 🧵\n\n1. Day one: pick a niche\n2. Day two: build seamless funnels\n3. Day three: unlock passive income\n\nFollow for more insights!",
  ),
  tw(
    "Success isn't about talent.\n\nIt's about consistency.\n\n✅ Wake up early\n✅ Leverage deep work\n✅ Elevate your circle\n🔥 Repeat daily\n\nWho's with me?",
  ),
  tw(
    "Here's the thing: in today's fast-paced world, you need to delve into the rich tapestry of opportunities — not tomorrow, today.\n\nThis changes everything.",
  ),
  tw(
    "Stop scrolling.\n\nThis is a masterclass in personal branding:\n\n1. Post daily\n2. Engage authentically\n3. Harness the power of storytelling\n\nBookmark this 🔖",
  ),
  tw(
    "It's not about working harder, it's about working smarter.\n\nRead that again.\n\nDrop a 💯 if you agree.",
  ),
  tw(
    "Want to 10x your productivity? Here's why most people fail:\n\nThey don't leverage systems — they rely on motivation.\n\nMotivation fades. Systems are a game-changer.\n\nFollow me for more.",
  ),
  tw(
    "🚀 The AI revolution is here\n💡 Those who adapt will thrive\n📈 Those who don't will be left behind\n🔥 The possibilities are endless\n\n#AI #Innovation #Future #Tech #Growth #Mindset #Success",
  ),
  tw(
    "Nobody talks about this:\n\nYour network is your net worth.\n\n1. Give before you take\n2. Follow up relentlessly\n3. Add value effortlessly\n\nThoughts?",
  ),
  tw("Great insight! Thanks for sharing 💯", { isReply: true }),
  tw("So true. Well said 🙌", { isReply: true }),
  tw("This is the way. Underrated take honestly", { isReply: true }),
  tw(
    "Few understand this.\n\nMoney is not the goal — freedom is the goal.\n\nLet that sink in.\n\nRepost if this resonates.",
  ),
  tw(
    "In today's fast-paced digital landscape, brands must navigate the landscape of consumer expectations to unlock actionable insights and elevate engagement.\n\nWhat's your take?",
  ),
  tw(
    "A thread on why 99% of startups fail 🧵\n\n1. They build before validating\n2. They scale before product-market fit\n3. They hire before revenue\n\nSave this. You'll need it.",
  ),
  tw(
    "AI won't take your job.\n\nSomeone using AI will.\n\nRead that again.\n\nAgree? Let me know in the comments 👇",
  ),
  tw(
    "Just tried the new GPT model and it's mind-blowing — a total game-changer for content creators.\n\nThe best part? It's free.\n\nFollow for more AI tips 🚀",
  ),
  tw(
    "Hard truth:\n\nYour comfort zone is killing your dreams.\n\n✨ Discipline beats motivation\n✨ Consistency beats intensity\n✨ Action beats intention\n\nTag someone who needs this.",
  ),
  tw(
    "Why do 90% of traders lose money? The answer might surprise you.\n\nIt's not because they lack intelligence, but because they lack discipline.\n\nComment below if you want my free guide.",
  ),
];

/** Posts that should score below the medium borderline floor (40). */
export const LEGIT: TweetData[] = [
  tw("just spent 3 hours debugging and it was a missing semicolon. i hate everything"),
  tw(
    "TIL that SQLite has a strict mode now — tables created with STRICT actually enforce column types. Wish I'd known this two projects ago.",
  ),
  tw(
    "The new library opened downtown today. The architecture is gorgeous, they have a rooftop reading garden, and parking is free for the first two hours.",
  ),
  tw("my cat just knocked my coffee onto my keyboard and stared at me while doing it"),
  tw(
    "Breaking: City council votes 7-2 to approve the new transit plan. Construction on the light rail extension begins in March.",
  ),
  tw(
    "Honestly the ending of that show made no sense. Two seasons of buildup for THAT? The writers completely abandoned the heist plotline.",
  ),
  tw(
    "PSA for anyone upgrading to Node 22: the --watch flag no longer requires --experimental. Removed it from our npm scripts and everything still works.",
  ),
  tw(
    "We're hiring a senior backend engineer in Berlin. Postgres, Go, real ownership of systems that process payments for 40k merchants. DMs open.",
  ),
  tw("game 7 tonight. i have not been this nervous since the 2016 finals"),
  tw(
    "Fixed the flaky test: turns out the mock server was binding to a random port and the client cached the old one between retries. Race condition since 2022.",
  ),
  tw(
    "My grandmother's pierogi recipe, thread coming never because she made me swear not to share it. Sorry folks.",
  ),
  tw("ok the new Dune movie is 3 hours long but I would have watched 3 more"),
  tw(
    "Reminder that the CFP for PyCon closes Friday. First-time speakers welcome — happy to review anyone's proposal draft, just reply here.",
  ),
  tw("why does every hotel shower have a different confusing knob system. i just want warm water"),
  tw(
    "Shipped a fix for the memory leak in v2.4.1 — the WebSocket reconnect handler was holding references to closed connections. Upgrade when you can.",
  ),
  tw("no", { isReply: true }),
  tw("lmaooo this is exactly what happened to me last week", { isReply: true }),
  tw("Did you try setting PRAGMA journal_mode=WAL? Fixed the lock contention for us.", {
    isReply: true,
  }),
  tw(
    "The croissants at the place on 5th are better than anything I had in Paris and I will die on this hill.",
  ),
  tw(
    "Watching my kid learn to ride a bike and remembering how many times I fell. She's braver than I was.",
  ),
];
