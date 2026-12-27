# Scout: new look

Status: waiting for approval. Applies to the prototype first; the real app then follows it. It replaces the screen descriptions and colors in `2026-12-25-scout-design.md`.

## Why
The prototype works, but the timeline takes the best spot, ideas are walls of text, some labels are cut off, and German quotes aren't explained. The new look should feel modern, be easy to read, and still show employers how the agents work together.

## Approaches
- **A. One idea at a time (chosen by the owner):** calm and easy to read; comparing ideas takes clicks.
- B. Agents beside the ideas: shows the teamwork most, but is busier.
- C. Ideas side by side: quick to compare, with little room for proof.

## Screens
1. **Start.** One centered question at a time on a full blue page: "Who are we building for?", then **Next**, then "What is their website?" with **Back** and **Find ideas**. Enter works too, and Back keeps what was typed. A missing name or a wrong address gets a short message under the field. Finished companies are listed at the bottom.
   Two orbits of dots circle the question. Typing fills the first with the company's name and the second with its website. When the agents start, the orbits open up and fade.
2. **Agents working.** A large headline says what is happening now. Below it, the timeline has one row per agent, so parallel work is visible. Results stand beside the agent's name, never inside a bar. Second tries get their own label, never cut off.
3. **Ideas.** The timeline becomes one link ("See how 6 agents worked for 2 min 40 s") that opens it again. Ideas are listed on the left, with rejected ideas below them. The chosen idea is on the right, on one large sheet that its name in the list flows into: title, problem, solution, the passage behind it, "See how to build it". The first accepted idea is open at the start. Choosing a rejected idea shows why the Critic rejected it.
4. **Blueprint.** Opens on the right, with the idea list still on the left. It keeps its six tabs and the diagram. While it is being made, its three agents appear there.

On phones, the list is its own page. Choosing an idea opens it, with a link back to the list.

Each idea and blueprint has its own address, so the browser's back button and shared links work.

## Look
Blue, simple and a little futuristic (chosen by the owner). The start page is full blue; the other screens are calm, so results are easy to read. The light blue highlight marks only words the code found on the company's page.

| Use | Light | Dark |
|---|---|---|
| Start page | `#0B45F0` | `#0A35BD` |
| Page | `#FFFFFF` | `#0D1C3D` |
| Sheet and timeline | `#E5ECFB` | `#182B55` |
| Passages and diagram parts | `#FFFFFF` | `#25407A` |
| Text, main button, agents at work | `#0C1F4D` | `#EBF0FC` |
| Quiet text | `#4A5B85` | `#B0BFE2` |
| Finished agents | `#B5C5EA` | `#4662A3` |
| Highlight | `#8FDCFF` | `#8FDCFF` with dark text |

- Fonts: Michroma for the questions, the Scout name, the company name and the live headline. Mona Sans for everything people read. Both are free and installed with the project (`@fontsource/michroma`, `@fontsource-variable/mona-sans`), so visitors' browsers never contact a font service.
- Corners say what something is: 36 px for the sheet, 28 px for passages, 20 px for diagram parts, fully round for buttons. No shadows, gradients or icons.
- The orbits move only when the page opens and while someone types, then come to rest. With reduced motion they stay still. Screen readers skip them.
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
