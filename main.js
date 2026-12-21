{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  // Same queries as styles.css: flow is any phone layout, stacked is a phone held upright
  const flow = matchMedia('(max-width: 800px), (max-height: 500px)');
  const stacked = matchMedia('(max-width: 800px) and (min-height: 501px)');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const range = (p, a, b) => clamp((p - a) / (b - a));
  const ease = t => 1 - (1 - t) ** 3;

  document.documentElement.classList.add('js');
  const scenes = [...document.querySelectorAll('.scene')];
  const q = (s, sel) => s.querySelector(sel);
  const hero = q(document, '.hero'), work = q(document, '.work'), proc = q(document, '.process'), brain = q(document, '.brain'), exp = q(document, '.exp'), contact = q(document, '.contact');
  const projs = [...work.querySelectorAll('.proj')];
  const items = [...exp.querySelectorAll('.items li')];
  const trail = contact.querySelector('.trail'), jet = contact.querySelector('.jet'), trailLen = trail.getTotalLength();
  jet.setAttribute('transform', 'translate(40 330)');
  const steps = [...proc.querySelectorAll('.steps li')], nodes = [...proc.querySelectorAll('.nodes g')], arts = [...proc.querySelectorAll('.art')];
  const loopOn = q(proc, '.track-on'), loopLen = loopOn.getTotalLength(), pb = q(proc, '.pb');
  // Where each step's node sits along the loop, as a share of its length
  const at = [0, 150, 300, 642.7, 792.7, 942.7, 1285.4].map(d => d / 1285.4);
  loopOn.style.strokeDasharray = `${loopLen} ${loopLen}`;
  const setStep = (i, x) => {
    steps.forEach((el, n) => el.classList.toggle('on', n === i));
    arts.forEach((el, n) => el.classList.toggle('on', n === i));
    nodes.forEach((el, n) => { el.classList.toggle('on', n === i); el.classList.toggle('done', n < i); });
    const seg = Math.min(5, Math.floor(x)), f = at[seg] + (at[seg + 1] - at[seg]) * ease(clamp(x - seg));
    loopOn.style.strokeDashoffset = loopLen * (1 - f);
    pb.classList.toggle('on', x > 5.85);
  };
  const bSteps = [...brain.querySelectorAll('.steps li')], bArts = [...brain.querySelectorAll('.art')], map = q(brain, '.map');
  const design = q(brain, '[data-k=design]'), rules = q(brain, '[data-k=rules]'), files = [...brain.querySelectorAll('.file')];
  const setBrain = i => {
    bSteps.forEach((el, n) => el.classList.toggle('on', n === i));
    bArts.forEach((el, n) => el.classList.toggle('on', n === i));
    map.classList.toggle('s0', i === 0);
    files.forEach(f => f.classList.toggle('hot', i === 0 || (i === 2 && f === rules)));
    design.classList.toggle('hot', i === 1);
  };

  const enter = s => clamp(1 - s.getBoundingClientRect().top / innerHeight);
  // head is the part of a scene that scrolls past before its stage pins (phones only)
  const progress = (s, head = 0) => {
    const r = s.getBoundingClientRect();
    return clamp((-r.top - head) / Math.max(1, r.height - innerHeight - head));
  };
  const heads = new Map();
  const measure = () => [proc, brain].forEach(s => {
    const head = flow.matches && !reduce.matches ? q(s, '.steps').offsetTop - 24 : 0;
    heads.set(s, head);
    s.style.setProperty('--head', `${head}px`);
  });

  // The stage of a finished scene sinks back while the next one rises over it
  const exit = (s, p, last) => {
    const t = last || (flow.matches && s !== hero) ? 0 : ease(range(p, .82, 1));
    const st = q(s, '.stage');
    st.style.transform = t ? `scale(${1 - t * .08})` : '';
    st.style.borderRadius = t ? `${t * 24}px` : '';
  };

  const draw = () => {
    if (reduce.matches) { setStep(6, 6); setBrain(-1); q(proc, '.loop').setAttribute('viewBox', '0 0 600 300'); return; }
    let p;

    p = progress(hero);
    const open = ease(range(p, .05, .6));
    const media = q(hero, '.media'), copy = q(hero, '.copy'), cap = q(hero, '.caption');
    // Upright phones: the photo starts just under the text, moved down so Matthew's face stays in view
    const w = media.offsetWidth, h0 = media.offsetHeight, cut = copy.offsetTop + copy.offsetHeight + 24;
    const imgH = Math.max(h0, w * 1852 / 1200), headTop = (h0 - imgH) * .62 + imgH * .53;
    const drop = stacked.matches ? Math.max(0, cut + 16 - headTop) * (1 - open) : 0;
    media.style.clipPath = stacked.matches
      ? `inset(${cut * (1 - open)}px 0 0 0)`
      : `inset(0 0 0 ${54 * (1 - open)}%)`;
    // While the photo sits in the right half, slide it so Matthew is centred in that half
    const shift = stacked.matches ? 0 : 27 * (1 - open);
    q(media, 'img').style.transform = `translate(${shift}vw, ${drop}px) scale(${1.12 - .12 * open})`;
    const fade = range(p, .05, .4);
    copy.style.opacity = 1 - fade;
    copy.style.transform = `translateY(${-48 * fade}px)`;
    const c = range(p, .6, .72);
    cap.style.opacity = c;
    cap.style.transform = `translateY(${16 * (1 - c)}px)`;
    exit(hero, p);

    p = progress(work);
    const i = Math.min(projs.length - 1, Math.floor(range(p, .02, .86) * projs.length));
    projs.forEach((el, n) => el.classList.toggle('on', n === i));
    exit(work, p);

    p = progress(proc, heads.get(proc));
    const x = range(p, .03, .9) * 6;
    // Each step holds still for most of its stretch, then the line runs on to the next node
    const xi = Math.floor(x), held = xi + clamp((x - xi - .55) / .45);
    setStep(Math.min(5, xi), held);
    exit(proc, p);

    p = progress(brain, heads.get(brain));
    setBrain(Math.min(2, Math.floor(range(p, .03, .88) * 3)));
    exit(brain, p);

    p = progress(exp);
    let e = enter(exp);
    const reveal = ease(range(e, .15, 1));
    const em = q(exp, '.media');
    em.style.clipPath = flow.matches ? '' : `inset(${100 * (1 - reveal)}% 0 0 0)`;
    q(em, 'img').style.transform = `scale(${1.2 - .2 * reveal})`;
    const h = q(exp, 'h2'), hv = range(e, .5, 1);
    h.style.opacity = hv; h.style.transform = `translateY(${24 * (1 - hv)}px)`;
    items.forEach((li, n) => {
      // On phones each entry appears as it scrolls into view, since the list is taller than the screen
      const v = flow.matches
        ? ease(clamp((innerHeight - li.getBoundingClientRect().top) / (innerHeight * .25)))
        : ease(range(e + p, .7 + n * .15, 1 + n * .15));
      li.style.opacity = v;
      li.style.transform = `translateY(${32 * (1 - v)}px)`;
      li.style.setProperty('--v', v);
    });
    exit(exp, p);

    p = progress(contact);
    e = enter(contact);
    const cc = q(contact, '.copy'), cv = range(e, .5, 1);
    cc.style.opacity = cv; cc.style.transform = `translateY(${32 * (1 - cv)}px)`;
    // The paper plane follows its trail as the scene scrolls in
    const k = ease(flow.matches ? range(e, .3, 1) : range(e + p, .3, 1.6)), at = trail.getPointAtLength(k * trailLen), ahead = trail.getPointAtLength(Math.min(trailLen, k * trailLen + 2));
    jet.setAttribute('transform', `translate(${at.x} ${at.y}) rotate(${Math.atan2(ahead.y - at.y, ahead.x - at.x) * 180 / Math.PI})`);
  };

  let queued = false;
  const tick = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; draw(); }); } };
  addEventListener('scroll', tick, { passive: true });
  addEventListener('resize', () => { measure(); tick(); });
  document.fonts?.ready.then(() => { measure(); tick(); });
  reduce.addEventListener('change', () => location.reload());
  measure();
  draw();

  // Nav links jump to the point in each scene where its content is fully shown
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const s = document.querySelector(a.getAttribute('href'));
    if (!s || reduce.matches) return;
    e.preventDefault();
    const stop = flow.matches ? 0 : { top: 0, work: .1, process: .04, brain: .04, experience: .6, contact: .9 }[s.id] ?? 0;
    scrollTo({ top: s.offsetTop + stop * (s.offsetHeight - innerHeight), behavior: 'smooth' });
  }));
}
