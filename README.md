# World Tourism Map Explorer 🌍✨

**World Tourism Map Explorer** is an interactive tourism discovery web project created by **Bhuvaneshwaran R**. It is designed as a creative portfolio demo for tourism companies, travel agencies, holiday brands, hotels, destination marketing teams, and travel-tech businesses.

The project helps users visually explore famous travel destinations across the world using an interactive map, destination filters, destination preview cards, map layers, auto-tour mode, and direct map links.

> This project is built as a personal portfolio and promotional demo to showcase my skills in web development, travel technology, UI/UX thinking, digital marketing, and tourism-focused creative tools.

---

## 🔗 Live Demo

[**Open the World Tourism Map Explorer**](https://bhuvanbhuvi043.github.io/world-tourism-map-explorer/) · [Explore the Taj Mahal](https://bhuvanbhuvi043.github.io/world-tourism-map-explorer/#place=taj-mahal)

[![Interactive world map with destination photos and travel filters](assets/preview.png)](https://bhuvanbhuvi043.github.io/world-tourism-map-explorer/)

Map made with Natural Earth. See the [photographers and licenses](https://bhuvanbhuvi043.github.io/world-tourism-map-explorer/credits.html).

---

## 👨‍💻 Creator

**Bhuvaneshwaran R**  
AI Full Stack Developer | Web Developer | SEO Analyst | Digital Marketing & Automation Creator  

- LinkedIn: https://www.linkedin.com/in/bhuvaneshwaran-r04031999/
- GitHub: https://github.com/bhuvanbhuvi043
- Email: bhuvanbhuvi043@gmail.com
- Location: Chennai, Tamil Nadu, India

---

## 🎯 Project Purpose

This project was created to show how travel and tourism businesses can use interactive web experiences to:

- Present destinations in a more attractive way
- Help customers explore travel ideas visually
- Improve engagement before enquiry
- Support tourism marketing campaigns
- Create destination discovery tools for websites
- Promote packages, experiences, hotels, and travel brands
- Convert curiosity into leads through creative digital experiences

---

## ✨ Key Features

- 🌍 Interactive world tourism map
- 📍 All 136 destinations across seven regions
- 🔎 Search by destination, country, experience, or travel theme
- 🗂️ Region and category filters
- 🛰️ Light, dark and satellite maps
- 🎬 Auto-tour mode for screen recording and presentation
- 🖼️ Photos, travel seasons and highlights for each destination
- 🧭 Google Maps, Street View and Wikipedia links
- 📱 Responsive design for desktop and mobile
- ❤️ Saved places in the current browser
- 🔗 Shareable destination links
- 🧩 Static site with local overview maps and photos

Select a numbered photo to zoom in, or a pin to open a destination. After searching, press Enter to open the top match. The globe button fits the map to the current selection. Start **Auto tour** to visit your results in order, with controls to pause, go back or skip ahead.

---

## 🧰 Technologies Used

- HTML5
- CSS3
- JavaScript
- OpenLayers and screen-space marker clustering
- Natural Earth overviews, OpenFreeMap street details and Esri satellite imagery
- Responsive UI design
- Tourism destination data structure
- SEO meta tags
- Schema.org structured data

---

## 🧳 Who Can Use This Concept?

This type of interactive tourism tool can be useful for:

- Travel agencies
- Tour operators
- Tourism companies
- Destination marketing organizations
- Hotels and resorts
- Honeymoon package sellers
- International holiday brands
- Travel bloggers
- Visa and travel consultants
- Tourism campaign landing pages

---

## 🚀 How to Run Locally

1. Download or clone this repository.
2. Open the project folder.
3. Open `index.html` in your browser.

Keep the scripts and asset folders alongside the HTML file. The overview, destination guide and photos are included. Detailed roads, satellite imagery and external links need an internet connection. The map offers a local fallback and a retry button if a tile service fails.

```bash
git clone https://github.com/bhuvanbhuvi043/world-tourism-map-explorer.git
cd world-tourism-map-explorer
```

No build step or API key is required. For a local web server, run `python -m http.server 8000 --bind 127.0.0.1` from the repository root and open [the local site](http://127.0.0.1:8000/).

The interface lives in `index.html`, `styles.css` and `explore.js`. Rendering and clustering live in `map.js`. Each entry in `places.js` has a permanent slug, coordinates and a photo ID matching `images/{id}.jpg`.

The optional `tools` folder contains the entry point and locked dependencies for rebuilding `vendor/map.js`. Run `npm ci` and `npm run build` inside that folder only when changing the OpenLayers bundle.

To check the explorer with both map providers blocked, run `python tools/smoke.py` with Playwright and its Chromium browser installed. The test covers the desktop and mobile layouts. Pass a deployed site URL as the first argument to check the live version.

---

## 🌐 How to Deploy With GitHub Pages

GitHub Pages publishes the root of `main`. Keep `assets/`, `images/`, `vendor/` and the scripts with `index.html`. Relative paths let the site run under `/world-tourism-map-explorer/`.

---

## 💼 Portfolio Note

This portfolio demo shows how travel businesses can turn a destination list into an interactive guide.

I can build similar custom tools for:

- Travel agency websites
- Hotel and resort landing pages
- Tourism campaign pages
- Interactive itinerary pages
- Destination finder tools
- Package recommendation pages
- Lead generation landing pages
- WordPress tourism websites
- AI-assisted travel content systems

---

## 📩 Work / Collaboration Enquiry

If you are a tourism company owner, travel agency, hotel, resort, or travel-tech brand and want a custom interactive digital experience like this, feel free to connect with me.

**Bhuvaneshwaran R**  
LinkedIn: https://www.linkedin.com/in/bhuvaneshwaran-r04031999/  
GitHub: https://github.com/bhuvanbhuvi043  
Email: bhuvanbhuvi043@gmail.com

---

## ⚠️ Copyright & Usage

Copyright © 2026 **Bhuvaneshwaran R**. All Rights Reserved.

This project is shared publicly for portfolio viewing, learning reference, and live demo purposes only. The source code, UI concept, destination data structure, branding content, and presentation style may not be copied, redistributed, resold, rebranded, or used commercially without written permission from the creator.

Please read [`LICENSE.md`](LICENSE.md) and [`NOTICE.md`](NOTICE.md) before using this project.
