"""Export Motorziq's approved, outlined SVGs using macOS AppKit and Pillow."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
from xml.etree import ElementTree

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
LOGO = Path("public/assets/img/logo")
ASSETS = Path("mobile-app/assets/brand")
CATALOG = Path("mobile-app/ios/Runner/Assets.xcassets")
NAVY = "#080F1E"


def export(destination, temp):
    renderer = temp / "render"
    subprocess.run(["swiftc", "-module-cache-path", str(temp / "modules"),
                    str(ROOT / "mobile-app/tooling/render-app-icon.swift"), "-o", str(renderer)], check=True)

    def output(path):
        target = destination / path
        target.parent.mkdir(parents=True, exist_ok=True)
        return target

    def raster(name, width):
        svg = ROOT / LOGO / f"motorziq{name}.svg"
        dimensions = ElementTree.parse(svg).getroot().attrib
        height = round(width * int(dimensions["height"]) / int(dimensions["width"]))
        png = temp / f"render{name}.png"
        subprocess.run([renderer, svg, png, str(width), str(height)], check=True)
        with Image.open(png) as image:
            return image.convert("RGBA")

    def square(image, path, size):
        image.resize((size, size), Image.Resampling.LANCZOS).save(output(path))

    launcher = raster("-app-icon", 1536)
    opaque = Image.new("RGB", launcher.size, NAVY)
    opaque.paste(launcher, mask=launcher.getchannel("A"))
    maskable = raster("-maskable", 1536).convert("RGB")
    favicon = raster("-favicon", 512)
    mark = raster("", 1024)
    for suffix in ("", "-horizontal-dark", "-horizontal-light"):
        name = f"motorziq{suffix}.svg"
        shutil.copyfile(ROOT / LOGO / name, output(ASSETS / name))

    square(launcher, ASSETS / "icon-512.png", 512)
    square(maskable, ASSETS / "icon-maskable-512.png", 512)
    pwa = Path("public/assets/img/pwa")
    fav = Path("public/assets/img/favicon")
    web = Path("mobile-app/web")
    for size in (192, 512):
        square(launcher, pwa / f"icon-{size}.png", size)
        square(launcher, web / f"icons/Icon-{size}.png", size)
        square(maskable, web / f"icons/Icon-maskable-{size}.png", size)
    square(maskable, pwa / "icon-maskable-512.png", 512)
    for path in (fav / "apple-touch-icon.png", pwa / "apple-touch-icon.png"):
        square(opaque, path, 180)
    square(favicon, fav / "favicon-32.png", 32)
    square(favicon, fav / "favicon.png", 64)
    square(favicon, web / "favicon.png", 32)
    for path in (fav / "favicon.ico", Path("public/favicon.ico")):
        favicon.save(output(path), sizes=[(16, 16), (32, 32), (48, 48)])

    iconset = CATALOG / "AppIcon.appiconset"
    records = json.loads((ROOT / iconset / "Contents.json").read_text())["images"]
    for entry in records:
        side = float(entry["size"].split("x")[0]) * int(entry["scale"][:-1])
        square(opaque, iconset / entry["filename"], int(side))
    launchset = CATALOG / "LaunchImage.imageset"
    for entry in json.loads((ROOT / launchset / "Contents.json").read_text())["images"]:
        square(launcher, launchset / entry["filename"], 168 * int(entry["scale"][:-1]))
    android = Path("mobile-app/android/app/src/main/res")
    for density, size in (("mdpi", 48), ("hdpi", 72), ("xhdpi", 96),
                          ("xxhdpi", 144), ("xxxhdpi", 192)):
        square(launcher, android / f"mipmap-{density}/ic_launcher.png", size)

    square(mark, LOGO / "motorziq-email.png", 144)
    card = Image.new("RGB", (1200, 630), NAVY)
    pen = ImageDraw.Draw(card)
    fonts = ROOT / "public/assets/fonts/motorziq"

    def lettering(xy, text, family, size, color):
        font = ImageFont.truetype(str(fonts / f"{family}.ttf"), size)
        pen.text(xy, text, font=font, fill=color, anchor="lt")

    lockup = raster("-horizontal-dark", 625)
    card.paste(lockup, (72, 135), lockup)
    lettering((78, 86), "Automotive Business OS", "Inter", 29, "#22D3EE")
    lettering((75, 332), "The Engine Behind", "Sora", 57, "#FFFFFF")
    lettering((75, 410), "Your Business.", "Sora", 57, "#FFFFFF")
    pen.line((78, 543, 1122, 543), fill="#64748B", width=2)
    lettering((78, 569), "A product by Obtain Solutions.", "Inter", 23, "#F8FAFC")
    card.save(output(LOGO / "motorziq-social.png"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-root", type=Path, default=ROOT, help="stage exports in another directory")
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="motorziq-assets-") as scratch:
        export(args.output_root.resolve(), Path(scratch))
