# Scout: new look

Status: waiting for approval. Applies to the prototype first; the real app then follows it. It replaces the screen descriptions and colors in `2026-12-25-scout-design.md`.

## Why
The prototype works, but the timeline takes the best spot, ideas are walls of text, some labels are cut off, and German quotes aren't explained. The new look should feel modern, be easy to read, and still show employers how the agents work together.

## Approaches
- **A. One idea at a time (chosen by the owner):** calm and easy to read; comparing ideas takes clicks.
- B. Agents beside the ideas: shows the teamwork most, but is busier.
- C. Ideas side by side: quick to compare, with little room for proof.

## Screens
1. **Start.** The headline is the form: "What could you build for [company] at [website]?", with the two gaps in highlighter yellow. Long names and addresses shrink the sentence so they stay readable. Finished companies are listed at the bottom.
2. **Agents working.** A large headline says what is happening now. Below it, the timeline has one row per agent, so parallel work is visible. Results stand beside the agent's name, never inside a bar. Second tries get their own label, never cut off.
3. **Ideas.** The timeline becomes one link ("See how 6 agents worked for 2 min 40 s") that opens it again. Ideas are listed on the left, with rejected ideas below them. The chosen idea is on the right, on one large sheet that its name in the list flows into: title, problem, solution, the passage behind it, "See how to build it". The first accepted idea is open at the start. Choosing a rejected idea shows why the Critic rejected it.
4. **Blueprint.** Opens on the right, with the idea list still on the left. It keeps its six tabs and the diagram. While it is being made, its three agents appear there.

On phones, the list is its own page. Choosing an idea opens it, with a link back to the list.

Each idea and blueprint has its own address, so the browser's back button and shared links work.

## Look
Someone reading a company's website with a yellow highlighter. **Yellow always belongs to the company:** its name, its address and its own words. In results, yellow means the code found those exact words on the page.

There are only three colors: navy ink, highlighter yellow and pale mist.

| Use | Light | Dark |
|---|---|---|
| Page | `#FFFFFF` | `#0F1B2A` |
| Sheet and timeline | `#E6EDF3` | `#1B2B3E` |
| Passages and diagram parts | `#FFFFFF` | `#2A3D53` |
| Text, main button, agents at work | `#0E1B2C` | `#EDF2F6` |
| Quiet text | `#4C5D6E` | `#A9B8C6` |
| Finished agents | `#B9C8D5` | `#48607A` |
| Highlighter | `#FFE53B` | `#FFE53B` with dark text |

- Font: Mona Sans, a free font by GitHub. Headlines use its wide cut at weight 600, and reading text its normal cut at 400. It is installed with the project (`@fontsource-variable/mona-sans`), so visitors' browsers never contact a font service.
- Corners say what something is: 36 px for the sheet, 28 px for passages, 20 px for diagram parts, fully round for buttons. No shadows, gradients or icons.
- Motion: moving between screens is one short transition, at most 450 ms. It does not run when someone has asked for less motion.
- Light or dark follows the person's device.

## Changes to the agents
- Code saves the text around each checked quote, up to about 200 characters on each side, cut at line or sentence ends. No AI is involved.
- The Critic gets that text too. On Basic-Fit, the sentence after the freeze quote says freezing is already sold as an extra, which the Critic never saw.
- Analyst: adds an English translation to each quote that isn't in English. It is shown below the original as "Translated by AI", without highlighting, because code can only check the original.
- Idea agents: problem, solution and benefit are one short sentence each.
- Saved runs without translations or surrounding text still open and show the quote only.

## Left out
Accounts, comparing ideas, export, a light/dark switch, and the Researcher's loop (a separate change after this one).

## Done when
- All four screens work on a computer and at 360 px wide, in light and dark, with the keyboard only.
- Text has a contrast of at least 4.5:1.
- Saved runs open, and one new run shows translated quotes.
- Automated tests cover the text around a quote, translated and older quotes, second-try labels, and opening an idea by its address.
