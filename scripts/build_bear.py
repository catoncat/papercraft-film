"""Package the offline teddy theatre or render a local photographic proof with WebCodecs."""
from __future__ import annotations

import argparse
import base64
import json
import mimetypes
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
APP = ROOT / 'app'
OUT = ROOT / 'exports' / 'bear'
# Coordinates in the two studio proof sheets. Customer inputs are four separate prints.
PROOFS = {
    'bear': [[1082, 422, 328], [554, 222, 166], [734, 221, 166], [915, 222, 166]],
    'chef': [[789, 407, 257], [411, 143, 121], [570, 154, 120], [741, 143, 121]],
}


def uri(data: bytes, mime: str) -> str:
    return 'data:' + mime + ';base64,' + base64.b64encode(data).decode('ascii')


def make_album(args) -> dict:
    if args.photos:
        images = []
        for p in args.photos:
            mime = mimetypes.guess_type(p)[0]
            if mime not in ('image/jpeg', 'image/png', 'image/webp'):
                raise ValueError('Use JPEG, PNG or WebP for the four photos')
            images.append(uri(p.read_bytes(), mime))
        return dict(images=images, label=args.label)
    if args.sheet:
        key = args.sheet.stem.removeprefix('spec_infant_').removesuffix('_1')
        if key not in PROOFS:
            raise ValueError('Use original spec_infant_bear_1.jpg or spec_infant_chef_1.jpg for --sheet')
        return dict(src=uri(args.sheet.read_bytes(), 'image/jpeg'), frames=PROOFS[key], label=args.label)
    return dict(label=args.label)


def standalone(album: dict, target: Path) -> None:
    """Inline ES module sources and assets so the preview also works offline over file://."""
    doc = (APP / 'bear.html').read_text(encoding='utf-8')
    original = re.search(r'<script type="importmap">(.*?)</script>', doc)[1]
    sources = json.loads(original)['imports']
    sources['three-core'] = './lib/three.core.js'
    modules = {}
    for key, path in sources.items():
        js = (APP / path).read_text(encoding='utf-8').replace('"./three.core.js"', '"three-core"')
        modules[key] = uri(js.encode(), 'text/javascript')
    main = (APP / 'bear/main.js').read_text(encoding='utf-8')
    for filename in ('valley.webp', 'toys.webp'):
        path = './bear/' + filename
        main = main.replace(path, uri((APP / path).read_bytes(), 'image/webp'))
    doc = doc.replace(original, json.dumps(dict(imports=modules)))
    doc = doc.replace('src="./bear/main.js"', 'src="' + uri(main.encode(), 'text/javascript') + '"')
    doc = doc.replace('application/json">{}</script>', 'application/json">' +
                      json.dumps(album).replace('<', r'\u003c') + '</script>')
    target.write_text(doc, encoding='utf-8')


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    group = ap.add_mutually_exclusive_group()
    group.add_argument('--sheet', type=Path, help='Internal studio sample proof only')
    group.add_argument('--photos', nargs=4, type=Path, help='Four local photos, in story order')
    ap.add_argument('--label', default='', help='Optional dedication (up to ten characters)')
    ap.add_argument('--video', action='store_true')
    ap.add_argument('--name', default='伴熊奇旅')
    args = ap.parse_args()
    if Path(args.name).name != args.name or not args.name or len(args.label) > 10:
        ap.error('Use a plain file name and a short dedication')
    album = make_album(args)
    OUT.mkdir(exist_ok=True, parents=True)
    target = OUT / (args.name + '.html')
    standalone(album, target)
    print(target, flush=True)
    if args.video:
        from build_papercraft_mp4 import PRESETS, render_mp4
        path = OUT / (args.name + '.mp4')
        result = render_mp4([('share', path, PRESETS['share'])], duration=25,
                            entry='bear.html', album=album, ignore_local_cast=True)
        print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
