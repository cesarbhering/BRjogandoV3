# Where to tap for a text: prints "x y" of the middle of the smallest element with it. Used by app-smoke.sh.
import re
import sys
import xml.etree.ElementTree as ET

best = None
try:
    nodes = list(ET.parse(sys.argv[1]).iter("node"))
except (OSError, ET.ParseError):
    sys.exit(1)
for node in nodes:
    if sys.argv[2] not in (node.get("text", "").strip(), node.get("content-desc", "").strip()):
        continue
    left, top, right, bottom = map(int, re.findall(r"-?\d+", node.get("bounds", "0 0 0 0")))
    area = (right - left) * (bottom - top)
    # A switch is named after its label: tapping it, or the label, does the same.
    if area > 0 and (best is None or area < best[0]):
        best = (area, (left + right) // 2, (top + bottom) // 2)
if not best:
    sys.exit(1)
print(best[1], best[2])
