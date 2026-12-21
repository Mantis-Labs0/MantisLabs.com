// Mantis Labs Corp — Responsive App Controller (v4)

(() => {
  const data = window.MANTIS_DATA;
  if (!data) return;

  const capGrid = document.getElementById("capabilities-grid");
  const teamGrid = document.getElementById("team-grid");
  const filterBtns = document.querySelectorAll(".filter-btn");
  const toggleDepthBtn = document.getElementById("toggle-depth");
  const toggleWireframeBtn = document.getElementById("toggle-wireframe");
  const toggleDepthMobile = document.getElementById("toggle-depth-mobile");
  const toggleWireframeMobile = document.getElementById("toggle-wireframe-mobile");
  const menuToggle = document.getElementById("menu-toggle");
  const mobileNav = document.getElementById("mobile-nav");
  const contactForm = document.getElementById("contact-form");
  const formStatus = document.getElementById("form-status");

  // Modal elements
  const modal = document.getElementById("member-modal");
  const modalDiscipline = document.getElementById("modal-discipline");
  const modalName = document.getElementById("modal-name");
  const modalRole = document.getElementById("modal-role");
  const modalRadar = document.getElementById("modal-radar");
  const modalBars = document.getElementById("modal-bars");
  const modalStack = document.getElementById("modal-stack");

  function renderCapabilities() {
    if (!capGrid) return;
    capGrid.innerHTML = data.capabilities
      .map(
        (cap) => `
        <article class="card layer-wrap" data-tilt data-tilt-max="6">
          <span class="card-index layer-z-sm">${cap.index}</span>
          <h3 class="layer-z-md">${cap.title}</h3>
          <p class="layer-z-sm">${cap.summary}</p>
          <ul class="bare-list layer-z-xs">
            ${cap.items.map((item) => `<li>${item}</li>`).join("")}
          </ul>
        </article>
      `
      )
      .join("");
    window.initTiltCards(capGrid);
  }

  function renderStatBars(stats) {
    return Object.entries(stats)
      .map(
        ([label, val]) => `
        <div class="stat-row">
          <span>${label}</span>
          <div class="stat-track">
            <div class="stat-fill" style="--val: ${val}%"></div>
          </div>
          <span class="stat-val">${val}</span>
        </div>
      `
      )
      .join("");
  }

  function renderTeam(filter = "all") {
    if (!teamGrid) return;
    const filtered =
      filter === "all"
        ? data.team
        : data.team.filter((m) => m.discipline === filter);

    teamGrid.innerHTML = filtered
      .map(
        (m) => `
        <article class="card member-card layer-wrap" tabindex="0" role="button"
                 aria-label="Inspect tech stats for ${m.name}"
                 data-member-id="${m.id}" data-tilt data-tilt-max="6">
          <div class="member-top layer-z-md">
            <div>
              <h3>${m.name}</h3>
              <p class="member-role">${m.role}</p>
            </div>
            <span class="member-badge">${m.badge}</span>
          </div>
          <div class="stat-list layer-z-sm">
            ${renderStatBars(m.stats)}
          </div>
          <div class="tag-row layer-z-xs">
            ${m.stack.map((t) => `<span class="tag">${t}</span>`).join("")}
          </div>
        </article>
      `
      )
      .join("");

    teamGrid.querySelectorAll("[data-member-id]").forEach((card) => {
      const open = () => openMemberModal(card.dataset.memberId);
      card.addEventListener("click", open);
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          open();
        }
      });
    });

    window.initTiltCards(teamGrid);
  }

  function buildRadarSVG(stats) {
    const entries = Object.entries(stats);
    const n = entries.length;
    const size = 240;
    const cx = size / 2;
    const cy = size / 2;
    const radius = 82;

    const pointAt = (i, r) => {
      const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
      return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
    };

    const gridPolys = [0.25, 0.5, 0.75, 1]
      .map((level) => {
        const pts = entries
          .map((_, i) => pointAt(i, radius * level).join(","))
          .join(" ");
        return `<polygon points="${pts}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="1" />`;
      })
      .join("");

    const axes = entries
      .map((_, i) => {
        const [x, y] = pointAt(i, radius);
        return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="rgba(255,255,255,0.12)" stroke-width="1" />`;
      })
      .join("");

    const dataPts = entries
      .map(([, val], i) => pointAt(i, (radius * val) / 100).join(","))
      .join(" ");

    const dots = entries
      .map(([, val], i) => {
        const [x, y] = pointAt(i, (radius * val) / 100);
        return `<circle cx="${x}" cy="${y}" r="3.5" fill="#ffb067" />`;
      })
      .join("");

    const labels = entries
      .map(([label], i) => {
        const [x, y] = pointAt(i, radius + 22);
        return `<text x="${x}" y="${y}" fill="#a8b0be" font-family="monospace" font-size="10" text-anchor="middle" dominant-baseline="middle">${label}</text>`;
      })
      .join("");

    return `
      <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="Skill radar chart">
        ${gridPolys}
        ${axes}
        <polygon points="${dataPts}" fill="rgba(255, 154, 66, 0.22)" stroke="#ff9a42" stroke-width="2" />
        ${dots}
        ${labels}
      </svg>
    `;
  }

  function openMemberModal(id) {
    const member = data.team.find((m) => m.id === id);
    if (!member || !modal) return;

    modalDiscipline.textContent = `${member.disciplineLabel} · ${member.badge}`;
    modalName.textContent = member.name;
    modalRole.textContent = `${member.role} — ${member.summary}`;
    modalRadar.innerHTML = buildRadarSVG(member.stats);
    modalBars.innerHTML = renderStatBars(member.stats);
    modalStack.innerHTML = member.stack
      .map((t) => `<span class="tag">${t}</span>`)
      .join("");

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
  }

  // Sync desktop + mobile toggle buttons
  function syncDepthToggles() {
    const enabled = document.body.classList.toggle("depth-enabled");
    [toggleDepthBtn, toggleDepthMobile].forEach((btn) => {
      if (!btn) return;
      btn.setAttribute("aria-pressed", String(enabled));
      btn.textContent = enabled ? "3D: ON" : "3D: OFF";
    });
  }

  function syncGridToggles() {
    const enabled = document.body.classList.toggle("show-grid");
    [toggleWireframeBtn, toggleWireframeMobile].forEach((btn) => {
      if (!btn) return;
      btn.setAttribute("aria-pressed", String(enabled));
      btn.textContent = enabled ? "Grid: ON" : "Grid: OFF";
    });
  }

  function closeMobileNav() {
    if (!mobileNav || !menuToggle) return;
    mobileNav.hidden = true;
    menuToggle.setAttribute("aria-expanded", "false");
  }

  menuToggle?.addEventListener("click", () => {
    if (!mobileNav) return;
    const isOpen = mobileNav.hidden;
    mobileNav.hidden = !isOpen;
    menuToggle.setAttribute("aria-expanded", String(isOpen));
  });

  mobileNav?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", closeMobileNav);
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 860) closeMobileNav();
  });

  // Filter buttons
  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      filterBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      renderTeam(btn.dataset.filter);
    });
  });

  // Modal close listeners
  document.querySelectorAll("[data-close-modal]").forEach((el) => {
    el.addEventListener("click", closeModal);
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (modal && !modal.hidden) closeModal();
      closeMobileNav();
    }
  });

  // Header & mobile toggles
  toggleDepthBtn?.addEventListener("click", syncDepthToggles);
  toggleDepthMobile?.addEventListener("click", syncDepthToggles);
  toggleWireframeBtn?.addEventListener("click", syncGridToggles);
  toggleWireframeMobile?.addEventListener("click", syncGridToggles);

  // Contact form stub
  contactForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!contactForm.checkValidity()) {
      formStatus.textContent = "Please complete all required fields.";
      return;
    }
    const name = new FormData(contactForm).get("name");
    formStatus.textContent = `Demo received for ${name}. Ready to wire a real backend in Phase 2.`;
    contactForm.reset();
  });

  // Initial mount
  renderCapabilities();
  renderTeam("all");
  window.initTiltCards(document);
})();
