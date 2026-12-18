# First X

Win the first conversation.

First X is a local sales-development workspace. The agent researches one account, ranks likely buyers, and prepares a gift and a note. You approve the prospect, the interests, the budget, and the message. Nothing is sent or purchased automatically.

## Install

```bash
git clone https://github.com/div8k/first-x.git
cd first-x
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Add your own Groq and Tavily keys to `.env.local`, then stop the app and run `npm run dev` again. The server only reads keys at startup. That file stays on your machine and is not committed. In Settings, **Check keys** asks each provider whether the key is accepted.

Then:

1. Open **My Product**, describe what you sell, and confirm the strategy.
2. Open **New Research** and enter one real company.
3. Approve one person, then the public interests you trust.
4. Generate a concept and a note. You send it yourself.

The SQLite database is created at `data/firstx.sqlite` on first launch. There is no sample company and no sample person.

## Environment

```
GROQ_API_KEY=
TAVILY_API_KEY=
GROQ_MODEL=llama-3.3-70b-versatile
```

If a key is missing, the action stops. The app does not fill the gap with invented research.

| Mode | What it uses |
| --- | --- |
| Live | Groq and Tavily. Facts need a retrieved source. Unknown stays unknown. |
| Assisted | Groq plus notes you paste. No web search. |

With both keys the workspace starts in Live. With only a Groq key it starts in Assisted. The mode is shown at the bottom of the sidebar. Switch it in Settings. **Delete all local data** clears the research tables.

## Groq

1. Create a key at [console.groq.com](https://console.groq.com).
2. Put it in `.env.local` as `GROQ_API_KEY`.
3. Leave `GROQ_MODEL=llama-3.3-70b-versatile`, or pick another model in Settings if that one is unavailable.

Keys are read only in server code.

## Tavily

1. Create a key at [tavily.com](https://tavily.com).
2. Put it in `.env.local` as `TAVILY_API_KEY`.

Searches are basic, cached in SQLite for seven days, and counted against the daily cap in Settings (default 40). A 429 is retried once. Purchasing links are fetched only when you click **Find purchasing options**. Prices that are not in the result are shown as “Check merchant”.

## Scripts

```bash
npm run dev
npm run lint
npm test
npm run build
```

## Architecture

- Next.js App Router, React, TypeScript, Tailwind, and a small shadcn-style component set (Radix, class-variance-authority).
- Drizzle ORM on a local SQLite file (`better-sqlite3`).
- Agents are separate modules under `lib/ai`: product analyst, account researcher, decision-maker finder, interest researcher, evidence evaluator, creative director, gift sourcer, outreach writer, appropriateness reviewer.
- Buyer-fit, thoughtfulness, budget, and gifting-policy rules run in TypeScript. Model scores cannot override them.
- Approval checks are enforced in `app/api/records` before a plan can be marked approved.

Human checkpoints:

1. Approve one prospect before interest research.
2. Approve interests before concepts. Low-confidence interests are not used.
3. Confirm identity, message, and, for a paid gift, budget, policy, and delivery before the plan is approved.

## API limits

A full live pass is about one product search, one account search, up to three leadership searches, up to four interest searches, and one optional shopping search, plus the Groq calls that read those excerpts. The app does not search in the background.

## Known limitations

- Concept previews are original SVG drawings. They are not product photographs and do not use team logos.
- The app does not send email, buy gifts, or look up home addresses.
- There is no login. The database is a file on this computer.
- Assisted mode cannot discover accounts from the web. Paste what you know, or switch to Live.

## License

MIT. See [LICENSE](LICENSE). API keys belong in `.env.local` and are not part of this repository.
