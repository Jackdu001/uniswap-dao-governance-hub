"""Builds the app's three text weights from IBM Plex Sans, an open font drawn for technical and official text.

IBM Plex Sans is under the SIL Open Font License 1.1 (OFL.txt), which allows changed versions under another name.
"Hub Sans" is IBM Plex Sans in three fixed, slightly heavier weights, with only Latin letters,
so that it is firm on a dark screen and small enough to be stored inside the page.

    python3 build.py <ibm-plex-sans-latin-standard-normal.woff2 from the npm package @fontsource-variable/ibm-plex-sans>
"""
import sys, pathlib
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset
out = pathlib.Path(__file__).parent
for name, css, wght, wdth in (("Regular", 400, 455, 100), ("SemiBold", 600, 630, 100), ("Bold", 700, 690, 100)):
    f = instantiateVariableFont(TTFont(sys.argv[1]), {"wght": wght, "wdth": wdth})
    o = subset.Options(); o.layout_features = ["kern", "mark", "mkmk", "ccmp", "locl", "liga"]; o.hinting = False; o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    s = subset.Subsetter(o); s.populate(unicodes=list(f.getBestCmap())); s.subset(f)
    n = f["name"]
    for i, v in {1: "Hub Sans", 2: "Regular", 3: f"HubSans-{name}", 4: f"Hub Sans {name}", 6: f"HubSans-{name}", 16: "Hub Sans", 17: name}.items(): n.setName(v, i, 3, 1, 0x409)
    f["OS/2"].usWeightClass = css; f.flavor = "woff2"
    p = out / f"hub-sans-{css}.woff2"; f.save(p); print(p.name, p.stat().st_size, "bytes,", len(f.getBestCmap()), "characters")
