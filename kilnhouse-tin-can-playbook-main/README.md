# Kilnhouse: tin can scroll experience (playbook)

A scroll-driven 3D website for a fictional Bengaluru craft brewery, **Kilnhouse**: six beers, one can that flies through the whole page, ingredient characters with faces, a pour you can scroll, and a six-pack builder.

> **This repository contains no source code.** It explains how the site was designed and built, and gives you prompts and pseudocode to rebuild it yourself, section by section.

| File | What's in it |
|---|---|
| **prompt.md** | Ready-to-use prompts for an AI coding agent: one master brief, then one prompt per section and animation, in build order |
| **how-we-made.md** | The story of the build: concept, architecture, design system, every section, the asset pipeline, and the performance work (with measurements) |
| **pseudocode.md** | Language-agnostic pseudocode for the core mechanics: scroll director, can rig, hero slider, read-the-can light, ingredient storm, pour, six-pack logic and more |
| **screenshots/** | 15 desktop screenshots of the finished site |

## Screenshots

### Hero: one can, six beers
| | |
|---|---|
| ![Ember](screenshots/01-hero-ember.png) | ![Tide](screenshots/02-hero-tide.png) |
| ![Nightjar](screenshots/03-hero-nightjar.png) | ![Golden Hour](screenshots/04-hero-golden-hour.png) |
| ![Haze](screenshots/05-hero-haze.png) | ![Kokum](screenshots/06-hero-kokum.png) |

![Ember with its garnish characters](screenshots/07-hero-ember-garnish.png)

### The scroll story
| | |
|---|---|
| ![Dive in](screenshots/08-dive-in.png) | ![Read the can](screenshots/09-read-the-can.png) |
| ![Flavour](screenshots/10-flavour.png) | ![Served ice cold](screenshots/11-ice-cold.png) |
| ![The perfect pour](screenshots/12-the-pour.png) | ![The line-up](screenshots/13-the-line-up.png) |

### Shop and footer
| | |
|---|---|
| ![Six-pack builder](screenshots/14-six-pack-builder.png) | ![Footer](screenshots/15-footer.png) |

## The stack, in one line

A static Next.js site (React, TypeScript) with one fixed, transparent three.js canvas (via react-three-fiber and drei) behind and between the page's DOM sections. GSAP and ScrollTrigger drive a single scroll timeline, Lenis smooths the scroll, and zustand holds the small shared state. It is exported as plain static files and served from Cloudflare.

## Credits

The 3D can is a modified version of "HexaBerry Soda Cans" by hexabear2020 (CC BY 4.0). The ingredient scans are from Sketchfab and Poly Haven under their own licences, and the site lists each one in its footer. If you rebuild this, keep credits for any models you use.

Kilnhouse is a fictional brand made for this project.
