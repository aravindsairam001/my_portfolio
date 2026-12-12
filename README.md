# Aravind Sairam: Portfolio

Personal site for Aravind Sairam, robotics software engineer (perception and planning for automated parking, SLAM, computer vision).

**Live:** https://aravindsairam.netlify.app/ (primary, Netlify) · mirror on GitHub Pages: https://aravindsairam001.github.io/my_portfolio/

Both hosts deploy automatically from `main`. Canonical URLs, the sitemap and social previews use the Netlify address.

## Design

The theme is an engineering console. It has a dark graphite palette by default and a light "drafting paper" palette. The site follows the visitor's OS setting until they choose one with the toggle in the header.

The hero is a small in-browser simulation of an auto-park manoeuvre: a lidar scan, a best-first search over motion primitives, then a reverse perpendicular park. Visitors can click a bay in the top row to re-plan. It pauses when off-screen and shows a static frame for visitors who prefer reduced motion.

Small touches add motion around the content: on wide screens a parking-lane page map on the right plans a path to whichever section you pick and drives there as the page scrolls; section labels type themselves out; figures count up; project cards tilt toward the cursor. The Lab page holds the larger experiments. All motion is off for visitors who prefer reduced motion.

There are no frameworks, build step or third-party requests on page load. Fonts are self-hosted so the site also loads on networks that block Google Fonts.

## Structure

```
index.html                  # homepage: hero, work, experience, skills, about, contact
work/<project>/index.html   # case-study pages (problem → what I built → architecture → results)
lab/index.html              # showcase: wind tunnel, lidar scan, surround-view boot, SLAM-built page
404.html                    # themed not-found page (uses /my_portfolio/ paths; Netlify redirects them to the root)
assets/css/style.css        # all styles; design tokens and both themes at the top
assets/js/main.js           # theme, nav, reveal, contact form, analytics loader, planner simulation
assets/js/touches.js        # page-map planner, typed section labels, count-up figures, card tilt
assets/js/lab.js            # the four lab demos (canvas, no libraries)
assets/fonts/               # Inter + JetBrains Mono (SIL OFL, licences included)
assets/img/                 # WebP images + og-card.jpg (1200×630 link preview)
resume/                     # CV served by the "CV" / "Download CV" links
Certifications/             # certificate files linked from the About section
netlify.toml                # Netlify config: publish root, map /my_portfolio/* to /
```

## Editing

- **Content:** edit the HTML directly. On the homepage each case study is an `<article class="case">`. Each project page has `problem`, `what I built`, `architecture` and `results` blocks.
- **Adding a demo video to a project page:** each page has a commented-out `demo` block near the end. Put the video in `assets/video/`, uncomment the block and set the path.
- **Colours and fonts:** change the CSS variables at the top of `style.css`. The light palette appears twice there (explicit choice and OS preference), so keep both in sync.
- **New images:** export at about 1400 px wide as WebP and put them in `assets/img/`.
- **CV:** replace `resume/Aravind_Sairam_Resume.pdf`, keeping the same filename.
- **Contact form:** uses [Web3Forms](https://web3forms.com); the access key is in the form's hidden `access_key` field.

## Analytics (GoatCounter)

The site uses privacy-friendly [GoatCounter](https://www.goatcounter.com) analytics: no cookies, no personal data. To turn it on:

1. Create a free account and choose a site code, e.g. `aravindsairam`.
2. Set `GOATCOUNTER_CODE` at the top of `assets/js/main.js`.

Page views are counted on every page. Clicks on elements with `data-goatcounter-click="…"` are counted as events: CV downloads, case-study opens, GitHub/LinkedIn/email clicks.

## Local preview

```
cd ..    # parent folder, so the site is served at /my_portfolio/ like on GitHub Pages
python3 -m http.server 8000
# open http://localhost:8000/my_portfolio/
```
