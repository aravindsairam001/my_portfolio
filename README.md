# Aravind Sairam: Portfolio

Personal site for Aravind Sairam, robotics software engineer (perception and planning for automated parking, SLAM, computer vision).

**Live:** https://aravindsairam001.github.io/my_portfolio/

## Design

The theme is an engineering console: graphite surfaces, a hairline grid, an amber accent for sensors and warnings, and cyan for trajectories.
The hero is a small in-browser simulation of an auto-park manoeuvre: a lidar scan, a best-first search over motion primitives, then a forward + reverse-arc + reverse-straight park into a free bay.
It pauses when off-screen and shows a static frame for visitors who prefer reduced motion.

No frameworks or build step. Plain HTML, CSS and JS.

## Structure

```
index.html              # single page: hero, work, experience, skills, about, contact
assets/css/style.css    # all styles (design tokens at the top)
assets/js/main.js       # nav, reveal-on-scroll, contact form, planner simulation
assets/img/             # WebP project images (≈600 KB total)
assets/favicon.svg
resume/                 # CV served by the "Download CV" links
Certifications/         # certificate files linked from the About section
```

## Editing

- **Content:** edit `index.html` directly. Each case study is an `<article class="case">`; smaller projects are `<a class="mini">` cards.
- **Colours and fonts:** change the CSS variables in `:root` at the top of `style.css`.
- **New images:** export at about 1400 px wide as WebP and put them in `assets/img/`.
- **CV:** replace `resume/Aravind_Sairam_Resume.pdf`, keeping the same filename.
- **Contact form:** uses [Web3Forms](https://web3forms.com); the access key is in the form's hidden `access_key` field.

## Local preview

```
python3 -m http.server 8000
# open http://localhost:8000
```
