# Scout: new look

Status: approved by the owner and built into `prototype/` on 2026-12-27. It replaces the screen descriptions and colors in `2026-12-25-scout-design.md`.

## Why
The prototype works, but the timeline takes the best spot, ideas are walls of text, some labels are cut off, and German quotes aren't explained. The new look should feel modern, be easy to read, and still show employers how the agents work together.

## Approaches
- **A. One idea at a time (chosen by the owner):** calm and easy to read; comparing ideas takes clicks.
- B. Agents beside the ideas: shows the teamwork most, but is busier.
- C. Ideas side by side: quick to compare, with little room for proof.

## Screens
1. **Start.** One centered question at a time on an empty page: "Who are we building for?", then **Next**, then "What is their website?" with **Back** and **Find ideas**. Enter works too, and Back keeps what was typed. A missing name or a wrong address gets a short message under the field. Finished companies are listed at the bottom.
   One orbit of dots circles the question and a softly lit planet behind it. Typing fills it with the company's name, then with the website. When the agents start, the orbit opens up and fades. The example in the field disappears as soon as someone clicks into it. New users have no finished companies, so nothing is listed.
2. **Agents working.** A large headline says what is happening now. Below it, the timeline has one row per agent, so parallel work is visible. Results stand beside the agent's name, never inside a bar. Second tries get their own label, never cut off.
3. **Ideas.** One idea fills the screen, inside the same orbit as the start page: "Idea 1 of 3 for Basic-Fit", a plain title, then **Today** beside **With this idea**. The second box has the opposite color of the page, so the benefit stands out. There is one main button, "See how it works", and one link, "Why this idea?". All ideas sit on the orbit; choosing one turns it to the front.
   - "Why this idea?" opens a panel with the company's words in English, then the original with its highlight and a link to the page.
   - "How Scout chose" opens a panel with the agents' timeline and the rejected ideas with reasons.
4. **Build plan.** Opens in **Simple** view: how it works in 3 or 4 steps, then what needs to be built, in plain words. **Technical** view has the six tabs and the diagram. While the plan is being made, its three agents appear here.
   - Switching view or tab never reloads the page. The highlight slides to the new choice, and each label changes color exactly where the highlight passes. The old content fades out, the new content slides in from the side of the chosen tab, and the box grows or shrinks to fit.
   - Fast clicks always end on the last choice. The keyboard focus stays on the chosen tab. On phones, the tab row scrolls to show it.

On phones, the ideas are buttons above the text, and the steps run from top to bottom.

Each idea and blueprint has its own address, so the browser's back button and shared links work.

When something goes wrong, one message in the middle of the page says what happened and what to do next. If a website can't be read, people can paste its text, and the agents work from that.

## Look
Black, white and glass, simple and a little futuristic (chosen by the owner over blue). Greys are only for shading and quiet text. Glass boxes are see-through, blur what is behind them and have a thin bright edge. The planet gives the glass something to blur. What matters most has the opposite color of the page. Everyone must understand the pages without technical knowledge; technical words appear only in the Technical view. The highlight (opposite colors) marks only words the code found on the company's page.

| Use | Light | Dark |
|---|---|---|
| Page | `#FFFFFF` | `#000000` |
| Text, main button, highlight, chosen tab | `#000000` | `#FFFFFF` |
| Quiet text | `#333333` | `#EDEDED` |
| Finished agents | `#8A8A8A` | `#929292` |
| Strongest shade of the planet | `#B0B0B0` | `#555555` |
| Glass boxes | white, 45% | white, 12% |
| Glass panels | white, 74% | `#161616`, 72% |
| "With this idea" box | black, 84% | white, 88% |

If someone asks their device for less transparency, the glass becomes solid.

- Fonts: Michroma for the questions, the Scout name, the company name and the live headline. Mona Sans for everything people read. Both are free and installed with the project (`@fontsource/michroma`, `@fontsource-variable/mona-sans`), so visitors' browsers never contact a font service.
- Corners: 32 px for panels, 24 px for boxes, fully round for buttons. Glass boxes have one soft shadow. No icons.
- The orbit moves only when the page opens and while someone types, then comes to rest. With reduced motion it stays still. Screen readers skip it.
- Motion: moving between screens is one short transition, at most 450 ms. The two switches take the same 450 ms. It does not run when someone has asked for less motion.
- Light or dark follows the person's device.

## Changes to the agents
- Code saves the text around each checked quote, up to about 200 characters on each side, cut at line or sentence ends. No AI is involved.
- The Critic gets that text too. On Basic-Fit, the sentence after the freeze quote says freezing is already sold as an extra, which the Critic never saw.
- Analyst: adds an English translation to each quote that isn't in English. The panel shows it first and says it was translated by AI. Only the original is highlighted, because code can only check the original.
- Idea agents write for people without technical knowledge: a short name (at most 2 words), a title that says what people can do (at most 7 words), "today" and "with this idea" (at most 2 short sentences each).
- Architect: adds 3 or 4 plain steps that show how it works, three plain descriptions of what needs to be built, and what the company would need to provide.
- Saved runs without translations or surrounding text still open and show the quote only.

## Left out
Accounts, comparing ideas, export, a light/dark switch, and the Researcher's loop (a separate change after this one).

## Done when
- All four screens work on a computer and at 360 px wide, in light and dark, with the keyboard only.
- Text has a contrast of at least 4.5:1.
- Saved runs open, and one new run shows translated quotes.
- Automated tests cover the text around a quote, translated and older quotes, second-try labels, the two start questions, opening an idea by its address, and both switches (fast clicks, back button, keyboard, reduced motion).
