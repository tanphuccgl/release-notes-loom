from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
ASSETS.mkdir(exist_ok=True)

size = 512
image = Image.new("RGB", (size, size), "#17233b")
draw = ImageDraw.Draw(image)
for y in range(size):
    ratio = y / (size - 1)
    color = (
        int(23 + ratio * 24),
        int(35 + ratio * 30),
        int(59 + ratio * 65),
    )
    draw.line((0, y, size, y), fill=color)

draw.rounded_rectangle((78, 70, 434, 442), radius=52, fill="#f8fafc")
draw.rounded_rectangle((116, 116, 396, 162), radius=20, fill="#635bff")
for y, width in ((220, 225), (282, 188), (344, 245)):
    draw.rounded_rectangle((120, y, 120 + width, y + 24), radius=12, fill="#9ba7bb")
    draw.ellipse((364, y - 5, 398, y + 29), fill="#13aa9a")
draw.line((381, 189, 381, 335), fill="#13aa9a", width=10)
draw.ellipse((367, 172, 395, 200), fill="#13aa9a")
draw.ellipse((367, 323, 395, 351), fill="#13aa9a")

image.resize((128, 128), Image.Resampling.LANCZOS).save(ASSETS / "icon.png", optimize=True)
image.save(ASSETS / "icon-512.png", optimize=True)
print("Created icon.png and icon-512.png")
