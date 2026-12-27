# Scout: new look

Status: waiting for approval. Applies to the prototype first; the real app then follows it. It replaces the screen descriptions and colors in `2026-12-25-scout-design.md`.

## Why
The prototype works, but the timeline takes the best spot, ideas are walls of text, some labels are cut off, and German quotes aren't explained. The new look should feel modern, be easy to read, and still show employers how the agents work together.

## Approaches
- **A. One idea at a time (chosen by the owner):** calm and easy to read; comparing ideas takes clicks.
- B. Agents beside the ideas: shows the teamwork most, but is busier.
- C. Ideas side by side: quick to compare, with little room for proof.

## Screens
1. **Start.** Headline, one line of explanation, company name, website, "Find ideas". Finished companies are listed below.
2. **Agents working.** The timeline fills the page: one row per agent, so parallel work is visible. Below it, one line says what is happening now. Second tries get their own label, never cut off.
3. **Ideas.** The timeline shrinks to one line ("6 agents finished in 2 min 40 s") that opens again on click. Ideas are listed on the left, with rejected ideas below them. The chosen idea is on the right: title, problem, solution, quotes, "See how to build it". The first accepted idea is open at the start. Choosing a rejected idea shows why the Critic rejected it.
4. **Blueprint.** Opens on the right, with the idea list still on the left. It keeps its six tabs and the diagram. While it is being made, its three agents appear there.

On phones, the list is its own page. Choosing an idea opens it, with a link back to the list.

Each idea and blueprint has its own address, so the browser's back button and shared links work.

## Look
The idea: someone reading a company's website with a blue pen and a yellow highlighter.

| Use | Light | Dark |
|---|---|---|
| Page | `#FFFFFF` | `#151A21` |
| List and panels | `#F1F4F6` | `#1E252E` |
| Text | `#17212B` | `#E9EDF1` |
| Quiet text | `#56636F` | `#9DA9B5` |
| Pen blue: buttons, links, agents at work | `#2B4FD8` | `#8FA8FF` |
| Highlighter: checked quotes only | `#FFE45C` | `#FFE45C` with dark text |

- Font: Schibsted Grotesk, a free font made for reading news. It is installed with the project (`@fontsource-variable/schibsted-grotesk`), so visitors' browsers never contact a font service.
- Motion: the timeline shrinks into its one line, and the right side fades when the idea changes. Both take about 200 ms, and neither runs when someone has asked for less motion.
- Light or dark follows the person's device.

## Changes to the agents
- Analyst: adds an English translation to each quote that isn't in English. It is shown below the original as "Translated by AI", without highlighting, because code can only check the original.
- Idea agents: problem, solution and benefit are one short sentence each.
- Saved runs without translations still open and show the original quote only.

## Left out
Accounts, comparing ideas, export, a light/dark switch, and the Researcher's loop (a separate change after this one).

## Done when
- All four screens work on a computer and at 360 px wide, in light and dark, with the keyboard only.
- Text has a contrast of at least 4.5:1.
- Saved runs open, and one new run shows translated quotes.
- Automated tests cover translated and older quotes, second-try labels, and opening an idea by its address.
