const STEPS = Array.from({ length: 21 }, (_, index) => index / 20);

export function createStage({ canvas, world, start, stop }) {
  const hosts = new Map();
  let current = null;

  function keepStill({ still }) {
    world.redraw();
    still.width = canvas.width;
    still.height = canvas.height;
    still.getContext('2d').drawImage(canvas, 0, 0);
  }

  function move(host) {
    if (current) {
      keepStill(current);
      current.driver.leave();
    }
    current = host;
    host.still.before(canvas);
    host.still.after(canvas);
    host.element.classList.add('filled');
    world.resize();
    host.driver.enter();
  }

  function choose() {
    const best = [...hosts.values()].reduce((top, host) => (host.shown > top.shown ? host : top));
    if (best !== current && best.shown > (current?.shown ?? 0) * 1.15) move(best);
    if (current?.shown > 0) start(); else stop();
  }

  const watcher = new IntersectionObserver(entries => {
    for (const entry of entries) hosts.get(entry.target).shown = entry.intersectionRect.height;
    choose();
  }, { threshold: STEPS });
  const ruler = new ResizeObserver(entries => {
    if (!entries.some(entry => entry.target === current?.element)) return;
    world.resize();
    current.driver.resize?.();
  });

  return {
    add(element, driver) {
      const still = document.createElement('canvas');
      still.className = 'still';
      still.setAttribute('aria-hidden', 'true');
      element.prepend(still);
      const host = { element, driver, still, shown: 0 };
      hosts.set(element, host);
      watcher.observe(element);
      ruler.observe(element);
      return host;
    },
    show(host) { if (current !== host) move(host); },
    get driver() { return current?.driver; }
  };
}
