// Schedule animation work only while its actual layout is visible and motion is allowed.
export function observeAutoplayActivity(
  element: HTMLElement | undefined,
  onChange: (active: boolean) => void,
) {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const visible = () => {
    if (!element) return true;
    if (!element.getClientRects().length) return false;
    const bounds = element.getBoundingClientRect();
    return (
      bounds.bottom > 0 &&
      bounds.top < window.innerHeight &&
      bounds.right > 0 &&
      bounds.left < window.innerWidth
    );
  };
  let inView = visible();
  let previous: boolean | undefined;
  let disposed = false;
  const update = () => {
    if (disposed) return;
    const active = inView && !document.hidden && !motion.matches;
    if (active !== previous) {
      previous = active;
      onChange(active);
    }
  };
  const refresh = () => {
    inView = visible();
    update();
  };
  const observer =
    element && typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver((entries) => {
          const entry = entries.find((item) => item.target === element);
          if (!entry || disposed) return;
          inView = entry.isIntersecting;
          update();
        })
      : undefined;
  observer?.observe(element!);
  document.addEventListener("visibilitychange", refresh);
  motion.addEventListener("change", refresh);
  if (element && !observer) {
    window.addEventListener("scroll", refresh, { passive: true });
    window.addEventListener("resize", refresh);
  }
  update();
  return () => {
    disposed = true;
    observer?.disconnect();
    document.removeEventListener("visibilitychange", refresh);
    motion.removeEventListener("change", refresh);
    if (element && !observer) {
      window.removeEventListener("scroll", refresh);
      window.removeEventListener("resize", refresh);
    }
  };
}

export function startVisibleInterval(
  element: HTMLElement | null,
  advance: () => void,
  delay: number,
) {
  if (!element) return () => {};
  let timer: number | undefined;
  const stop = () => {
    if (timer !== undefined) window.clearInterval(timer);
    timer = undefined;
  };
  const disconnect = observeAutoplayActivity(element, (active) => {
    stop();
    if (active) timer = window.setInterval(advance, delay);
  });
  return () => {
    disconnect();
    stop();
  };
}
