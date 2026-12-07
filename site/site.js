// Motion only: the page and its demo work without this file.
document.documentElement.classList.add("js");
document.addEventListener("DOMContentLoaded", () => {
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); seen.unobserve(e.target); }
  }, { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll("[data-reveal]").forEach((el) => {
    const group = [...el.parentElement.children].filter((c) => c.hasAttribute("data-reveal"));
    el.classList.add(`wait-${Math.min(group.indexOf(el), 5)}`);
    seen.observe(el);
  });

  // A new opponent, a new build: the smith strikes.
  const smith = document.querySelector(".smith");
  document.querySelector(".foes")?.addEventListener("change", () => {
    smith.classList.remove("strike");
    void smith.offsetWidth; // restart the animation
    smith.classList.add("strike");
  });
});
