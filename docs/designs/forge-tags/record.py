"""Record the built article and its link targets."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import sys
import threading
from playwright.sync_api import sync_playwright

here = Path(__file__).resolve().parent
prompts = (here / "README.md").read_text().split("## Storyboard\n")[1].split("\n\n")[0].splitlines()
assert len(prompts) == 4
site = Path(sys.argv[1]).resolve(strict=True)
slug = "terraphim-forge-blood-preview"
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=site))
threading.Thread(target=server.serve_forever, daemon=True).start()
size = dict(width=1280, height=900)
with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    context = browser.new_context(viewport=size, record_video_dir=here, record_video_size=size)
    page = context.new_page()
    page.goto(f"http://127.0.0.1:{server.server_port}/post/{slug}/", wait_until="domcontentloaded")
    heading = page.locator("h1").first
    assert "Terraphim Agents Forge" in heading.inner_text()
    tags = page.locator(".tags")
    assert tags.locator(".tech-tag").all_text_contents() == ["blood", "bloodlang", "programming-languages", "gitea", "terraphim", "ci", "ai-agents"]
    steps = [(heading, ""), (tags, ""), (page.get_by_role("link", name="Kit Langton", exact=True), "https://kitlangton.com/"), (page.get_by_role("link", name="Anomaly", exact=True), "https://github.com/anomalyco/blood")]
    for number, (item, href) in enumerate(steps):
        if href:
            assert item.get_attribute("href") == href
        item.evaluate("""(el, text) => {
            document.querySelectorAll('[data-focus]').forEach(t => t.style.outline = '');
            el.scrollIntoView({block:'center',behavior:'instant'});
            el.dataset.focus = 'true';
            el.style.outline = '2px solid #1687cd';
            el.style.outlineOffset = '3px';
            const box = document.getElementById('caption') || document.createElement('div');
            box.id = 'caption';
            box.style.cssText = 'position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#0d2036;color:white;padding:15px;border-radius:10px;font:20px system-ui;white-space:pre;text-align:center;z-index:99999';
            box.textContent = text + (el.href ? '\\n' + el.href : '');
            document.body.appendChild(box);
        }""", prompts[number])
        page.wait_for_function("""() => {
            const focus = [...document.querySelectorAll('[data-focus]')].find(t => t.style.outline);
            const rect = focus.getBoundingClientRect();
            return rect.top > 80 && rect.bottom < document.getElementById('caption').getBoundingClientRect().top;
        }""", timeout=3000)
        page.wait_for_timeout(15000)
    video = page.video
    context.close()
    browser.close()
    raw = Path(video.path())
server.shutdown()
server.server_close()
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(raw), "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(here / "forge-guided-demo-2027-01-02.mp4")], check=True, timeout=90)
raw.unlink()
