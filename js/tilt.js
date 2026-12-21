// Mantis Labs Corp — Pointer-Driven CSS 3D Tilt Controller

window.initTiltCards = function initTiltCards(root = document) {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced) return;

  const cards = root.querySelectorAll("[data-tilt]");
  cards.forEach((card) => {
    if (card.dataset.tiltBound) return;
    card.dataset.tiltBound = "true";

    const maxTilt = parseFloat(card.dataset.tiltMax || "7");

    card.addEventListener("pointermove", (e) => {
      if (!document.body.classList.contains("depth-enabled")) return;
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rx = (0.5 - py) * maxTilt * 2;
      const ry = (px - 0.5) * maxTilt * 2;
      card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    });

    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  });
};
