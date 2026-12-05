# Ahmad Samra — personal website

Single-page site served by GitHub Pages at https://rehabaam.github.io.

The design is laid out like a physics paper. The header is an interactive spacetime grid: the cursor acts as a point mass that bends the grid, and test particles fall around it.

- `index.html`: the page content
- `assets/css/site.css`: styles, with light (paper) and dark (space, the default) themes defined as CSS custom properties
- `assets/js/sky.js`: the seeded starfield, drawn behind the whole page in the space theme and inside the orrery in the light theme
- `assets/js/spacetime.js`: the header animation and the theme toggle (no dependencies)
- `assets/js/gd.js`: §4 Fig. 3, gradient descent and momentum racing down a loss surface
- `assets/js/orrery.js`: §3, an orrery of my public GitHub repos loaded live from the GitHub API and cached in the browser for an hour
- `assets/data/repos.json`: a snapshot of those repos, shown if the GitHub API is unavailable (for example when its rate limit is hit)

To preview locally:

```bash
python3 -m http.server 8000
```
