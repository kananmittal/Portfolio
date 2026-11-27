# Images

Everything here is published as-is. Only add images you're happy for anyone to see.

| Folder | Use for | Referenced from |
|---|---|---|
| `profile/` | Your portrait (`portrait.jpg`). Portrait orientation works best. | `src/content/profile.yaml → portrait.src` |
| `story/` | Photos for story moments — theatre, Rotaract, drawings, pottery, events. | `photo:` in `src/content/story/*.md` |
| `research/` | Figures, diagrams, posters from papers (only if you hold the rights). | project/publication entries |
| `projects/` | Screenshots or photos of things you built. | `image:` in `src/content/projects.yaml` |
| `people/` | Photos of people — **only with their permission**. | `image:` in `src/content/people.yaml` |
| `sketches/` | Scans of your own drawings. | anywhere an image path is accepted |

**Paths** in content files are written without a leading slash, e.g.
`images/story/street-play.jpg`. The site adds the right prefix for the deployment.

**Size:** ~1200–1600px on the long edge, under ~400 KB (JPEG quality ~80, or WebP).

**Alt text:** describe what's in the photo for someone who can't see it — not "photo of me".

**Missing files are fine.** If a path points at a file that isn't here, the site shows a
pencil sketch with "photo to come" instead of a broken image.

Never add: screenshots containing private messages, ID cards, badges with ID numbers,
other people's faces without their OK, or anything from internal Rootstock work.
