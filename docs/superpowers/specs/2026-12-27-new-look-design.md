# Scout: new look

Status: waiting for approval. Applies to the prototype first; the real app then follows it. It replaces the screen descriptions and colors in `2026-12-25-scout-design.md`.

## Why
The prototype works, but the timeline takes the best spot, ideas are walls of text, some labels are cut off, and German quotes aren't explained. The new look should feel modern, be easy to read, and still show employers how the agents work together.

## Approaches
- **A. One idea at a time (chosen by the owner):** calm and easy to read; comparing ideas takes clicks.
- B. Agents beside the ideas: shows the teamwork most, but is busier.
- C. Ideas side by side: quick to compare, with little room for proof.

## Screens
1. **Start.** On the left: headline, one line of explanation, company name, website, "Find ideas". On the right: a real passage from a finished run with its highlighted quote, and the idea that came from it. Without a finished run, the right side is left out. Finished companies are listed below.
2. **Agents working.** The timeline fills the page: one row per agent, so parallel work is visible. Below it, one line says what is happening now. Second tries get their own label, never cut off.
3. **Ideas.** The timeline shrinks to one line ("6 agents finished in 2 min 40 s") that opens again on click. Ideas are listed on the left, with rejected ideas below them. The chosen idea is on the right: title, problem, solution, the passage behind it, "See how to build it". The first accepted idea is open at the start. Choosing a rejected idea shows why the Critic rejected it.
4. **Blueprint.** Opens on the right, with the idea list still on the left. It keeps its six tabs and the diagram. While it is being made, its three agents appear there.

On phones, the list is its own page. Choosing an idea opens it, with a link back to the list.

Each idea and blueprint has its own address, so the browser's back button and shared links work.

## Look
Someone reading a company's website with a yellow highlighter. In three words: curious, exact, plain-spoken.

**The one bright thing on each screen is the passage:** the real text around a quote, taken from the company's page, with the quote highlighted. Everything around it stays quiet. A highlighted quote always means the code found it on the page.

| Use | Light | Dark |
|---|---|---|
| Page | `#FFFFFF` | `#141517` |
| List, panels and passages | `#F4F5F5` | `#232527` |
| Finished agents | `#DCDEDF` | `#3A3D40` |
| Text | `#1A1C1E` | `#EDEEEE` |
| Quiet text | `#5C6063` | `#A3A6A9` |
| Blue: main button, links, agents at work | `#1F55C4` | `#7DB0F5` |
| Highlighter: checked quotes only | `#FFE45C` | `#FFE45C` with dark text |

- Blue marks what is active. In the timeline, only agents that are working now are blue; finished ones turn grey.
- Spacing uses multiples of 4 px. List rows are 36 px tall, 44 px on phones. The list is 240 px wide.
- Corners: 8 px for buttons, fields and rows, 12 px for passages. No shadows or gradients.
- Text sizes: 14, 16, 20, 32 and 56 px (40 px for the headline on phones). Weights: 400 and 500 only. Times use equal-width digits.
- No icons except the small arrow that opens the timeline.
- Font: Schibsted Grotesk, a free font made for reading news. It is installed with the project (`@fontsource-variable/schibsted-grotesk`), so visitors' browsers never contact a font service.
- Motion: the timeline shrinks into its one line, and the right side fades when the idea changes. Both take about 200 ms, and neither runs when someone has asked for less motion.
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
