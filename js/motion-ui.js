/* =====================================================================
   Motion in the interface (Motion, js/vendor/motion.min.js, MIT): springs that can be interrupted.
   A new click starts from wherever things are on screen right now, so nothing jumps.
   - layoutSpring: elements glide from where they were to where the layout puts them (FLIP)
   - heightSpring: content opens and closes in its height (folding groups and pages)
   - viewMorph: one element grows into the next view (a design in the list → the editor), with the
     browser's view transitions
   With "reduce motion" set in the system, everything simply changes.
   ===================================================================== */
const MOTION_OK = () => !!window.Motion && !matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPRING = { type: 'spring', stiffness: 520, damping: 40, mass: 1 };
const SPRING_SOFT = { type: 'spring', stiffness: 380, damping: 34, mass: 1 };

/* change the layout with update(), and let els glide from their old places to the new ones */
function layoutSpring(els, update, opts = SPRING) {
  if (!MOTION_OK()) return update();
  els = [...els];
  const before = new Map(els.map((el) => [el, el.getBoundingClientRect()]));
  for (const el of els) {
    el._lay?.stop();
    el.style.transform = '';
  }
  update();
  for (const el of els) {
    const a = before.get(el),
      b = el.getBoundingClientRect();
    const dx = a.left - b.left,
      dy = a.top - b.top;
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) continue;
    el._lay = Motion.animate(el, { x: [dx, 0], y: [dy, 0] }, opts);
    el._lay.then(
      () => (el.style.transform = ''),
      () => {},
    );
  }
}
/* the height of an element springs from what it shows now to its natural height (open) or to nothing
   (closed); done() runs when it is closed */
function heightSpring(el, open, done, opts = SPRING_SOFT) {
  if (!el) return done && done();
  if (!MOTION_OK()) return done && done();
  const now = el.getBoundingClientRect().height;
  el._fold?.stop();
  el.style.height = '';
  el.style.overflow = '';
  const full = open ? el.getBoundingClientRect().height : 0,
    from = open && !el._folding ? 0 : now;
  el._folding = true;
  el.style.overflow = 'hidden';
  const a = (el._fold = Motion.animate(
    el,
    { height: [from + 'px', full + 'px'], opacity: open ? [from ? 1 : 0.2, 1] : [1, 0.2] },
    opts,
  ));
  a.then(
    () => {
      if (el._fold !== a) return;
      el._folding = false;
      el.style.height = '';
      el.style.overflow = '';
      el.style.opacity = '';
      if (done) done();
    },
    () => {},
  );
}
/* the height of a section springs from what it was to what it is after update() (the template row) */
function boxSpring(el, update, opts = SPRING) {
  if (!MOTION_OK()) return update();
  const h0 = el.getBoundingClientRect().height;
  el._box?.stop();
  el.style.height = '';
  update();
  const h1 = el.getBoundingClientRect().height;
  if (Math.abs(h1 - h0) < 1) return;
  el.style.overflow = 'hidden';
  const a = (el._box = Motion.animate(el, { height: [h0 + 'px', h1 + 'px'] }, opts));
  a.then(
    () => {
      if (el._box !== a) return;
      el.style.height = '';
      el.style.overflow = '';
    },
    () => {},
  );
}
/* from: the element that grows into the next view; update() builds that view (it may be async);
   to(): the element it becomes there */
async function viewMorph(from, update, to) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return update();
  from.style.viewTransitionName = 'morph';
  let target = null;
  const t = document.startViewTransition(async () => {
    from.style.viewTransitionName = '';
    await update();
    target = to && to();
    if (target) target.style.viewTransitionName = 'morph';
  });
  try {
    await t.finished;
  } catch (_) {
    /* skipped (e.g. the tab was hidden): the new view is there anyway */
  } finally {
    if (target) target.style.viewTransitionName = '';
    from.style.viewTransitionName = '';
  }
}
