# Aravind Sairam: Portfolio

Personal site for Aravind Sairam, ADAS & robotics engineer (automated parking and surround-view systems from vehicle testing to production; computer vision and robot navigation).

**Live:** https://aravindsairam.netlify.app/ (primary, Netlify) · mirror on GitHub Pages: https://aravindsairam001.github.io/my_portfolio/

Both hosts deploy automatically from `main`. Canonical URLs, the sitemap and social previews use the Netlify address.

## Design

The theme is an engineering console. It has a dark graphite palette by default and a light "drafting paper" palette. The site follows the visitor's OS setting until they choose one with the toggle in the header.

The hero is a small in-browser simulation of an auto-park manoeuvre: a lidar scan, a best-first search over motion primitives, then a reverse perpendicular park. Visitors can click a bay in the top row to re-plan. It pauses when off-screen and shows a static frame for visitors who prefer reduced motion.

Small touches add motion around the content: on wide screens a parking-lane page map on the right plans a path to whichever section you pick and drives there as the page scrolls; section labels type themselves out; figures count up; project cards tilt toward the cursor. All motion is off for visitors who prefer reduced motion.

There are no frameworks, build step or third-party requests on page load. Fonts are self-hosted so the site also loads on networks that block Google Fonts.

Moving between pages feels instant in Chrome and Edge: hovering a link prefetches the page (speculation rules), and supporting browsers fade between pages (cross-document view transitions, off for reduced motion). Each case study ends with a short "Hiring for ADAS or robotics?" prompt linking to email and the CV.

Printing gives a clean, light, text-first version of any page, whichever theme is on screen.

## Structure

```
index.html                  # homepage: hero, work, experience, skills, about, contact
work/<project>/index.html   # case-study pages (problem → what I built → architecture → results)
404.html                    # themed not-found page (uses /my_portfolio/ paths; Netlify redirects them to the root)
site.webmanifest            # name, colours and icons for "Add to home screen"
llms.txt                    # plain-text summary of the site for AI assistants and search tools
assets/css/style.css        # all styles; design tokens and both themes at the top
assets/js/main.js           # theme, nav, reveal, contact form, analytics loader, planner simulation
assets/js/touches.js        # page-map planner, typed section labels, count-up figures, card tilt
assets/fonts/               # Inter + JetBrains Mono (SIL OFL, licences included)
assets/img/                 # WebP images + og-card.jpg (homepage link preview, 1200×630)
assets/img/og/              # one link-preview card per case study, named after its folder in work/
assets/icons/               # PNG favicon, Apple touch icon and app icons (assets/favicon.svg is the main favicon)
resume/                     # CV served by the "CV" / "Download CV" links
Certifications/             # certificate files linked from the About section
netlify.toml                # Netlify config: publish root, map /my_portfolio/* to /, security and caching headers
```

## Editing

- **Content:** edit the HTML directly. On the homepage each case study is an `<article class="case">`. Each project page has `problem`, `what I built`, `architecture` and `results` blocks.
- **Adding a demo video to a project page:** each page has a commented-out `demo` block near the end. Put the video in `assets/video/`, uncomment the block and set the path.
- **Colours and fonts:** change the CSS variables at the top of `style.css`. The light palette appears twice there (explicit choice and OS preference), so keep both in sync.
- **New images:** export at about 1400 px wide as WebP and put them in `assets/img/`. Images are cached for a week on Netlify, so when you replace one, give the new file a new name.
- **Link previews:** each case-study page points its `og:image` at `assets/img/og/<project>.jpg`. To change a card, replace that JPG with another 1200×630 image under the same name. A new case study needs its own card (or point it at `assets/img/og-card.jpg`).
- **Facts that appear in several places:** role, numbers and projects are repeated in `index.html`, the case-study pages, `llms.txt` and the structured data (`application/ld+json`) in each page's `<head>`. Update them together.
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
