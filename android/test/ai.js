/* A pretend AI over http that answers in the common format. Only what the planner uses. */
'use strict';
module.exports = port => {
  const c = { asked: 0, key: '' };
  c.server = require('http').createServer((q, s) => {
    let t = ''; q.on('data', d => { t += d; }).on('end', () => {
      const say = (n, o) => { s.writeHead(n, { 'Content-Type': 'application/json' }); s.end(JSON.stringify(o)); }; c.key = q.headers.authorization;
      if (q.url === '/away') { s.writeHead(302, { Location: '/v1/models' }); return s.end(); }
      if (c.key !== 'Bearer k1') return say(401, { error: { message: 'bad key' } });
      if (q.url === '/v1/models') return say(200, { data: [{ id: 'm-a' }] });
      if (q.url !== '/v1/chat/completions') return say(404, {});
      c.asked++; say(200, { choices: [{ message: { content: JSON.stringify({ patterns: ['Evenings work well.'], items: [{ kind: 'todo', text: 'Read Vectors', why: 'It is marked hard.' }] }) } }] });
    });
  }).listen(port);
  return c;
};
