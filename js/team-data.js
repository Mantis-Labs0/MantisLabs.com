/**
 * Mantis Labs Corp — Core Team Roster Data
 * ---------------------------------------------------------------------------
 * Single source of truth for every operator profile shown on member.html.
 * Each top-level key ("raam", "tanmay", etc.) matches the ?id= query parameter
 * in the URL, e.g. member.html?id=raam
 *
 * To update a member's profile later, simply edit their object below.
 */

window.TEAM_MEMBERS = {
  raam: {
    id: "raam",
    name: "Raam Belsare",
    shortName: "Raam",
    handle: "RAAM.PROFILE",
    badge: "FOUNDER",
    status: "ONLINE",
    title: "Full-Stack & Product Engineering",
    location: "Pune, Maharashtra, India",
    bio: "Cross-platform architecture, AI/CV pipelines, and end-to-end systems shipping. Focused on scalable backend engineering, explainable AI workflows, and shipping deterministic products from prototype to production.",
    highlights: [
      "Best Capstone Project Medal — IIT Mandi (FatigueX)",
      "Creative Excellence Medal — IIT Mandi",
      "7 Certificates — Himshikhar SDE with AI Program"
    ],
    experience: [
      {
        role: "Founder & Full-Stack Engineer",
        org: "Mantis Labs Corp",
        period: "Present",
        points: [
          "Architecting cross-platform web applications, AI/computer-vision pipelines, and end-to-end software systems.",
          "Leading technical direction, system design, and rapid product delivery across the founding team."
        ]
      },
      {
        role: "Software Development Engineering with AI Fellow",
        org: "Indian Institute of Technology (IIT) Mandi — Himshikhar Program",
        period: "2026",
        points: [
          "Completed an intensive 2-month residential Software Development Engineering with AI program.",
          "Led development and collaboration within a multidisciplinary team, winning the Best Capstone Project Medal for FatigueX.",
          "Awarded the Creative Excellence Medal and 7 certificates across software engineering, AI, and leadership."
        ]
      }
    ],
    projects: [
      {
        name: "FatigueX — Workforce Shift & Fatigue Risk System",
        tag: "WINNING CAPSTONE",
        summary: "AI-assisted backend engine identifying employee fatigue risks before shift allocation using rule-based rest checks, Flask REST APIs, Claude AI recommendations with automatic fallback logic, synthetic datasets, and Python unittest suites.",
        stack: ["Python", "Flask", "SQLite", "REST API", "Claude AI", "unittest"]
      },
      {
        name: "SkillSync — AI Resume Analyser & Placement Portal",
        tag: "AI / FULL-STACK",
        summary: "AI-powered resume analyzer and placement portal featuring structured SQL backend workflows, Google Gemini API integration, and a fast, responsive user interface.",
        stack: ["HTMX", "Tailwind CSS", "JavaScript", "FastAPI", "SQL", "Gemini API"]
      },
      {
        name: "ML-Based Karaoke Maker",
        tag: "AI / AUDIO",
        summary: "Automated audio-to-karaoke video generation pipeline combining speech alignment and lyric sync behind an accessible FastAPI web interface, refined to an 80%+ success rate.",
        stack: ["Wav2Vec", "WhisperX", "FFmpeg", "LRCLIB", "Python", "FastAPI"]
      }
    ],
    skills: [
      {
        category: "Languages",
        items: ["Python", "JavaScript (ES6+)", "C"]
      },
      {
        category: "Backend & Databases",
        items: ["Flask", "FastAPI", "REST APIs", "PostgreSQL", "MySQL", "SQLite", "Docker"]
      },
      {
        category: "Frontend",
        items: ["HTML5", "CSS3", "React", "Bootstrap", "jQuery"]
      },
      {
        category: "AI & Engineering",
        items: ["Claude API", "LLM APIs", "Prompt Engineering", "DSA", "OOP", "LLD / HLD", "TDD", "Git & GitHub"]
      },
      {
        category: "Creative & 3D",
        items: ["Blender", "Autodesk Maya", "Photoshop", "Illustrator", "Premiere Pro", "After Effects"]
      }
    ],
    education: [
      {
        degree: "Bachelor of Computer Applications (BCA)",
        school: "Abasaheb Garware College of Arts & Science",
        period: "Expected 2027",
        details: "Core focus on software engineering, databases, and applied AI."
      },
      {
        degree: "Himshikhar Summer Residential Program — SDE with AI",
        school: "Indian Institute of Technology (IIT) Mandi",
        period: "2026",
        details: "Best Capstone Project Medal · Creative Excellence Medal · 7 Certificates."
      }
    ],
    links: [
      { label: "EMAIL", href: "mailto:raambelsare@gmail.com" },
      { label: "LINKEDIN", href: "https://linkedin.com/in/raam-belsare" }
    ],
    resumeUrl: "RaamBelsare-SoftwareDev.pdf"
  },

  tanmay: {
    id: "tanmay",
    name: "Tanmay Joshi",
    shortName: "Tanmay",
    handle: "TANMAY.PROFILE",
    badge: "CO-FOUNDER",
    status: "ONLINE",
    title: "Full-Stack & Backend Infra",
    location: "Pune, Maharashtra, India",
    bio: "Scalable web platforms, high-throughput APIs, and production deployment pipelines. TYBBA-CA undergraduate pairing practical full-stack engineering with venture leadership and accessible interface design.",
    highlights: [
      "Team Leader — SPPU & Wadhwani Ignite Bootcamp",
      "Voice-Controlled Web Apps (Web Speech API)",
      "Full-Stack Web & Database Engineering"
    ],
    experience: [
      {
        role: "Co-Founder & Full-Stack Engineer",
        org: "Mantis Labs Corp",
        period: "Present",
        points: [
          "Engineering scalable web platforms, backend data flows, and production deployment pipelines.",
          "Collaborating across engineering and product to ship reliable, user-friendly interfaces."
        ]
      },
      {
        role: "Team Leader — Venture Creation Project",
        org: "SPPU & Wadhwani Foundation (Ignite Bootcamp)",
        period: "2025",
        points: [
          "Led a student team through every stage of the Ignite Bootcamp, from problem discovery to final pitch.",
          "Gathered user feedback, pitched to faculty and industry mentors, and built a credit-based skill-exchange platform."
        ]
      },
      {
        role: "Community Engagement Project Intern",
        org: "Seva Sahayog Foundation, Pune",
        period: "2024",
        points: [
          "Supported social outreach and community programs in Pune through hands-on fieldwork.",
          "Worked with coordinators and student peers to organize activities and document outcomes."
        ]
      }
    ],
    projects: [
      {
        name: "ShelfEase — Voice-Controlled Inventory Web App",
        tag: "FULL-STACK / VOICE",
        summary: "Inventory management web application for small and seasonal businesses integrating the Web Speech API for hands-free stock updates and a high-contrast interface designed for non-technical shop owners.",
        stack: ["HTML5", "CSS3", "JavaScript", "Python", "Supabase", "Web Speech API"]
      },
      {
        name: "Bharatotsav — Interactive Indian Festivals Website",
        tag: "WEB / UI",
        summary: "Interactive cultural platform showcasing 35+ Indian festivals across all states and Union Territories with an interactive India map, instant search/category filters, a 15-question quiz, and a Dawn/Twilight theme switcher.",
        stack: ["HTML5", "CSS3", "JavaScript"]
      },
      {
        name: "Skill-Exchange Venture Platform",
        tag: "VENTURE",
        summary: "Credit-based subscription skill-exchange platform prototyped, validated with user feedback, and pitched during the SPPU & Wadhwani Foundation Entrepreneurship Essentials bootcamp.",
        stack: ["Product Discovery", "Web Platform", "User Research"]
      }
    ],
    skills: [
      {
        category: "Programming Languages",
        items: ["C", "C++", "Python", "Java"]
      },
      {
        category: "Web Technologies",
        items: ["HTML5", "CSS3", "JavaScript", "PHP", "Web Speech API"]
      },
      {
        category: "Databases",
        items: ["MySQL", "SQLite", "Supabase"]
      },
      {
        category: "AI & Productivity",
        items: ["Prompt Engineering", "AI-Assisted Development", "Photoshop", "Microsoft Suite", "Google Workspace"]
      }
    ],
    education: [
      {
        degree: "Bachelor of Business Administration (Computer Application)",
        school: "MES Senior College",
        period: "Expected 2027",
        details: "TYBBA-CA Undergraduate focusing on software development and business systems."
      },
      {
        degree: "12th HSC",
        school: "Marathwada Mitramandal College of Commerce",
        period: "2024",
        details: "Higher Secondary Certificate."
      },
      {
        degree: "10th SSC",
        school: "Deccan Education Society English Medium School",
        period: "2022",
        details: "Secondary School Certificate."
      }
    ],
    links: [
      { label: "EMAIL", href: "mailto:tanmaynsjoshi@gmail.com" },
      { label: "LINKEDIN", href: "https://linkedin.com/in/tanmay-joshi" }
    ],
    resumeUrl: "Resume-Tanmay Joshi.pdf"
  },

  neil: {
    id: "neil",
    name: "Neil Bapat",
    shortName: "Neil",
    handle: "NEIL.PROFILE",
    badge: "CO-FOUNDER",
    status: "ONLINE",
    title: "ENTC · Digital Audio & Signals",
    location: "Pune, Maharashtra, India",
    bio: "Real-time DSP, audio diagnostics, and embedded hardware-software integration. Electronics & Telecommunication engineer with hands-on Formula Student EV powertrain, HV safety, and wireless vehicle telemetry experience.",
    highlights: [
      "AIR 1 — SAE SUPRA 2025",
      "HV Systems Lead — Team Maverick Formula Student",
      "Embedded Firmware, PCB Design & Telemetry"
    ],
    experience: [
      {
        role: "Co-Founder & Embedded / DSP Engineer",
        org: "Mantis Labs Corp",
        period: "Present",
        points: [
          "Designing real-time digital signal processing workflows, audio diagnostics, and edge hardware-to-cloud bridges."
        ]
      },
      {
        role: "Powertrain Engineer & HV Systems Lead",
        org: "Team Maverick Formula Student",
        period: "2024 – Present",
        points: [
          "Developed LV control circuits and contributed to EV electrical system integration.",
          "Worked on HV architecture including battery pack, motor subsystem, shutdown circuits, and safety concepts.",
          "Participated in electrical testing, troubleshooting, and component selection (AIR 1 — SAE SUPRA 2025)."
        ]
      },
      {
        role: "Data Acquisition Engineer",
        org: "Team Maverick Formula Student",
        period: "2024 – Present",
        points: [
          "Developed vehicle data acquisition and sensor integration solutions using Arduino platforms.",
          "Used MATLAB/Simulink for modeling and supported vehicle validation through data logging and HIL testing."
        ]
      }
    ],
    projects: [
      {
        name: "Vehicle Data Acquisition System",
        tag: "EMBEDDED",
        summary: "Wireless ESP32 + MPU6050 telemetry system built for Formula Student camber and center-of-gravity validation, backed by live sensor logging and HIL testing.",
        stack: ["ESP32", "MPU6050", "MATLAB", "Simulink", "Telemetry"]
      },
      {
        name: "High-Voltage System Development",
        tag: "EV / HV",
        summary: "Formula Student EV high-voltage system design and integration covering HV architecture, safety requirements, shutdown circuits, and power distribution.",
        stack: ["HV Architecture", "Shutdown Circuits", "Power Electronics"]
      },
      {
        name: "Gear Indication PCB",
        tag: "HARDWARE",
        summary: "Custom printed circuit board engineered for Formula Student gear detection driving a bright 7-segment display readout.",
        stack: ["KiCad", "EasyEDA", "PCB Design", "Digital Electronics"]
      },
      {
        name: "Smart Fault Detection & Monitoring System",
        tag: "DIAGNOSTICS",
        summary: "Embedded fault monitoring unit combining microcontrollers and multi-sensor diagnostics to flag anomalies in real time.",
        stack: ["Embedded C", "Microcontrollers", "Sensor Interfacing"]
      },
      {
        name: "Embedded Tetris on ATmega16",
        tag: "FIRMWARE",
        summary: "Bare-metal implementation of complete game logic, collision detection, rotation, and display interfacing running on an ATmega16 microcontroller.",
        stack: ["C", "ATmega16", "Bare-Metal"]
      }
    ],
    skills: [
      {
        category: "Languages",
        items: ["C", "Embedded C", "C++", "Python", "Java"]
      },
      {
        category: "Embedded & Protocols",
        items: ["ESP32", "Arduino", "ATmega16", "UART", "ADC", "Sensor Interfacing"]
      },
      {
        category: "Electronics",
        items: ["PCB Design", "Circuit Design", "Analog & Digital Electronics", "Power Electronics"]
      },
      {
        category: "Engineering Software",
        items: ["MATLAB", "Simulink", "EasyEDA", "KiCad", "Proteus", "Git", "VS Code"]
      },
      {
        category: "Design & 3D",
        items: ["Blender", "Photoshop", "Illustrator"]
      }
    ],
    education: [
      {
        degree: "B.E. Electronics & Telecommunication (ENTC)",
        school: "PVG's COET, Pune",
        period: "2024 – Present",
        details: "Sem 1: 8.36 · Sem 2: 7.77 · Sem 3: 7.05 · AIR 1 at SAE SUPRA 2025."
      },
      {
        degree: "Higher & Secondary Schooling (HSC & SSC)",
        school: "Maharashtra State Board",
        period: "Completed",
        details: "HSC: 80.67% · SSC: 76.40%."
      }
    ],
    links: [
      { label: "EMAIL", href: "mailto:neilbapat123@gmail.com" },
      { label: "LINKEDIN", href: "https://linkedin.com/in/neilbapat" }
    ],
    resumeUrl: "Neil_Bapat_Resume.pdf"
  },

  parshwa: {
    id: "parshwa",
    name: "Parshwa Baldota",
    shortName: "Parshwa",
    handle: "PARSHWA.PROFILE",
    badge: "CO-FOUNDER",
    status: "ONLINE",
    title: "Graphic Design & UI/UX Systems",
    location: "Pune, Maharashtra, India",
    bio: "Brand architecture, typography precision, and high-clarity interactive flows. 3D artist and graphic designer specializing in game asset modeling, full-pipeline animation, and cohesive visual identity systems.",
    highlights: [
      "B.Sc. Animation — S.Y. CGPA 8.91",
      "3D Game Asset Modeling & Design",
      "End-to-End Brand Identity Systems"
    ],
    experience: [
      {
        role: "Co-Founder · Visual Systems & Design Lead",
        org: "Mantis Labs Corp",
        period: "Present",
        points: [
          "Leading brand architecture, typography precision, UI/UX design direction, and launch creatives.",
          "Crafting cohesive visual identities and interactive assets across Mantis Labs products."
        ]
      },
      {
        role: "3D Artist & Brand Designer",
        org: "Studio & Portfolio Productions",
        period: "2024 – Present",
        points: [
          "Executed end-to-end 3D asset workflows covering modeling, texturing, rigging, lighting, and rendering.",
          "Delivered full brand identity systems, mockups, and promotional campaigns."
        ]
      }
    ],
    projects: [
      {
        name: "Vanguard Games — Brand Identity",
        tag: "BRAND",
        summary: "Original gaming brand identity built from concept to final design, covering logo architecture, typography, color palette, product designs, promotional banners, and social launch creatives.",
        stack: ["Illustrator", "Photoshop", "Brand Identity", "Typography"]
      },
      {
        name: "Burger King — Brand Rebranding Study",
        tag: "REBRAND",
        summary: "Visual rebranding study exploring fresh logo systems, typography hierarchy, modernized color direction, and realistic product packaging mockups.",
        stack: ["Illustrator", "Photoshop", "Visual Research", "Mockups"]
      }
    ],
    skills: [
      {
        category: "3D Modeling & Animation",
        items: ["Blender", "Autodesk Maya", "3ds Max"]
      },
      {
        category: "Graphic Design",
        items: ["Adobe Photoshop", "Adobe Illustrator", "InDesign", "CorelDRAW"]
      },
      {
        category: "Video & Motion",
        items: ["Premiere Pro", "DaVinci Resolve", "After Effects", "Animate CC"]
      }
    ],
    education: [
      {
        degree: "Bachelor of Science (Animation)",
        school: "Suryadatta College of Management Research Information & Technology",
        period: "Expected 2027",
        details: "F.Y. CGPA: 8.73 · S.Y. CGPA: 8.91."
      },
      {
        degree: "12th HSC",
        school: "Namo Rims Jr. College",
        period: "2024",
        details: "Score: 71.5%."
      }
    ],
    links: [
      { label: "EMAIL", href: "mailto:parshuuu.creates@gmail.com" },
      { label: "ARTSTATION", href: "https://parshuuu_xd.artstation.com/" },
      { label: "BEHANCE", href: "https://www.behance.net/parshwabaldota" }
    ],
    resumeUrl: "Resume - Parshwa Baldota-1.pdf"
  },

  atharva: {
    // Placeholder resume details — replace with Atharva's real details & PDF when ready!
    id: "atharva",
    name: "Atharva Takawale",
    shortName: "Atharva",
    handle: "ATHARVA.PROFILE",
    badge: "QA LEAD",
    status: "ONLINE",
    title: "Calibration & QA Lead · ENTC",
    location: "Pune, Maharashtra, India",
    bio: "Board-level calibration, signal tolerance testing, and automated QA harnesses. Focused on validating embedded firmware and web pipelines against strict edge-case tolerances before release.",
    highlights: [
      "Board-Level Hardware Calibration",
      "Signal Tolerance & Edge-Case Verification",
      "Automated QA Test Harnesses"
    ],
    experience: [
      {
        role: "Calibration & QA Lead",
        org: "Mantis Labs Corp",
        period: "Present",
        points: [
          "Designing repeatable QA test plans covering hardware calibration, sensor drift, and full-stack regressions.",
          "Building automated verification harnesses to catch timing and signal-tolerance defects pre-deployment."
        ]
      },
      {
        role: "Electronics & Testing Contributor",
        org: "Academic Hardware Lab (Placeholder)",
        period: "2024 – 2025",
        points: [
          "Bench-tested analog/digital circuits using oscilloscopes, multimeters, and logic analyzers.",
          "Documented failure modes, calibration curves, and sign-off checklists for student hardware builds."
        ]
      }
    ],
    projects: [
      {
        name: "Automated Signal Tolerance Harness",
        tag: "QA / AUTOMATION",
        summary: "Placeholder: Scripted verification rig comparing live sensor telemetry against expected calibration envelopes and flagging out-of-spec readings automatically.",
        stack: ["Python", "Serial / UART", "Pytest", "Telemetry"]
      },
      {
        name: "Board-Level Sensor Calibration Suite",
        tag: "ENTC / HARDWARE",
        summary: "Placeholder: Structured calibration workflow for normalizing ADC offsets, thermal drift, and noise floor measurements across embedded prototypes.",
        stack: ["Embedded C", "Oscilloscope", "ADC Calibration", "MATLAB"]
      }
    ],
    skills: [
      {
        category: "QA & Verification",
        items: ["Test Planning", "Regression Testing", "Automated Harnesses", "Bug Triage", "Pytest"]
      },
      {
        category: "ENTC & Hardware",
        items: ["Board Calibration", "Signal Tolerance Testing", "Oscilloscope", "Logic Analyzer", "ADC / UART"]
      },
      {
        category: "Programming & Tools",
        items: ["Python", "C", "Embedded C", "Git", "MATLAB"]
      }
    ],
    education: [
      {
        degree: "B.E. Electronics & Telecommunication (ENTC)",
        school: "Pune, Maharashtra (Update Institution)",
        period: "In Progress",
        details: "Placeholder entry — swap in exact college, graduation year, and CGPA."
      }
    ],
    links: [
      // Replace with Atharva's real email / LinkedIn / GitHub links:
      { label: "BACK TO ROSTER", href: "index.html#abdomen" }
    ],
    // Drop Atharva's PDF in the root folder and set e.g. "Atharva_Resume.pdf" to enable the download button:
    resumeUrl: ""
  }
};
