# Date Stamp Editor (フィルム日付 Editor)

Date Stamp Editor adds a film-camera-style date stamp to photos. You place the stamp directly on the photo, and fine settings are one click away. It runs in the browser and is designed for desktop screens.

- English: <https://tools.nitaking.dev/date-stamp-editor/en/>
- Japanese: <https://tools.nitaking.dev/date-stamp-editor/>

## What it does

- Moves the stamp when you drag it, and resizes it when you drag a corner. The arrow keys and the + and - keys also work.
- Opens photos, folders, and ZIP files that you drop, and photos that you paste.
- Keeps a stamp position for each photo. One click uses the current position for all photos.
- Rotates a photo by 90 degrees.
- Shows six looks on your own photo. Click one to use it.
- Sets the date format, digits, color, height, margin, position, and glow in "Details".
- Shows the photo at 100%, at the size it will be exported. Drag to move around. JPEG and WebP compression is not part of the preview.
- Shifts the time of all selected photos, to correct a camera clock or a time zone. Only the stamp changes, not the capture date in EXIF.
- Exports with the quality and the long side you choose. By default it matches the original quality and keeps the original size.
- Removes GPS coordinates from EXIF and XMP when you turn that on. Place names written in other fields, such as a city in IPTC, stay.
- Saves the settings as named presets in the browser's local storage.
- Keeps the loaded photos and the settings in the browser, so they remain after a reload.

The look and the export settings apply to all photos. The date, the position, and the rotation belong to each photo.

## Limits

- Reads JPEG, PNG, and WebP files.
- If the browser's storage is full, some photos are gone after a reload. The page tells you when this happens.
- When the photo is resized, the pixel dimensions recorded in EXIF are not updated.

## Privacy

Photos are processed in the browser and never uploaded. The browser keeps a copy of the loaded photos until you remove them from the list. The site counts page views with Cloudflare Web Analytics, which uses no cookies.
