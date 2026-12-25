// Small interactive drawings for each project. Each one models what the real project does.
{
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const wait = ms => new Promise(r => setTimeout(r, reduce ? 0 : ms));

  // Moves a dot along a straight line, then resolves
  const travel = (svg, x1, y1, x2, y2, ms, cls = 'dot') => new Promise(res => {
    const d = el('circle', { cx: x1, cy: y1, r: 6, class: cls }, svg);
    if (reduce) { d.remove(); return res(); }
    const t0 = performance.now();
    const step = t => {
      const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      d.setAttribute('cx', x1 + (x2 - x1) * e);
      d.setAttribute('cy', y1 + (y2 - y1) * e);
      if (k < 1) requestAnimationFrame(step); else { d.remove(); res(); }
    };
    requestAnimationFrame(step);
  });

  const shell = (fig, title, buttons) => {
    fig.innerHTML = '';
    const svg = el('svg', { viewBox: '0 0 400 300', role: 'img', 'aria-label': title }, fig);
    const bar = document.createElement('div');
    bar.className = 'controls';
    bar.innerHTML = buttons.map(([id, t]) => `<button type="button" data-a="${id}">${t}</button>`).join('');
    const status = document.createElement('p');
    status.className = 'status';
    status.setAttribute('aria-live', 'polite');
    fig.append(bar, status);
    return { svg, bar, status };
  };

  const builders = {
    writgate(fig) {
      const { svg, bar, status } = shell(fig, 'writgate: an agent, the gate, the API and the audit log', [
        ['ok', 'Refund a charge'], ['deny', 'Create a charge'], ['edit', 'Edit the log'], ['verify', 'Verify the log'], ['reset', 'Reset']
      ]);
      const g = el('g', { class: 'lines' }, svg);
      el('rect', { x: 6, y: 50, width: 84, height: 50, rx: 4 }, g);
      const gate = el('rect', { x: 130, y: 35, width: 140, height: 80, rx: 4, class: 'gate' }, g);
      el('rect', { x: 310, y: 50, width: 84, height: 50, rx: 4 }, g);
      el('path', { d: 'M90 75h40M270 75h40M200 115v35' }, g);
      const t = el('g', { class: 'labels' }, svg);
      [[48, 80, 'Agent'], [200, 68, 'writgate'], [352, 80, 'API']].forEach(([x, y, s]) => (el('text', { x, y, 'text-anchor': 'middle' }, t).textContent = s));
      const gateNote = el('text', { x: 200, y: 92, 'text-anchor': 'middle', class: 'small' }, t);
      gateNote.textContent = 'deny by default';
      el('text', { x: 20, y: 168, class: 'small' }, t).textContent = 'Audit log';
      const logG = el('g', {}, svg);
      const tick = el('g', { class: 'tick', 'aria-hidden': 'true' }, svg);
      el('circle', { cx: 368, cy: 162, r: 11 }, tick);
      el('path', { d: 'M362.5 162.5l3.8 3.8 7.2-7.6' }, tick);
      let log = [], tampered = -1, busy = false, seq = 0;
      const draw = (bad = -1, ok = false) => {
        logG.innerHTML = '';
        log.slice(-4).forEach((r, i, arr) => {
          const idx = log.length - arr.length + i;
          const y = 178 + i * 28;
          const broken = bad >= 0 && idx >= bad;
          el('rect', { x: 20, y, width: 360, height: 22, rx: 3, class: 'row' + (broken ? ' bad' : ok ? ' ok' : r.kind === 'denied' ? ' denied' : '') }, logG);
          el('text', { x: 30, y: y + 15, class: 'small' }, logG).textContent = `#${r.n}  ${r.kind}  ${r.tool}${r.edited ? '  (edited)' : ''}`;
        });
      };
      const flash = cls => { gate.classList.add(cls); setTimeout(() => gate.classList.remove(cls), reduce ? 0 : 700); };
      const add = (kind, tool) => { log.push({ n: ++seq, kind, tool }); draw(); };
      bar.addEventListener('click', async e => {
        const a = e.target.closest('button')?.dataset.a;
        if (!a || busy) return;
        busy = true;
        tick.classList.remove('show');
        if (a === 'ok') {
          status.textContent = 'Checking the policy…';
          await travel(svg, 90, 75, 130, 75, 450);
          flash('allow'); add('intent', 'create_refund');
          await travel(svg, 270, 75, 310, 75, 450);
          add('outcome', '201 Created');
          status.textContent = 'Allowed. The call was written to the log before it reached the API.';
        } else if (a === 'deny') {
          await travel(svg, 90, 75, 130, 75, 450, 'dot warn');
          flash('block'); add('denied', 'create_charge');
          status.textContent = 'Denied by the policy. Nothing was sent to the API.';
        } else if (a === 'edit') {
          if (!log.length) status.textContent = 'The log is empty. Send a call first.';
          else {
            tampered = Math.max(0, log.length - 2 - Math.floor(Math.random() * 2));
            if (tampered >= log.length) tampered = log.length - 1;
            log[tampered].edited = true; draw();
            status.textContent = `Entry #${log[tampered].n} was changed by hand.`;
          }
        } else if (a === 'reset') {
          log = []; tampered = -1; seq = 0; draw();
          status.textContent = 'Log cleared. Send a call from the agent.';
        } else if (a === 'verify') {
          if (tampered >= 0) { draw(tampered); status.textContent = `Verify failed. The hash chain breaks at entry #${log[tampered].n}.`; }
          else if (!log.length) status.textContent = 'The log is empty. Send a call first.';
          else {
            draw(-1, true); void tick.getBBox(); tick.classList.add('show'); flash('allow');
            status.textContent = `Verify passed. All ${log.length} entries chain correctly.`;
          }
        }
        busy = false;
      });
      status.textContent = 'Send a call from the agent.';
    },

    unity(fig) {
      const { svg, bar, status } = shell(fig, 'Unity: organisations connected by verified meetings. Drag them around.', [
        ['log', 'Log a meeting'], ['confirm', 'Confirm it'], ['reset', 'Reset']
      ]);
      const names = ['Org A', 'Org B', 'Org C', 'Org D', 'Org E', 'Org F', 'Org G'];
      const start = [[200, 140], [95, 70], [105, 225], [305, 65], [315, 215], [200, 40], [205, 255]];
      const base = [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [3, 4], [1, 5], [3, 5]];
      let nodes, links, pending = null, drag = null, raf = 0;
      const linkG = el('g', {}, svg), nodeG = el('g', {}, svg), dots = [];
      const label = el('text', { 'text-anchor': 'middle', class: 'small labels' }, svg);
      const reset = () => {
        nodes = start.map(([x, y], i) => ({ x, y, vx: 0, vy: 0, i }));
        links = base.map(([a, b]) => ({ a, b, ok: true }));
        pending = null; render(); status.textContent = 'Drag an organisation, or log a meeting between two of them.';
      };
      const degree = i => links.filter(l => l.ok && (l.a === i || l.b === i)).length;
      let hover = -1;
      const render = () => {
        linkG.innerHTML = '';
        links.forEach(l => {
          const A = nodes[l.a], B = nodes[l.b];
          const lit = hover >= 0 && (l.a === hover || l.b === hover);
          el('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, class: 'link' + (l.ok ? '' : ' pending') + (lit ? ' lit' : '') }, linkG);
        });
        nodes.forEach(n => {
          const r = 7 + degree(n.i) * 2.5;
          // Circles are kept between frames, because removing one under a finger can end the drag
          const c = dots[n.i] ??= el('circle', { 'data-i': n.i }, nodeG);
          c.setAttribute('cx', n.x); c.setAttribute('cy', n.y); c.setAttribute('r', r);
          c.setAttribute('class', 'node' + (hover === n.i ? ' lit' : ''));
          if (hover === n.i) {
            label.setAttribute('x', Math.min(340, Math.max(60, n.x))); label.setAttribute('y', n.y - r - 8);
            label.textContent = `${names[n.i]}: ${degree(n.i)} verified`;
          }
        });
        if (hover < 0) label.textContent = '';
      };
      // A light spring layout keeps the graph moving after a drag
      const tick = () => {
        let energy = 0;
        for (const n of nodes) { n.fx = (start[n.i][0] - n.x) * .02; n.fy = (start[n.i][1] - n.y) * .02; }
        for (const l of links) {
          const A = nodes[l.a], B = nodes[l.b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1, f = (d - 120) * .01;
          A.fx += dx / d * f; A.fy += dy / d * f; B.fx -= dx / d * f; B.fy -= dy / d * f;
        }
        for (const n of nodes) {
          if (drag && drag.i === n.i) continue;
          n.vx = (n.vx + n.fx) * .82; n.vy = (n.vy + n.fy) * .82;
          n.x = Math.min(385, Math.max(15, n.x + n.vx)); n.y = Math.min(285, Math.max(15, n.y + n.vy));
          energy += Math.abs(n.vx) + Math.abs(n.vy);
        }
        render();
        raf = (energy > .05 || drag) && !reduce ? requestAnimationFrame(tick) : 0;
      };
      const kick = () => { if (!raf && !reduce) raf = requestAnimationFrame(tick); };
      const pt = e => { const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); };
      // A finger only has to land near a circle. Anywhere else on the graph still scrolls the page.
      const near = e => {
        const p = pt(e), d = n => Math.hypot(n.x - p.x, n.y - p.y);
        const n = nodes.reduce((a, b) => (d(b) < d(a) ? b : a));
        return d(n) < 26 ? n : null;
      };
      svg.addEventListener('touchstart', e => { if (e.touches.length === 1 && near(e.touches[0])) e.preventDefault(); }, { passive: false });
      svg.addEventListener('pointerdown', e => {
        const c = e.target.closest('.node');
        const n = c ? nodes[+c.dataset.i] : e.pointerType === 'touch' ? near(e) : null;
        if (!n) return;
        drag = n; hover = drag.i; svg.setPointerCapture(e.pointerId); kick();
      });
      svg.addEventListener('pointermove', e => {
        if (drag) { const p = pt(e); drag.x = Math.min(385, Math.max(15, p.x)); drag.y = Math.min(285, Math.max(15, p.y)); return; }
        const c = e.target.closest('.node'); const h = c ? +c.dataset.i : -1;
        if (h !== hover) { hover = h; render(); }
      });
      const end = () => { drag = null; kick(); };
      svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
      svg.addEventListener('pointerleave', () => { if (!drag) { hover = -1; render(); } });
      bar.addEventListener('click', e => {
        const a = e.target.closest('button')?.dataset.a;
        if (a === 'reset') return reset();
        if (a === 'log') {
          if (pending) { status.textContent = 'Confirm the open meeting first.'; return; }
          const free = [];
          for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) if (!links.some(l => (l.a === i && l.b === j) || (l.a === j && l.b === i))) free.push([i, j]);
          if (!free.length) { status.textContent = 'Every organisation has met every other one.'; return; }
          const [i, j] = free[Math.floor(Math.random() * free.length)];
          pending = { a: i, b: j, ok: false }; links.push(pending); render();
          status.textContent = `${names[i]} logged a meeting with ${names[j]}. It counts once both confirm.`;
        }
        if (a === 'confirm') {
          if (!pending) { status.textContent = 'Log a meeting first.'; return; }
          pending.ok = true; hover = pending.a;
          status.textContent = `Both confirmed. The meeting now counts in the graph, so ${names[pending.a]} grows.`;
          pending = null; render(); kick();
        }
      });
      reset();
    },

    ip(fig) {
      const { svg, bar, status } = shell(fig, 'IP Checker: a gateway sends a list of addresses to six services', [['run', 'Run all checks']]);
      const input = document.createElement('input');
      input.type = 'text'; input.value = '8.8.8.8, 192.168.1.20, 10.0.0.300, 2001:db8::1'; input.setAttribute('aria-label', 'IP addresses, separated by commas'); input.spellcheck = false;
      bar.prepend(input);
      const services = [['Count', 'PHP'], ['Blanks', 'PHP'], ['Valid', 'C#'], ['Version', 'C#'], ['Kind', 'Python'], ['Bogons', 'Node.js']];
      const g = el('g', { class: 'lines' }, svg);
      el('rect', { x: 8, y: 125, width: 92, height: 50, rx: 4 }, g);
      el('text', { x: 54, y: 155, 'text-anchor': 'middle', class: 'labels' }, svg).textContent = 'Gateway';
      const rows = services.map(([n, lang], i) => {
        const y = 14 + i * 47;
        el('path', { d: `M100 150L170 ${y + 18}` }, g);
        const box = el('rect', { x: 170, y, width: 222, height: 36, rx: 3, class: 'svc' }, svg);
        const lab = el('text', { x: 180, y: y + 15, class: 'small labels' }, svg);
        lab.textContent = `${n}, ${lang}`;
        const out = el('text', { x: 180, y: y + 30, class: 'labels out' }, svg);
        return { y, box, out, lab, name: `${n}, ${lang}` };
      });
      const v4 = s => /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/.test(s);
      const v6 = s => /^[0-9a-f:]+$/i.test(s) && s.includes(':') && (s.match(/::/g) || []).length <= 1 && s.split(':').every(p => p.length <= 4) && (s.includes('::') ? s.split(':').length <= 8 : s.split(':').length === 8);
      const oct = s => s.split('.').map(Number);
      const kind = s => {
        if (v6(s)) return s.toLowerCase().startsWith('2001:db8') ? 'reserved' : s === '::1' ? 'loopback' : 'public';
        const [a, b] = oct(s);
        if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return 'private';
        if (a === 127) return 'loopback';
        if (a === 169 && b === 254) return 'link-local';
        return 'public';
      };
      const bogon = s => kind(s) !== 'public' || (v4(s) && (oct(s)[0] === 0 || oct(s)[0] >= 224));
      let busy = false;
      bar.addEventListener('click', async e => {
        if (e.target.closest('button')?.dataset.a !== 'run' || busy) return;
        busy = true;
        const all = input.value.split(/[,\n]/).map(s => s.trim());
        const list = all.filter(Boolean), valid = list.filter(s => v4(s) || v6(s));
        const kinds = {}; valid.forEach(s => (kinds[kind(s)] = (kinds[kind(s)] || 0) + 1));
        const answers = [
          `${list.length} entries`,
          `${all.length - list.length} blank`,
          `${valid.length} of ${list.length} valid`,
          `${valid.filter(v4).length} IPv4, ${valid.filter(v6).length} IPv6`,
          Object.entries(kinds).map(([k, n]) => `${n} ${k}`).join(', ') || 'none valid',
          `${valid.filter(bogon).length} should never be public`
        ];
        rows.forEach(r => { r.out.textContent = '…'; r.box.classList.remove('done'); });
        status.textContent = 'Six requests sent in parallel.';
        const times = rows.map(() => 120 + Math.round(Math.random() * 420));
        await Promise.all(rows.map(async (r, i) => {
          await travel(svg, 100, 150, 170, r.y + 18, times[i]);
          r.out.textContent = answers[i];
          r.lab.textContent = `${r.name}, ${times[i]} ms`;
          r.box.classList.add('done');
        }));
        status.textContent = `All six answered. Slowest: ${services[times.indexOf(Math.max(...times))][0]}, ${Math.max(...times)} ms. Response times here are simulated.`;
        busy = false;
      });
      input.addEventListener('keydown', e => { if (e.key === 'Enter') bar.querySelector('button').click(); });
      status.textContent = 'Edit the list, then run the checks.';
    },

    plumb(fig) {
      const { svg, bar, status } = shell(fig, 'Plumb: what is running out in a made-up shop, and how long each item will last', [
        ['out', "What's running out?"], ['idle', "What isn't selling?"], ['delivery', 'Make delivery slower']
      ]);
      // An invented furniture shop: name, in stock, sold in the last 90 days, days since the last sale
      const items = [
        ['Oak dining chair', 72, 360, 0], ['Folding chair', 45, 240, 1], ['Black bar stool', 9, 210, 0], ['Brass desk lamp', 4, 150, 0],
        ['Walnut coffee table', 6, 90, 1], ['Tall bookshelf', 7, 52, 3], ['Ash bedside table', 0, 41, 6], ['Three-seat sofa', 2, 38, 2],
        ['Round side table', 26, 33, 4], ['Wool rug', 10, 31, 2], ['Linen floor lamp', 30, 28, 5], ['Green armchair', 14, 20, 8],
        ['Double bed frame', 12, 19, 7], ['Two-door wardrobe', 9, 11, 12], ['Steel wine rack', 27, 0, 241], ['Grey shoe bench', 18, 0, 175],
        ['Pine writing desk', 11, 0, 132], ['Velvet footstool', 33, 0, 108], ['White TV stand', 8, 0, 97]
      ].map(([name, stock, sold, since]) => ({ name, stock, sold, since }));
      const WINDOW = 90, SCALE = 45, SHOWN = 6;
      const x = days => 10 + Math.min(days, SCALE) / SCALE * 380;
      const title = el('text', { x: 10, y: 14, class: 'labels' }, svg);
      const note = el('text', { x: 10, y: 34, class: 'small' }, svg);
      items.forEach(it => {
        it.g = el('g', { class: 'stock-row' }, svg);
        el('text', { x: 10, y: 13, class: 'small' }, it.g).textContent = it.name;
        it.say = el('text', { x: 390, y: 13, 'text-anchor': 'end', class: 'small' }, it.g);
        el('rect', { x: 10, y: 21, width: 380, height: 6, rx: 3, class: 'bar' }, it.g);
        it.fill = el('rect', { x: 10, y: 21, height: 6, rx: 3, class: 'left' }, it.g);
        it.due = el('path', { d: 'M0 17v14', class: 'due' }, it.g);
      });
      let delivery = 14, view = 'out';

      // The same rules as Plumb's database views
      const work = () => items.forEach(it => {
        it.days = it.sold > 0 ? Math.floor(it.stock * WINDOW / it.sold) : null;
        it.risk = it.days !== null && it.days < delivery ? Math.round(it.sold / WINDOW * (delivery - it.days)) : 0;
        it.state = it.stock <= 0 ? 'out of stock' : it.days !== null && it.days <= delivery ? 'order now' : 'order soon';
      });
      const draw = () => {
        work();
        const warning = delivery + 15;
        const list = view === 'out'
          ? items.filter(it => it.days !== null && it.days <= warning).sort((a, b) => b.risk - a.risk || a.days - b.days || b.sold - a.sold)
          : items.filter(it => it.stock > 0 && it.sold <= 0).sort((a, b) => b.since - a.since);
        items.forEach(it => {
          const i = list.indexOf(it), on = i >= 0 && i < SHOWN;
          it.g.style.opacity = on ? 1 : 0;
          it.g.style.transform = `translateY(${46 + (on ? i : SHOWN) * 42}px)`;
          it.g.setAttribute('aria-hidden', !on);
          if (!on) return;
          it.g.setAttribute('class', 'stock-row' + (view === 'idle' ? ' idle' : it.state === 'order soon' ? '' : ' late'));
          it.say.textContent = view === 'idle' ? `${it.stock} in stock, last sold ${it.since} days ago`
            : it.state === 'out of stock' ? it.state : `${it.days} ${it.days === 1 ? 'day' : 'days'} left, ${it.state}`;
          it.fill.setAttribute('width', x(it.days ?? 0) - 10);
          it.due.style.transform = `translateX(${x(delivery)}px)`;
        });
        title.textContent = view === 'out' ? "What's running out?" : "What isn't selling?";
        note.textContent = view === 'out' ? `White mark: a reorder arrives in ${delivery} days` : `Nothing sold in ${WINDOW} days`;
        return list;
      };
      const answer = () => {
        const list = draw();
        if (view === 'idle') return `${list.length} items are in stock but haven't sold in ${WINDOW} days. Plumb says to check why before reordering.`;
        const first = list[0];
        return `${list.length} items, most sales at risk first. ${first.name} has ${first.stock} left and sells about ${Math.round(first.sold * 7 / WINDOW)} a week.`;
      };
      bar.addEventListener('click', e => {
        const b = e.target.closest('button'), a = b?.dataset.a;
        if (!a) return;
        if (a !== 'delivery') { view = a; status.textContent = answer(); return; }
        view = 'out';
        delivery = delivery === 14 ? 30 : 14;
        bar.querySelector('[data-a=delivery]').textContent = delivery === 14 ? 'Make delivery slower' : 'Make delivery faster';
        const list = draw(), mover = items[0];
        status.textContent = delivery === 30
          ? `${mover.name} moves up to number ${list.indexOf(mover) + 1}. Its ${mover.stock} in stock won't last until a delivery 30 days away.`
          : `With delivery in 14 days, ${mover.name} can wait a little: ${mover.stock} in stock lasts ${mover.days} days.`;
      });
      draw();
      status.textContent = 'This furniture shop is made up. Ask a question, or change how long delivery takes.';
    }
  };

  document.querySelectorAll('.widget').forEach(f => builders[f.dataset.w]?.(f));
}
