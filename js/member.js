/**
 * Mantis Labs Corp — Reusable Operator Profile Renderer (member.js)
 * ---------------------------------------------------------------------------
 * 1. Reads ?id=<member> from the browser URL using URLSearchParams.
 * 2. Looks up that operator in window.TEAM_MEMBERS (from team-data.js).
 * 3. Safely builds and injects the DOM nodes using createElement + textContent.
 */

(function () {
  "use strict";

  // Helper: quickly create an element with a class name and optional text
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  // Helper: populate switcher links so users can hop between all 5 operators
  function renderSwitcher(container, members, activeId) {
    container.textContent = "";
    Object.values(members).forEach((person) => {
      const link = el("a", "switcher-pill", person.name);
      link.href = `member.html?id=${encodeURIComponent(person.id)}`;
      if (person.id === activeId) {
        link.classList.add("is-active");
        link.setAttribute("aria-current", "page");
      }
      container.appendChild(link);
    });
  }

  function initMemberThemeControls() {
    const themeApi = window.MantisTheme;
    if (!themeApi) return;

    const themeBtn = document.getElementById("btn-theme");
    const themeLabel = document.getElementById("val-theme");
    const inkBtn = document.getElementById("btn-ink");
    const inkLabel = document.getElementById("val-ink");
    const paletteBtn = document.getElementById("btn-palette");
    const paletteLabel = document.getElementById("val-palette");

    const PALETTES = themeApi.PALETTES;
    const STATIC_PALETTE_PROGRESS = 0.55;

    let state = themeApi.loadState();

    function applyAndSyncLabels() {
      themeApi.applyRootClasses(state.isLight, state.lightInk);
      themeApi.applyAccentTheme(state.palette, STATIC_PALETTE_PROGRESS, state.isLight, state.lightInk);
      if (themeLabel) themeLabel.textContent = state.isLight ? "LIGHT" : "DARK";
      if (inkLabel) inkLabel.textContent = state.lightInk;
      if (paletteLabel) paletteLabel.textContent = state.palette;
    }

    applyAndSyncLabels();

    if (themeBtn) {
      themeBtn.addEventListener("click", () => {
        const nextIsLight = !state.isLight;
        themeApi.runThemeTransition({
          originEl: themeBtn,
          targetIsLight: nextIsLight,
          applyUpdate: () => {
            state.isLight = nextIsLight;
            themeApi.saveState(state);
            applyAndSyncLabels();
          }
        });
      });
    }

    if (inkBtn) {
      inkBtn.addEventListener("click", () => {
        state.lightInk = state.lightInk === "EMERALD" ? "BLACK" : "EMERALD";
        themeApi.saveState(state);
        applyAndSyncLabels();
      });
    }

    if (paletteBtn) {
      paletteBtn.addEventListener("click", () => {
        const idx = PALETTES.indexOf(state.palette);
        state.palette = PALETTES[(idx + 1) % PALETTES.length];
        themeApi.saveState(state);
        applyAndSyncLabels();
      });
    }

    // Stay synced across browser Back/Forward cache restores and other open tabs
    window.addEventListener("storage", () => {
      state = themeApi.loadState();
      applyAndSyncLabels();
    });

    window.addEventListener("pageshow", () => {
      state = themeApi.loadState();
      applyAndSyncLabels();
    });
  }

  function initMemberRevealAnimations() {
    const targets = Array.from(
      document.querySelectorAll(
        "#profile-window .operator-hero, #profile-window .timeline-item, #profile-window .project-card, #profile-window .skill-group, #profile-window .edu-card"
      )
    );
    if (targets.length === 0) return;

    const reducedMotion = Boolean(
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
    if (reducedMotion || typeof window.IntersectionObserver !== "function") {
      return;
    }

    const vh = window.innerHeight || document.documentElement.clientHeight || 900;
    targets.forEach((node, idx) => {
      node.classList.add("member-reveal", `m-d${Math.min(4, idx % 5)}`);
      const rect = node.getBoundingClientRect();
      if (rect.top < vh + 120 && rect.bottom > -80) {
        node.classList.add("is-revealed");
      }
    });

    document.documentElement.classList.add("member-wipe-ready");

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0,
        rootMargin: "120px 0px 180px 0px"
      }
    );

    targets.forEach((node) => {
      if (!node.classList.contains("is-revealed")) {
        observer.observe(node);
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initMemberThemeControls();
    const members = window.TEAM_MEMBERS || {};

    // Step 1: Parse the URL query string (e.g., "?id=raam")
    const params = new URLSearchParams(window.location.search);
    const rawId = params.get("id");
    // Normalize to lowercase + trimmed so "?id=Raam" still resolves cleanly; guard against Object.prototype keys
    const memberId = rawId ? rawId.trim().toLowerCase() : "";
    const member = Object.prototype.hasOwnProperty.call(members, memberId) ? members[memberId] : null;

    const profileWindow = document.getElementById("profile-window");
    const notFoundWindow = document.getElementById("not-found-window");

    // Step 2: Handle missing or unknown ?id= gracefully
    if (!member) {
      profileWindow.classList.add("is-hidden");
      notFoundWindow.classList.remove("is-hidden");
      document.title = "Operator Not Found — Mantis Labs Corp";

      const msg = document.getElementById("not-found-msg");
      msg.textContent = memberId
        ? `No operator matched ID "${memberId}". Select an active operator below:`
        : "No operator ID was provided in the URL. Select an active operator below:";

      renderSwitcher(document.getElementById("not-found-links"), members, "");
      return;
    }

    // Step 3: Populate browser tab title & terminal header metadata
    document.title = `${member.name} (${member.badge}) — Mantis Labs Corp`;
    document.getElementById("window-title").textContent = `OPERATOR // ${member.handle}`;
    document.getElementById("member-status").textContent = member.status;
    document.getElementById("member-name").textContent = member.name;
    document.getElementById("member-badge").textContent = member.badge;
    document.getElementById("member-title").textContent = member.title;
    document.getElementById("member-location").textContent = member.location;
    document.getElementById("member-bio").textContent = member.bio;
    document.getElementById("footer-status").textContent =
      `> DOSSIER_STATUS: ${member.name.toUpperCase()} VERIFIED · ${member.badge}`;

    // Step 4: Render Highlight Chips
    const highlightsEl = document.getElementById("member-highlights");
    highlightsEl.textContent = "";
    member.highlights.forEach((item) => {
      highlightsEl.appendChild(el("li", "highlight-chip", item));
    });

    // Step 5: Render External / Contact Links (strict protocol allowlist)
    const linksEl = document.getElementById("member-links");
    linksEl.textContent = "";
    member.links.forEach((item) => {
      if (!item || typeof item.href !== "string" || !/^(https?:\/\/|mailto:|index\.html)/i.test(item.href)) {
        return;
      }
      const a = el("a", "social-link", `[ ${item.label} ]`);
      a.href = item.href;
      // Open external http(s) links in a new tab safely
      if (/^https?:\/\//i.test(item.href)) {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
      linksEl.appendChild(a);
    });

    // Step 6: Configure the Download Resume button (gracefully mark pending if PDF file isn't uploaded yet)
    const resumeBtn = document.getElementById("download-resume-btn");
    function setResumePending() {
      resumeBtn.removeAttribute("href");
      resumeBtn.removeAttribute("download");
      resumeBtn.classList.add("is-disabled");
      resumeBtn.setAttribute("aria-disabled", "true");
      resumeBtn.textContent = "[ RESUME PDF PENDING ]";
    }

    if (member.resumeUrl) {
      const safeResumeHref = encodeURI(member.resumeUrl);
      resumeBtn.href = safeResumeHref;
      resumeBtn.setAttribute("download", member.resumeUrl);
      resumeBtn.classList.remove("is-disabled");
      resumeBtn.removeAttribute("aria-disabled");

      // Verify same-origin PDF exists so visitors never hit a broken 404 download
      fetch(safeResumeHref, { method: "HEAD" })
        .then((res) => {
          if (!res.ok) setResumePending();
        })
        .catch(() => {
          setResumePending();
        });
    } else {
      setResumePending();
    }

    // Step 7: Render Experience Timeline
    const expEl = document.getElementById("experience-list");
    expEl.textContent = "";
    member.experience.forEach((job) => {
      const card = el("div", "timeline-item");

      const head = el("div", "item-head");
      head.appendChild(el("h3", "item-title", job.role));
      head.appendChild(el("span", "item-period", job.period));

      card.appendChild(head);
      card.appendChild(el("div", "item-subtitle", job.org));

      const ul = el("ul", "bullet-list");
      job.points.forEach((pt) => ul.appendChild(el("li", "", pt)));
      card.appendChild(ul);

      expEl.appendChild(card);
    });

    // Step 8: Render Key Projects
    const projectsEl = document.getElementById("projects-list");
    projectsEl.textContent = "";
    member.projects.forEach((proj) => {
      const card = el("div", "project-card");

      const head = el("div", "project-head");
      head.appendChild(el("h3", "project-name", proj.name));
      head.appendChild(el("span", "project-tag", proj.tag));

      card.appendChild(head);
      card.appendChild(el("p", "project-summary", proj.summary));
      card.appendChild(el("div", "project-stack", proj.stack.join(" · ").toUpperCase()));

      projectsEl.appendChild(card);
    });

    // Step 9: Render Categorized Technical Skills
    const skillsEl = document.getElementById("skills-list");
    skillsEl.textContent = "";
    member.skills.forEach((group) => {
      const box = el("div", "skill-group");
      box.appendChild(el("h3", "skill-category", group.category));

      const tagsWrap = el("div", "skill-tags");
      group.items.forEach((skill) => tagsWrap.appendChild(el("span", "skill-tag", skill)));

      box.appendChild(tagsWrap);
      skillsEl.appendChild(box);
    });

    // Step 10: Render Education Records
    const eduEl = document.getElementById("education-list");
    eduEl.textContent = "";
    member.education.forEach((edu) => {
      const card = el("div", "edu-card");

      const head = el("div", "item-head");
      head.appendChild(el("h3", "item-title", edu.degree));
      head.appendChild(el("span", "item-period", edu.period));

      card.appendChild(head);
      card.appendChild(el("div", "item-subtitle", edu.school));
      if (edu.details) {
        card.appendChild(el("p", "edu-details", edu.details));
      }

      eduEl.appendChild(card);
    });

    // Step 11: Render Quick Operator Switcher
    renderSwitcher(document.getElementById("roster-switcher-links"), members, member.id);

    // Step 12: Smooth GPU-only diagonal entrance reveals across profile sections
    initMemberRevealAnimations();
  });
})();
