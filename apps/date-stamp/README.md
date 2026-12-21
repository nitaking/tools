# Date Stamp (日付プリント)

Date Stamp adds a film-camera-style date stamp to photos. It runs in the browser.

- English: <https://tools.nitaking.dev/date-stamp/en/>
- Japanese: <https://tools.nitaking.dev/date-stamp/>

## What it does

- Reads the capture date recorded in each photo and uses it as the stamp. You can change the date for each photo.
- Stamps any number of photos at once. You can drop photos, folders, or ZIP files.
- Offers three date formats and five stamp styles: orange segment, red segment, orange thin segment, orange dot, and yellow dot. Each style button shows a small sample drawn with that style.
- Keeps the original pixel dimensions and metadata (EXIF, GPS, XMP, ICC profile) when saving.
- Moves the date stamp for each photo. You can apply the same position to all photos.
- Rotates each photo in 90-degree steps.
- Copies the stamped photo, or only the date stamp as a transparent PNG, to the clipboard.
- Puts removed photos back with "Undo".
- Keeps the loaded photos, dates, stamp positions, and rotation after a reload.
- Shows the camera model, image size, format, file size, and quality of each photo.

The Japanese page writes the date as year, month, day. The English page follows the order of the browser's region, such as month, day, year in the United States.

## How to use it

1. Open the page and drop your photos on it. You can also press "Choose photos", or paste a copied photo with Ctrl+V (⌘+V on Mac).
2. Check the date under each photo, and change it if you need to.
3. Choose the stamp style and the date format in the panel on the right. On a narrow screen, the panel is at the bottom.
4. To move a date stamp, open the photo. Drag the stamp, move it in fixed steps with the arrow buttons or the arrow keys, or send it to a corner. "Use this position for all photos" applies the position to every photo.
5. To rotate a photo, open it and press "Rotate photo right". Each press turns it 90 degrees clockwise.
6. To copy a photo or only its date stamp, remove it, or see its details, open the "…" menu under the photo.
7. Press "Save". One photo is saved as `<name>-date.<extension>`. Two or more photos are saved as `date-stamp.zip`.

## How the stamp was made

The stamp is based on measurements of the date stamps in 14 real film photos, taken with at least 5 camera models. The color, the stroke width, the glow, and how the stamp fades over bright backgrounds were matched to them. The stamps in these photos had these points in common:

- Each bar is a rectangle with slightly rounded corners.
- The edges are sharp.
- In orange stamps, the core is yellow and the rim is orange.
- Each bar or dot differs a little in brightness.
- Over bright backgrounds, the stamp fades.
- Film grain shows on the digits too.

| Item | Real photos | Date Stamp |
|---|---|---|
| Digit height, as a share of the photo's short side | 2.5–5% | 3.5% |
| Stroke width of 7-segment digits, as a share of the digit height | 9–21% | 10.5% (9% for orange thin segment) |
| Width of dot digits, as a share of the digit height | About 48–71% | 57% (71% for yellow dot) |
| Distance from one orange dot digit to the next, as a share of the digit height | 64–80% | 72% |
| Width of one orange dot, as a share of the digit height | 9.8–12.2% | 11.8–12.1% |
| Width of the blurred edge of one orange dot, at a digit height of about 30 px | 1.30–1.61 px | 1.32–1.52 px |

The page shows each of the 14 real stamps next to ours, with a color match for each photo. The core and rim colors were compared on 256 levels each of red, green, and blue: a mean difference of 0 is 100%, and 255 is 0%. The mean of the 14 photos is 93%. The color match does not cover differences in shape.

| Style | Real photos | Mean match | Range by photo |
|---|---|---|---|
| Orange segment | 2 | 96% | 94–97% |
| Red segment | 4 | 94% | 91–98% |
| Orange thin segment | 3 | 91% | 88–95% |
| Orange dot | 4 | 91% | 85–96% |
| Yellow dot | 1 | 95% | — |

The real stamps do not share one color either. The four real orange dot stamps differ from each other by up to 96 levels in the core.

## Supported formats

| Input | Notes |
|---|---|
| JPEG, PNG, WebP | Saved in the same format |
| Folders | Every JPEG, PNG, and WebP photo inside is loaded |
| ZIP files | For example, the ZIP file that Google Photos gives you when you download several photos at once |

- HEIC is not supported. Export the photo as JPEG first.
- Animated WebP is not supported. Only the first frame of an animated PNG is saved.
- A PNG with 16 bits per color is saved with 8 bits per color.
- Date Stamp cannot save a ZIP file when the photos total more than 4 GB.

## Privacy

- Date Stamp processes your photos in the browser and never uploads them.
- The browser stores the loaded photos, dates, stamp positions, and rotation in IndexedDB. To remove them, use the "…" menu under a photo, or "Remove all" above the list.
- The site counts page views with Cloudflare Web Analytics, which uses no cookies.
