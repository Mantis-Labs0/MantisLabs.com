// Mantis Labs Corp — Editable Bare-Bones Data Store
// Update member names, stack tags, and baseline tech stat scores (0–100) anytime.

window.MANTIS_DATA = {
  capabilities: [
    {
      index: "CAP 01",
      title: "Websites & Web Platforms",
      summary:
        "Fast, accessible marketing sites, company portals, and interactive web applications built for clear business identity.",
      items: ["Responsive Architecture", "Interactive Semi-3D UI", "Performance & SEO Basics"]
    },
    {
      index: "CAP 02",
      title: "Apps & Mobile Products",
      summary:
        "Cross-platform mobile and desktop applications engineered for visual parity, speed, and everyday reliability.",
      items: ["Android & iOS Parity", "Desktop Tools", "Offline-First Workflows"]
    },
    {
      index: "CAP 03",
      title: "Services & Business Systems",
      summary:
        "Custom internal tools, automation pipelines, and hardware/signal integrations tailored for B2B operations.",
      items: ["Dashboards & Admin Systems", "Audio / Signal Processing", "Documentation & Rollout"]
    }
  ],

  // NOTE: Tech stat numbers below are editable bare-bones baselines for layout review.
  team: [
    {
      id: "raam",
      name: "Raam",
      badge: "CO-FOUNDER",
      discipline: "fullstack",
      disciplineLabel: "Full-Stack",
      role: "Full-Stack Developer & Product Engineering",
      summary:
        "Leads cross-platform architecture, product shipping, and system design across Mantis Labs builds.",
      stack: ["Full-Stack", "Mobile / Cross-Platform", "AI / CV", "System Design"],
      stats: {
        Frontend: 88,
        Backend: 86,
        Systems: 84,
        "UI/UX": 82,
        Planning: 85
      }
    },
    {
      id: "tanmay",
      name: "Tanmay",
      badge: "CO-FOUNDER",
      discipline: "fullstack",
      disciplineLabel: "Full-Stack",
      role: "Full-Stack Developer",
      summary:
        "Builds scalable web applications, backend APIs, and end-to-end client delivery pipelines.",
      stack: ["Frontend", "APIs & Backend", "Databases", "Deployment"],
      stats: {
        Frontend: 85,
        Backend: 88,
        Systems: 78,
        "UI/UX": 72,
        Planning: 80
      }
    },
    {
      id: "neil",
      name: "Neil Bapat",
      badge: "CO-FOUNDER",
      discipline: "entc",
      disciplineLabel: "ENTC & Hardware",
      role: "ENTC · Digital Audio & Signal Integration",
      summary:
        "Specializes in digital audio processing, real-time signal integration, and hardware-software bridging.",
      stack: ["DSP / Audio", "Signal Integration", "ENTC", "Embedded"],
      stats: {
        Frontend: 62,
        Backend: 78,
        Systems: 92,
        "UI/UX": 64,
        Planning: 80
      }
    },
    {
      id: "parshwa",
      name: "Parshwa",
      badge: "CO-FOUNDER",
      discipline: "design",
      disciplineLabel: "Design & Planning",
      role: "Graphic Designer & UI/UX Specialist",
      summary:
        "Crafts visual identity, typography systems, and intuitive UI/UX flows across web and app deliverables.",
      stack: ["Brand Identity", "UI/UX", "Design Systems", "Prototyping"],
      stats: {
        Frontend: 74,
        Backend: 52,
        Systems: 60,
        "UI/UX": 95,
        Planning: 84
      }
    },
    {
      id: "entc-core",
      name: "ENTC Core Logic Lead",
      badge: "NAME TBD",
      discipline: "entc",
      disciplineLabel: "ENTC & Hardware",
      role: "Core Logic & Board-Level Integration",
      summary:
        "Handles low-level core logic, PCB/board-level integration, and reliable hardware interfacing.",
      stack: ["Core Logic", "Board Integration", "Electronics", "Testing"],
      stats: {
        Frontend: 55,
        Backend: 74,
        Systems: 94,
        "UI/UX": 58,
        Planning: 78
      }
    },
    {
      id: "docs-lead",
      name: "Docs & Planning Lead",
      badge: "NAME TBD",
      discipline: "design",
      disciplineLabel: "Design & Planning",
      role: "Technical Documentation & Project Planning",
      summary:
        "Structures technical specs, client onboarding documentation, timelines, and delivery milestones.",
      stack: ["Tech Docs", "Roadmaps", "QA Specs", "Coordination"],
      stats: {
        Frontend: 68,
        Backend: 70,
        Systems: 72,
        "UI/UX": 76,
        Planning: 94
      }
    }
  ]
};
