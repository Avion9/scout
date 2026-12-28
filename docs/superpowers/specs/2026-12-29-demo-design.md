# Online demo with recorded searches

**Why:** a hiring manager should see what Scout does within a minute or two, without installing anything, without a key and without reaching a free limit.

## What visitors see

1. **Start:** "Pick a company to explore", with one button for adesso and one for Rauch. Below it: "Recorded searches. Nothing runs live here." and a link to run Scout with a free key. There is no text field. The top of the page links to the code on GitHub.
2. **Agents at work:** the replay of about 12 seconds that Scout already has. It can be skipped.
3. **Ideas:** as in the app, with the real quotes from the company's website.
4. **Build plan:** for every idea, simple and technical.

A small note says that Scout isn't connected to these companies. Where the app says "New search", the demo says "Other company". It looks and moves like the app, also on a phone.

## Which searches

- **adesso** (27 December 2026): three of three ideas accepted.
- **Rauch** (28 December 2026): the Critic turned down two of five ideas.

Each has a plan for one idea. The four missing plans are made with the real free models, about 12 requests, on a copy, so the saved searches on the user's computer don't change.

## How it is built

- The demo uses the app's own page. A small build step copies the page, the fonts and the two searches into a folder of plain files and marks the page as the demo.
- GitHub Pages serves that folder. It is built again whenever `main` changes.
- There is no server, no key and no AI request. The page only loads its own files.

## Approaches

- **A. Plain files on GitHub Pages. Chosen,** because it is free, loads quickly and has nothing that can leak, sleep or reach a limit.
- **B. The Scout server on a free host.** Such hosts often go to sleep, and a recorded demo gains nothing from a server.
- **C. The full app online.** The free limit covers about two searches a day for all visitors together, only one search runs at a time, and visitors would see each other's searches.

## Not included

Live searches, other companies, visitor statistics and an address of its own.

## Going online

GitHub's free plan needs a public repository for this. Making it public and switching the demo on both wait for the user's own words. The README gets the link at the top only after the demo works online.
