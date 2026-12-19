# Date Print Pro (日付プリント Pro)

Date Print Pro adds a film-camera-style date stamp to photos, with numeric control over the stamp and the export. It runs in the browser and is designed for desktop screens.

- English: <https://tools.nitaking.dev/date-print-pro/en/>
- Japanese: <https://tools.nitaking.dev/date-print-pro/>

## What it does

- Sets the height, margin, position, color, and glow of the stamp by number.
- Shows the photo at 100%, at the size it will be exported. Drag to move around. JPEG and WebP compression is not part of the preview.
- Shifts the time of all selected photos, to correct a camera clock or a time zone. Only the stamp changes, not the capture date in EXIF.
- Exports with the quality and the long side you choose. By default it matches the original quality and keeps the original size.
- Removes GPS coordinates from EXIF and XMP when you turn that on. Place names written in other fields, such as a city in IPTC, stay.
- Saves the settings as named presets in the browser's local storage.

The stamp settings and the export settings apply to all photos. The date belongs to each photo.

## Limits

- Reads JPEG, PNG, and WebP files. It does not open folders or ZIP files.
- Loaded photos are gone after a reload. Presets stay.
- When the photo is resized, the pixel dimensions recorded in EXIF are not updated.

## Privacy

Photos are processed in the browser and never uploaded. The site counts page views with Cloudflare Web Analytics, which uses no cookies.
