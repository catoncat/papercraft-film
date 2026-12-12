"""Exercise the staff and recipient flows over file://, with all network traffic offline."""
import argparse
import json
import subprocess
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

from browser_launch import launch_chromium
from build_bear import APP, OUT, standalone


def check_movie(path: Path):
    raw = subprocess.check_output(['ffprobe', '-v', 'error', '-of', 'json', '-show_entries',
        'format=duration:stream=codec_type,width,height,codec_name', str(path)])
    media = json.loads(raw)
    assert abs(float(media['format']['duration']) - 25) < .55, media
    streams = {s['codec_type']: s for s in media['streams']}
    video = streams['video']
    assert 'audio' in streams and (video['width'], video['height']) == (1920, 1080), media
    print(media)


def run(page, path, size, folder, family=False):
    page.set_viewport_size(dict(width=size[0], height=size[1]))
    page.goto(path.as_uri())
    page.wait_for_selector('#play:enabled', timeout=10000)
    page.wait_for_function('document.querySelector("#film").width > 300')
    assert page.locator('#change').count() == int(not family)
    page.screenshot(path=folder / f'{"family" if family else "studio"}-{size[0]}.jpg')
    page.locator('#play').click()
    page.wait_for_function("document.querySelector('#scrub').valueAsNumber > .28")
    fps = page.evaluate("""async () => {
      const slider = document.querySelector('#scrub');
      const start = performance.now();
      let frames = 0, last = slider.value;
      do {
        await new Promise(requestAnimationFrame);
        if (slider.value !== last) frames++;
        last = slider.value;
      } while (performance.now()-start < 1600);
      return frames*1000/(performance.now()-start);
    }""")
    print(size, 'FPS', round(fps, 1), flush=True)
    assert fps >= 55
    page.locator('#play').click()
    rect = page.locator('#film').bounding_box()
    assert rect['width'] <= size[0] and rect['height'] < size[1]
    nav = page.locator('nav').bounding_box()
    turned = family and size[0] < size[1]
    if turned:
        assert nav['x'] + nav['width'] <= rect['x']+1 and rect['height'] > size[1]*.6
    else:
        assert nav['y'] >= rect['y']+rect['height']-1
    before = page.locator('#film').screenshot()
    x, y = rect['x']+.245*rect['width'], rect['y']+.62*rect['height']
    if turned:
        x, y = rect['x']+.38*rect['width'], rect['y']+.245*rect['height']
    if family:
        page.touchscreen.tap(x, y)
    else:
        page.mouse.click(x, y)
    page.wait_for_timeout(220)
    assert before != page.locator('#film').screenshot(), 'teddy tap has no effect'


def verify(studio: Path, record: bool, folder: Path):
    errors = []
    with sync_playwright() as p:
        browser = launch_chromium(p)
        def new_page(mobile=False):
            page = browser.new_page(is_mobile=mobile, has_touch=mobile, accept_downloads=True)
            page.context.set_offline(True)
            page.on('pageerror', lambda err: errors.append(str(err)[:200]))
            page.on('console', lambda m: errors.append(m.text[:180]) if m.type == 'error' else None)
            page.on('request', lambda r: errors.append(r.url[:100]) if r.url.startswith('http') else None)
            return page
        page = new_page()
        run(page, studio, (1280, 800), folder)
        def share(dest):
            with page.expect_download() as d:
                page.click('#share')
            d.value.save_as(dest)
            text = dest.read_text()
            assert 'id="editor"' not in text and '"frames":' not in text and '"family":true' in text
        share(folder / 'family.html')
        page.click('#change')
        # Four unrelated prints stand in for the photographer's input files.
        page.locator('#files').set_input_files([APP / 'assets' / 'props' / (name+'.webp')
            for name in ('summer_whale', 'summer_crescent_moon', 'spring_tulip_tree', 'autumn_hot_air_balloon')])
        page.wait_for_function('!document.querySelector("#apply").disabled')
        assert page.inner_text('#error') == ''
        page.locator('#slots input').first.press('End')
        r = page.locator('#slots canvas').first.bounding_box()
        page.mouse.move(r['x']+50, r['y']+50)
        page.mouse.down()
        page.mouse.move(r['x']+70, r['y']+56)
        page.mouse.up()
        page.fill('#name', '星光<旅程')
        page.screenshot(path=folder / 'editor.jpg')
        page.click('#apply')
        page.wait_for_function('document.querySelector("#scrub").valueAsNumber > .1')
        page.click('#play')
        share(folder / 'changed.html')
        assert '星光\\u003c旅程' in (folder/'changed.html').read_text()
        assert (folder/'family.html').read_bytes() != (folder/'changed.html').read_bytes()
        mobile = new_page(True)
        run(mobile, folder/'family.html', (844, 390), folder, True)
        run(mobile, folder/'changed.html', (915, 412), folder, True)
        run(mobile, folder/'family.html', (390, 844), folder, True)
        mobile.close()
        if record:
            with page.expect_download(timeout=36000) as d:
                page.click('#save')
            path = folder / d.value.suggested_filename
            d.value.save_as(path)
            check_movie(path)
        browser.close()
        assert not errors, errors
        print('Offline previews, four-file import, reframe, dedication and family copies OK')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--studio', type=Path)
    ap.add_argument('--record', action='store_true')
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        studio = args.studio or Path(tmp) / 'toys.html'
        if not args.studio:
            standalone({}, studio)
        verify(studio.resolve(), args.record, Path(tmp))
