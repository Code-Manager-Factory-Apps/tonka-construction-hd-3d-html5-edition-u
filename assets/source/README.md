# Tonka Construction
## Play
Open **Tonka Construction.html** in Chrome or Edge. No installer, server, or disc is required for play. Sound starts with a click. Use the speaker and fullscreen controls at the bottom of the map.

Choose **Time Card** and **Edit Name** to personalize your certificates. Your name, awards and job progress are stored in the current browser profile. Keep the file in the same location and use the same browser. Private browsing or clearing site data may erase progress.

- Select a yellow sign on the map. Select **Tonka City** to reach the park, castle, and skyscraper sites.
- Drive by clicking the ground or using the arrow keys or WASD. Choose an arrow to work there. Space sends the truck to a nearby job. H sounds the horn. Escape goes back. Click **?** for a job guide.
- In the quarry, scoop the red and black piles and unload at the hopper on the left. Dig into the marked rock wall and scoop up the gold. There is also a bat cave.
- Clear snow and tow stranded cars, or dig the tunnel and build a desert highway. Each stage brings in its own vehicle.
- In the city, call a truck from the tray. Click a marker to work. For a crane lift, pick up the part and click the matching circle or drag it there.
- In the garage, fit four parts and tighten the bolts on each vehicle. Revisit any finished vehicle for paint, a wash or a seat behind the wheel.
- Return to completed sites to place decorations. Restart resets one job but keeps its certificate. Collect all seven awards and open Master Builder on the time card.
- Open the truck book to hear the original narration. Click the left or right half of a page to turn it.

## About this version
This is an independent browser adaptation of the supplied July 1996 game disc. Its JavaScript implements new controls, scripted construction tasks, saving and printing. It uses art, character animation, recorded speech, and sound effects from the supplied copy. Jobs and interactions have been simplified. The original opening movie, every dialogue branch, exact simulation and all incidental animations are outside this version. The source here is for the browser remake. No open-source license for the original artwork or recordings was found.

## Edit and rebuild
The archive contains the browser code and conversion scripts. The companion HTML already contains the converted art and audio. You can reuse those resources without extracting the ISO.

With Python 3.12 or later, run the following from the unzipped source folder, substituting the path to the downloaded HTML.

    python rebuild.py "C:/Games/Tonka Construction.html"

Make changes in `work/game.js` or `work/index.html`. Subsequent builds reuse the local media cache.

    python rebuild.py

The standalone file is written to `outputs/Tonka Construction.html`. Use a separate copy of the HTML as input. Rebuilding replaces the output.

### Optional conversion from the CD
The conversion uses the Windows tar utility with ISO support and the packages in requirements.txt. Run from the unzipped folder with the supplied disc image. It reads the DATA resources without running any legacy executables.

    python -m pip install -r requirements.txt
    python rebuild.py "C:/path/to/TONKA.ISO"

### Checks
Node 24 and Chrome on Windows are used only for the optional playthrough. The test opens a temporary browser profile. It checks actual clicks and save recovery, then advances animation time and selects reachable game controls to cover all seven certificates and the truck book.

    node work/smoke.cjs work/play.cjs

