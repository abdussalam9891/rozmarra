With that in mind, these are the 3 additions that do the most:

1. CI pipeline + one end-to-end test (1 day). Highest value for the time.
A GitHub Actions workflow runs typecheck, lint, unit tests and the database tests on every push, plus one Playwright test on /demo ("type ₹70, pick Doodh, Save, it appears in History"). It gets a green ✅ badge on the README.

Why it matters: it shows you ship like a team member, not a solo hacker, and it closes the code-quality gap from the audit.
Resume line: "CI on GitHub Actions: 250+ unit tests, 150+ database tests for multi-family security rules, and a Playwright end-to-end test on every push."

2. Live sync between family phones (1–2 days).
When your mother adds ₹70 milk, the entry appears on your phone without refreshing, using Supabase Realtime limited by the same security rules.

Why it matters: live updates over websockets that still respect who can see what is a classic full-stack interview topic, and it's easy to show in a 10-second clip.
Resume line: "Real-time sync across family devices with Supabase Realtime, filtered by the same row-level security rules."

3. Type expenses in plain language with AI (2–3 days). Strongest talking point.
Type "doodh 70, sabzi 120, petrol 500" and the app fills in the categories and amounts. An LLM returns structured output, checked with Zod on the server, with a fallback to manual entry, a per-family rate limit and a cost cap. You review before saving.

Why it matters: it shows you can put AI into a real product safely: validated output, fallbacks, cost control. That's exactly what Forward Deployed Engineer roles test, if you're still aiming there.
Resume line: "Natural-language expense entry (Hinglish) using LLM structured output, with server-side validation, rate limiting and a manual fallback."

More important than any of the 3:

Real usage numbers. "Used daily by 2 families for 4 weeks, ~300 expenses logged" beats every feature above. You get it by not building for a few weeks.
A strong README: an architecture diagram, why Supabase and row-level security, the trade-offs you made (split bills without changing the database, a demo with no database writes), and a 60-second demo video. Interviewers read this before they open the code.
The /demo link at the top of your resume, so they can try it without logging in.
