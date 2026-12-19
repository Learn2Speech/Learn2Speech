# Donations and sponsors: step by step

Goal: keep Learn2Speech free for speakers by covering the cost of transcription and AI feedback
(about $0.01 to $0.03 per full analysis) with donations and sponsors.

What already exists in the app: the `/support` page (linked in the footer). Its **Donate** button stays hidden
until `NEXT_PUBLIC_DONATE_URL` is set, and its **Our sponsors** list is empty until someone is added.
Nothing in the app takes payments or stores donor details: the Donate button opens a page run by the
fiscal sponsor in a new tab.

Facts below come from HCB's own pages (checked 2026-12-19). Re-read HCB's current terms before you rely on them.
Sources: <https://hackclub.com/hcb/>, <https://help.hcb.hackclub.com/>

## Step 1: Decide who is responsible
- [ ] HCB's program is for teen-led projects (ages 13 to 18). The teen applicant has to be the owner of the project.
- [ ] Tell a parent or guardian. Money, contracts and the tax side are easier with an adult who knows.
- [ ] Agree on who gets the project's emails (`learn2speechteam@gmail.com` is already on the Privacy and Terms pages).

## Step 2: Apply to HCB (Hack Club's fiscal sponsorship)
- [ ] Open <https://hcb.hackclub.com/apply>.
- [ ] Describe the project in two sentences: "A free speech coaching web app for students. Costs: transcription and AI feedback."
- [ ] Read the agreement before accepting. HCB says its fee is typically **7%** of money that comes in. Confirm what counts.
- [ ] Wait for approval. Nothing else can happen until you are approved.

## Step 3: Set up the donation page (after approval)
- [ ] In the HCB dashboard, open your project's donation page settings and write a short, true description,
      for example: "Learn2Speech is free for students. Donations pay for transcription and AI feedback."
- [ ] Copy the public donation link. It must start with `https://`.
- [ ] Do not say donations are tax-deductible anywhere until HCB's own page says so for your project.

## Step 4: Turn on the Donate button
- [ ] Vercel, project **learn2speech_main** (not `learn2speech`, the judges' site), Settings, Environment Variables.
- [ ] Add `NEXT_PUBLIC_DONATE_URL` = the link from Step 3, for Production.
- [ ] **Redeploy** main (Deployments, the latest one, Redeploy). The value is read when the site is built, so
      changing it alone does nothing.
- [ ] Open `/support` on learn2speechmain.vercel.app: the Donate button should be there and open the HCB page in a new tab.
- [ ] Make a small real donation yourself (with a parent's card) to see the whole path work.

## Step 5: Spend the money on the real costs
- [ ] Ask HCB how you pay vendors: a project debit card, or reimbursing a parent who paid. Read their rules first.
- [ ] Use that to pay AssemblyAI and Anthropic. In both accounts: **turn off auto-recharge** and set a **monthly spend limit**.
- [ ] Keep a simple record of what you spend (HCB shows its own ledger).

## Step 6: Ask sponsors
Good first asks: your school's PTA or booster club, speech and debate coaches, Rotary or Toastmasters chapters,
local businesses. Lead with the 2026 Congressional App Challenge 3rd place.

Short email you can adapt:

> Subject: Sponsoring a free speech coach built by students
>
> Hello, I'm [name], a student who built Learn2Speech, a free speech coaching app that placed 3rd in the 2026
> Congressional App Challenge. Each practice run costs us a few cents for transcription and AI feedback. A
> sponsorship of $[amount] would pay for about [number] runs. Sponsors get their name and a link on our Support
> page; we never share anyone's recordings or personal information. Can we talk? [link to /support]

- [ ] When someone says yes, get their OK in writing for the exact name and link to show.
- [ ] Ask HCB how to invoice them (HCB has an invoices feature) or send them the donation link.
- [ ] Add them in `app/(app)/support/page.tsx`: put `{ name: "Name", url: "https://..." }` inside `SPONSORS`, then open a PR.
      Sponsors are plain links only: no ad scripts, no tracking (the Privacy Policy promises none).

## Step 7: Raise the limits as money arrives
The app stops at `APP_MONTHLY_LIMIT` full analyses a month across all users (default 1500) and `APP_DAILY_LIMIT` a day
(default 200), and 20 a day per person. To change them: Vercel environment variables, then redeploy.

Rule of thumb: `APP_MONTHLY_LIMIT` = monthly budget in dollars divided by 0.03. Example: $60 a month is about 2,000 runs.

## Step 8: Keep it honest
- [ ] `/support` says what is true: free for speakers, costs us money, how to help.
- [ ] No ad networks (AdSense also needs an account holder who is 18+).
- [ ] If you ever add anything that tracks visitors, update the Privacy Policy and cookie notice first.

## Not decided yet
- Whether HCB's fee is charged on every kind of money that comes in (read the agreement).
- Whether a parent must co-sign anything with HCB.
- Exactly how HCB lets a project pay an online service (card or reimbursement).
