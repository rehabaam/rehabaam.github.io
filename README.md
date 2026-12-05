# Ahmad Samra — personal website

Single-page site served by GitHub Pages at https://rehabaam.github.io.

The design is laid out like a physics paper. The header is an interactive spacetime grid: the cursor acts as a point mass that bends the grid, and test particles fall around it.

- `index.html`: the page content
- `assets/css/site.css`: styles, with light (paper) and dark (space, the default) themes defined as CSS custom properties, plus a print stylesheet that lays the page out as a two-column paper
- `assets/js/sky.js`: the night sky behind the whole page in the space theme (and inside the orrery in the light theme): the real stars and constellations overhead now, turning with the time and tilting as you scroll; hovering names a constellation
- `assets/js/spacetime.js`: the header animation (the cursor is a point mass that lenses the stars behind it in the dark theme; in the light theme the header is the daytime sky, coloured by Rayleigh scattering for the Sun's height where the visitor is) and the theme toggle, which spreads the new theme out from the button like a light cone
- `assets/js/paper.js`: in the light theme, the graph paper behind the page bends around the mouse pointer
- `assets/js/gd.js`: §4 Fig. 3, gradient descent and momentum racing down a loss surface
- `assets/js/covid.js`: §5, my DataScientest project on Covid-19 chest X-rays: Fig. 4 compares every model from the notebooks, Fig. 5 shows what the best model's results mean at a chosen prevalence
- `assets/js/units.js`: the dimension-checked calculator in §2
- `assets/js/footer.js`: the footer's cycling physical constants, light-travel time and Moon phase; printing; placing the margin side notes
- `assets/js/orrery.js`: §3, an orrery of my public GitHub repos loaded live from the GitHub API and cached in the browser for an hour
- `assets/data/repos.json`: a snapshot of those repos, shown if the GitHub API is unavailable (for example when its rate limit is hit)
- `assets/data/sky.json`: 2,309 stars to magnitude 5.3 and 88 constellation figures, compacted from [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn (BSD-3-Clause, see `assets/data/LICENSE-d3-celestial.txt`)

The §6 notes use [KaTeX](https://katex.org) from jsDelivr for the equations.

To preview locally:

```bash
python3 -m http.server 8000
```
