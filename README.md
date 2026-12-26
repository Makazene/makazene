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

### [Postcodes](https://makazene.com/postcodes/)

A gallery of photo zines with turning pages. Each one has a hidden page.

## Folders

| Folder | Contents |
|---|---|
| `makers/` | The zine templates, one page each, with their scripts and styles |
| `helpers/` | The helper tools |
| `postcodes/` | The zine gallery and its images |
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
- **Adding a postcodes zine:** put nine images, named `01.jpg` to `09.jpg`, in a new folder in `postcodes/zines/`. The ninth is the hidden page. Then add the folder's name to the `zineImages` list in `postcodes/index.html`.
- **Generated file:** don't edit `makers/js/viewer-sources.js` by hand. It holds copies of other scripts for the Export viewer feature, and is made by `tools/viewer_sources.py`, which isn't in this repository.

## Credits

- [pdf-lib](https://github.com/Hopding/pdf-lib) creates the PDFs.
- [Coloris](https://github.com/mdbassit/Coloris) is the colour picker.
- Font licences are in `res/fonts/`.

## Feedback

Send comments and bug reports to [@gordonpaceflores](https://www.instagram.com/gordonpaceflores/) on Instagram.
