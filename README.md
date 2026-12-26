# Mak-a-zene

An easy-to-use web app for making photo zines: choose a template, drag your images onto it, adjust them, download the PDF, then print, fold and share.

**Use it at [makazene.com](https://makazene.com)**

Your images stay on your device. The site keeps no information about you.

## What's here

### [Make a zine](https://makazene.com/makers/)

Eighteen templates, almost all with a preview and folding instructions:

- **Booklets:** 8 pages (portrait, landscape and square), 12, 16 (three versions), 24, 32 and 40 pages
- **Folding formats:** the doubling zine, the neverending zine and the fold-in-pages zine
- **3D objects:** a foldable cube, two rhombicuboctahedrons and two sizes of carousel

### [Helper tools](https://makazene.com/helpers/)

- **Cube mapper:** turns one square picture into the three faces of an inside cube corner
- **Image manipulation:** crop, resize, rotate, flip and split pictures
- **Image overlay:** layer one picture over another and blend them

## Folders

| Folder | Contents |
|---|---|
| `makers/` | The zine templates, one page each, with their scripts and styles |
| `helpers/` | The helper tools |
| `about/` | The About page |
| `res/` | Shared fonts, styles and scripts |

## Running it locally

The site is plain HTML, CSS and JavaScript, with nothing to install or build. From this folder, run:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Making changes

- **Publishing:** GitHub Pages publishes everything on the `main` branch to makazene.com, usually within a few minutes.
- **Domain:** keep the `CNAME` file. It links the site to makazene.com.

### If you change a preview script

**Create shareable zine**, in the menu of the zine templates, downloads a zine as a single web page that works on its own. For most formats, that page needs its own copy of the preview code, and the copies are kept in `makers/js/viewer-sources.js`.

That file doesn't update by itself. If you edit one of the originals below and not the copy, the preview on the site changes, but newly downloaded zines keep using the old code. Nothing shows an error.

The originals are:

- `makers/css/preview.css`
- In `makers/js/`: `preview.js`, `foldin-view.js`, `sixteen-view.js`, `thirtytwo-view.js`, `cube-view.js`, `carousel-model.js`, `doubling-view.js` and `spiral-view.js`

After changing any of them, remake `viewer-sources.js` and publish it together with your change. Don't edit it by hand. Claude does this, and updates the `?v=` version codes in the pages, when it publishes a change. The command is in [CLAUDE.md](CLAUDE.md) if you need to run it yourself.

Zines that people have already downloaded never change.

## Credits

- [pdf-lib](https://github.com/Hopding/pdf-lib) creates the PDFs.
- [Coloris](https://github.com/mdbassit/Coloris) is the colour picker.
- Font licences are in `res/fonts/`.

## Feedback

Send comments and bug reports to [@gordonpaceflores](https://www.instagram.com/gordonpaceflores/) on Instagram.
