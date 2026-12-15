# Slot machine nail cut-outs

`cutout.py` turns one nail-set photo into the five images the homepage slot
machine uses: `thumb`, `index`, `middle`, `ring` and `pinky` as transparent WebP
cut-outs (just the nail, tip pointing up, 480 px tall), plus `preview.png`, a
strip of all five on cream (#fbf6f1) for emails. Everything runs locally. The
photos never leave the machine.

It uses Segment Anything (SAM ViT-L, ONNX, loaded through `rembg`) prompted
with a rough box and a tip point for each nail, then cleans, rotates, feathers
and crops the mask. Each set is described by one small JSON file in `sets/`.

## One-time setup

Use Python 3.11 or newer. Keep the venv and the model weights outside the repo:
the weights are about 1.2 GB and must never be committed.

```sh
python -m venv C:/somewhere/cutouts-venv
C:/somewhere/cutouts-venv/Scripts/pip install rembg onnxruntime opencv-python-headless pillow numpy
```

The first run downloads the SAM weights into `U2NET_HOME` (default `~/.u2net`).
Set `U2NET_HOME` to a folder outside the repo to choose where they go.

## Choosing photos

Only cut a set when all five nails can be cut cleanly: each nail fully visible
(not cut off, not behind another finger), sharp, and at least about 120 px long
in the photo. The **thumb** is usually what fails. In stacked-hands and
both-hands-on-the-rest photos it is hidden or seen edge-on, and in "heart" poses
it is seen tip-on, so it looks round. Photos of one open hand, with the fingers
curled toward the camera or resting flat, work best. You can mix nails from
both hands, or from two photos of the same set (see `source` below).

## Making a set

1. Find each nail's pixel coordinates. Any image viewer that shows the cursor
   position works. Coordinates are in the photo's own pixels after EXIF
   rotation (the `public/portfolio` WebPs are 1500x2000).
2. Write `sets/<set-id>.json`:

   ```json
   {
     "id": "candy-cane-french",
     "source": "public/portfolio/IMG_9000.webp",
     "nails": {
       "thumb":  {"box": [345, 1045, 640, 1240], "tip": [632, 1165]},
       "index":  {"box": [450, 575, 635, 800],   "tip": [468, 785]},
       "middle": {"box": [700, 712, 910, 922],   "tip": [712, 902]},
       "ring":   {"box": [785, 920, 995, 1085],  "tip": [797, 1068]},
       "pinky":  {"box": [835, 1195, 1050, 1300], "tip": [847, 1250],
                  "source": "C:/photos/other-hand.jpg"}
     }
   }
   ```

   Per nail:
   - `box` (required): `[x0, y0, x1, y1]`, a rough rectangle around the nail.
     Make it a little loose, never tight. A box that cuts off part of the nail
     makes SAM drop that part.
   - `tip` (required): a point at or near the free edge. It only decides which
     end of the nail faces up.
   - `points`: extra positive clicks `[[x, y], ...]` inside the nail. Add a few
     on nude, clear or glittery areas if the mask misses them. The default is
     the box centre.
   - `neg`: negative clicks on skin or background that leaked into the mask.
   - `source`: use a different photo for this nail. Relative paths are from
     the repo root.
   - `margin` (default 0.45): how much context around the box goes to SAM.
   - `erode` (default 1.5): pixels trimmed off the edge at output size, to drop
     the skin-coloured rim.
   - `angle_adjust`: extra rotation in degrees, if the automatic tip-up is off.
3. Run it, writing overlays to a scratch folder:

   ```sh
   U2NET_HOME=C:/somewhere/models C:/somewhere/cutouts-venv/Scripts/python \
     scripts/slot-cutouts/cutout.py scripts/slot-cutouts/sets/candy-cane-french.json \
     --debug-dir C:/somewhere/debug
   ```

   Output goes to `public/slot-nails/<id>/`. Add `--out-root <dir>` to try
   things somewhere else first. Add `--only middle,ring` to redo some nails;
   the preview is rebuilt from the files on disk.
4. **Look at every result.** Open `<debug>/<id>_<finger>_seg.jpg`, which shows
   the mask in green with the box, clicks and tip marked. Then look at the
   five WebPs on a light and a dark background. Redo or drop any nail with
   skin, a halo, a ragged edge, a chopped tip or the wrong end up.
4b. **Finish the set** so it matches the rest of the machine. Cut into a
   scratch folder with `--out-root`, then run
   `python scripts/slot-cutouts/finish.py <raw-root> public/slot-nails <set-id>`.
   It fits each nail into the same symmetric almond outline per finger (taken
   from the Gemini-redrawn Christmas sets), evens the exposure across the five,
   adds a soft gel-dome light, removes lamp glare, and rebuilds `preview.png`.
   It also writes `compare.png` (raw above, finished below); delete it before
   committing. The glare remover keeps small round dots but erases other
   white paint, so add `:nospec` after the id (`<set-id>:nospec`) when the
   design has white line art, white stripes or white charms, and check the
   compare sheet either way.
5. Add the set to `src/lib/slot-sets-data.ts`. Give it a short appealing
   `name`, set `season` (for example `"christmas"`, or `null` for year-round),
   `source: "portfolio"` with `portfolioFile`, or `source: "inspo"` for an
   owner-supplied reference photo. Never rename a shipped `id`, because
   appointments store it. Then run `npm test`.

Each output is about 8 to 16 KB per nail and 70 to 90 KB per preview. The
script lowers WebP quality if a nail goes over `--max-kb` (default 60).

Owner-supplied inspiration photos (other artists' sets) go in
`scripts/slot-cutouts/inspo-src/`, which is git-ignored: the cut-outs ship, the
source photos never do, and they are never used as site photos. Their sets use
`source: "inspo"` in `slot-sets-data.ts`, and the slot machine then says "a
full set Gabs can do" instead of "has done".

`sets/_rejected/` holds prompt files for photos that were tried and dropped.
Each one has a `_note` field with the reason.
