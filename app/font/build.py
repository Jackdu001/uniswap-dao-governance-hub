"""Builds the app's three text weights from Inter, the open font whose letters come closest to the ones on Uniswap's own app.

Uniswap's app uses Basel Grotesk, which is sold by its maker, so no part of it is in here. Inter is under the
SIL Open Font License 1.1 (OFL.txt), which allows changed versions. "Hub Sans" is Inter's large-size drawing in
three fixed weights, with only Latin letters, so that it is small enough to be stored inside the page.

    python3 build.py <inter-latin-standard-normal.woff2 from the npm package @fontsource-variable/inter>
"""
import sys, pathlib
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools import subset
out = pathlib.Path(__file__).parent
for name, css, wght, opsz in (("Regular", 400, 490, 30), ("SemiBold", 600, 610, 30), ("Bold", 700, 670, 32)):
    f = instantiateVariableFont(TTFont(sys.argv[1]), {"wght": wght, "opsz": opsz})
    o = subset.Options(); o.layout_features = ["kern", "mark", "mkmk", "ccmp", "locl", "tnum"]; o.hinting = False; o.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    s = subset.Subsetter(o); s.populate(unicodes=list(f.getBestCmap())); s.subset(f)
    n = f["name"]
    for i, v in {1: "Hub Sans", 2: "Regular", 3: f"HubSans-{name}", 4: f"Hub Sans {name}", 6: f"HubSans-{name}", 16: "Hub Sans", 17: name}.items(): n.setName(v, i, 3, 1, 0x409)
    f["OS/2"].usWeightClass = css; f.flavor = "woff2"
    p = out / f"hub-sans-{css}.woff2"; f.save(p); print(p.name, p.stat().st_size, "bytes,", len(f.getBestCmap()), "characters", [r.FeatureTag for r in f["GSUB"].table.FeatureList.FeatureRecord])
