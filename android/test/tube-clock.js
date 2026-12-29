/* A pretend MarvelTubes clock over http, answering like the real one's control page expects. Only what the app uses. */
'use strict';
module.exports = port => {
  const c = { state: 'ready', stage: 0, left: 0, end: 0, mode: 'time', rev: 1, plan: [25, 5, 25, 5, 25, 5, 25, 15], log: [] };
  const full = () => c.plan[c.stage] * 60000, go = (s, run) => { c.stage = s % c.plan.length; c.left = full(); c.state = run ? 'running' : 'ready'; c.end = Date.now() + c.left; };
  c.left = full(); c.has = () => c.state === 'running' ? c.end - Date.now() : c.left;
  const acts = { start() { c.state = 'running'; c.end = Date.now() + c.left; }, pause() { c.left = c.has(); c.state = 'paused'; }, resume() { c.end = Date.now() + c.left; c.state = 'running'; }, reset() { go(0, false); }, skip() { go(c.stage + 1, true); }, exit() { c.mode = 'time'; } };
  c.server = require('http').createServer((q, s) => {
    let t = ''; q.on('data', d => { t += d; }).on('end', () => {
      if (c.state === 'running' && Date.now() >= c.end) go(c.stage + 1, true);
      const say = (n, o) => { s.writeHead(n, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(o)); }, no = code => { c.log.push(code); say(409, { ok: false, error: { code } }); }, b = t ? JSON.parse(t) : {};
      if (q.url === '/api/v1/bootstrap') return say(200, { config_revision: String(c.rev), hardware: { model: 'IPS MINI' }, status: { active_mode: c.mode, pomodoro: { state: c.state, stage_index: c.stage, remaining_ms: c.has(), stage_minutes: c.plan, focus_ringtone_id: 'p1', volume: 'medium' } } });
      if (q.method !== 'POST' && q.headers['if-match'] !== String(c.rev)) return no('REVISION_CONFLICT');
      if (q.url === '/api/v1/pomodoro/plan' && q.method === 'PUT') { if (c.state !== 'ready') return no('INVALID_STATE'); c.plan = b.stage_minutes; c.rev++; go(0, false); c.log.push('plan'); return say(200, { ok: true }); }
      if (q.url === '/api/v1/display' && q.method === 'PATCH') { c.mode = b.active_mode; c.rev++; c.log.push('show'); return say(200, { ok: true }); }
      if (q.url === '/api/v1/pomodoro/actions' && acts[b.action] && b.command_id) { acts[b.action](); c.log.push(b.action); return say(200, { ok: true }); }
      no('INVALID_ARGUMENT');
    });
  }).listen(port, '0.0.0.0');
  return c;
};
