// Turns the list of events of a run into what the screens show. No browser code here, so Node can test it.
export const AGENTS = [['Researcher', 'Researcher', 'Chooses pages to read'], ['Analyst', 'Analyst', 'Waiting for the pages'], ['Idea: customers', 'Ideas for customers', 'Waiting for the Analyst'], ['Idea: daily work', 'Ideas for daily work', 'Waiting for the Analyst'], ['Idea: new offer', 'Ideas for a new offer', 'Waiting for the Analyst'], ['Critic', 'Critic', 'Waiting for ideas']]
export const PLANNERS = [['Architect', 'Architect', 'Decides the parts'], ['Frontend planner', 'Frontend planner', 'Waiting for the Architect'], ['Backend planner', 'Backend planner', 'Waiting for the Architect']]

export function readRun(events) {
  const s = { calls: [], pages: 0, evidence: [], ideas: [], blueprints: {}, failedPlans: {}, planning: null, status: 'working', length: 0 }
  for (const e of events) {
    const call = e.callId && s.calls.find((c) => c.callId === e.callId && !c.end)
    if (e.type === 'run.started') Object.assign(s, { company: e.company, url: e.url, began: e.at })
    if (e.type === 'page.read') s.pages++
    if (e.type === 'agent.started') s.calls.push({ callId: e.callId, name: e.name, attempt: e.attempt ?? 1, ideaId: e.ideaId, start: e.at - s.began })
    if (e.type === 'agent.switched' && call) call.switched = e.reason
    if (e.type === 'agent.finished' && call) Object.assign(call, { end: e.at - s.began, note: e.own ? `${e.summary}, by ${e.model}` : e.summary })
    if (e.type === 'agent.failed' && call) Object.assign(call, { end: e.at - s.began, note: e.message, failed: true })
    if (e.type === 'profile.ready') Object.assign(s, { evidence: e.evidence, language: e.profile.language })
    // Runs from before the plain texts have a problem and a solution instead.
    if (e.type === 'idea.proposed') s.ideas.push({ ...e.idea, name: e.idea.name ?? e.idea.title, today: e.idea.today ?? e.idea.problem, withIdea: e.idea.withIdea ?? e.idea.solution })
    if (e.type === 'idea.judged') Object.assign(s.ideas.find((idea) => idea.id === e.verdict.ideaId) ?? {}, { accepted: e.verdict.accepted, reason: e.verdict.reason })
    if (e.type === 'choice.ready') Object.assign(s, { status: 'choosing', length: e.at - s.began })
    if (e.type === 'run.failed') Object.assign(s, { status: 'failed', message: e.message })
    if (e.type === 'run.stopped') s.status = 'stopped'
    if (e.type === 'idea.chosen') { delete s.failedPlans[e.ideaId]; s.planning = e.ideaId }
    if (e.type === 'blueprint.ready' || e.type === 'blueprint.failed') s.planning = null
    if (e.type === 'blueprint.ready') s.blueprints[e.ideaId] = e.blueprint
    if (e.type === 'blueprint.failed') s.failedPlans[e.ideaId] = e.message
  }
  s.accepted = s.status === 'choosing' ? s.ideas.filter((idea) => idea.accepted) : []
  return s
}

/** The agents that worked on one plan, counted from its latest try. */
export function planCalls(calls, ideaId) {
  const own = calls.filter((c) => c.ideaId === ideaId), first = own.findLastIndex((c) => c.name === 'Architect')
  return own.slice(Math.max(first, 0))
}

/** What stands beside an agent's name at one moment. */
export function said(calls, wait, now) {
  const last = calls.filter((c) => c.start <= now).at(-1), again = last?.attempt > 1
  if (!last) return wait
  if (last.end == null || last.end > now) return last.end == null && last.switched ? last.switched : again ? 'Second try' : 'Working'
  return again ? `Second try: ${last.note}` : last.note
}

export function headline(s, now) {
  const busy = s.calls.filter((c) => !c.ideaId && c.start <= now && (c.end == null || c.end > now)).map((c) => c.name), started = (name) => s.calls.some((c) => c.name === name && c.start <= now)
  if (busy.includes('Researcher')) return `Choosing which pages of ${s.company}’s website to read`
  if (busy.includes('Analyst')) return `Reading ${s.pages} ${s.pages === 1 ? 'page' : 'pages'} and marking what matters`
  if (busy.includes('Critic')) return s.calls.some((c) => c.name === 'Critic' && c.attempt > 1 && c.start <= now) ? 'The Critic is checking the second tries' : 'The Critic is checking every idea'
  if (s.calls.some((c) => c.attempt > 1 && c.start <= now)) return 'Trying again where the Critic said no'
  if (busy.length) return busy.length > 1 ? `${busy.length === 3 ? 'Three' : 'Two'} agents are looking for ideas at the same time` : 'One agent is still looking for an idea'
  return started('Researcher') ? 'Opening the chosen pages' : `Opening ${s.company}’s website`
}
