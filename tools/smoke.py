"""Run with Python, Playwright and its Chromium browser installed.

Default to the local index. Pass an HTTP(S) URL to check a deployed version.
"""
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright


SITE = sys.argv[1] if len(sys.argv) > 1 else (Path(__file__).resolve().parents[1] / "index.html").as_uri()


def check(browser, width, height):
    errors = []
    mobile = width < 600
    page = browser.new_page(
        viewport={"width": width, "height": height},
        reduced_motion="reduce",
        is_mobile=mobile,
        has_touch=mobile,
    )
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    # The entire guide and overview must work even when both providers are offline.
    page.route("https://tiles.openfreemap.org/**", lambda route: route.abort())
    page.route("https://server.arcgisonline.com/**", lambda route: route.abort())
    page.goto(SITE, wait_until="domcontentloaded")
    find = page.locator
    expect(find(".card")).to_have_count(136)
    expect(find(".pin").first).to_be_visible()
    assert page.evaluate("document.body.scrollWidth === innerWidth")
    assert page.evaluate("""() => Array.from(document.querySelectorAll('.pin')).reduce(
        (total, el) => total + Number(el.querySelector('b')?.textContent || 1), 0)""") == 136
    assert page.evaluate("""() => Array.from(document.querySelectorAll('.pin')).every(b => {
        const rect = b.getBoundingClientRect();
        return b.contains(document.elementFromPoint(rect.x+rect.width/2, rect.y+rect.height/2));
    })""")
    if not mobile:
        assert page.evaluate("""async () => {
          await Promise.all(places.map(async p => {
            const img = new Image();
            img.src = 'images/' + p.id + '.jpg';
            await img.decode();
          }));
          return new Set(places.map(p => p.slug)).size;
        }""") == 136
    find("#search").fill("no result for this text")
    expect(find(".card")).to_have_count(0)
    expect(find("#tourBtn")).to_be_disabled()
    find(".empty button").click()
    find("#category").select_option("Wildlife")
    expect(find(".card")).to_have_count(7)
    find("#tourBtn").click()
    expect(find("#mapNotice")).to_be_visible()
    find("#pause").click()
    name = find("#place h2").inner_text()
    find("#next").click()
    expect(find("#place h2")).not_to_have_text(name)
    find("#previous").click()
    expect(find("#place h2")).to_have_text(name)
    find("#back").click()
    expect(find("#tourBar")).to_be_hidden()
    find("#explore").click()
    find("#search").fill("Galapagos")
    find("#search").press("Enter")
    expect(find("#place h2")).to_have_text("Galápagos Islands")
    expect(find(".pin.selected")).to_be_visible()
    expect(find("#back")).to_be_focused()
    page.keyboard.press("Escape")
    expect(find("#card-123 .view")).to_be_focused()
    page.keyboard.press("Enter")
    expect(find("#place h2")).to_have_text("Galápagos Islands")
    find("#saveDetail").click()
    find("#saved").click()
    expect(find(".card")).to_have_count(1)
    find("#explore").click()
    find("#card-135 .view").click()
    expect(find("#place h2")).to_have_text("Tahiti")
    assert "#place=tahiti" in page.url
    assert "-17.6509%2C-149.426" in find("#googleMaps").get_attribute("href")
    assert "-17.6509%2C-149.426" in find("#street").get_attribute("href")
    if mobile:
        find("#back").tap()
        expect(find(".pin.highlight")).to_have_count(0)
    else:
        find("#back").click()
    find("[data-layer=dark]").click()
    find("[data-layer=satellite]").click()
    expect(find("#mapNotice")).to_contain_text("Satellite")
    expect(find("[data-layer=map]")).to_have_attribute("aria-pressed", "true")
    assert not errors, errors
    page.context.close()
    print(f"Passed at {width} × {height}")


if __name__ == "__main__":
    with sync_playwright() as pw:
        chromium = pw.chromium.launch()
        try:
            check(chromium, 1366, 768)
            check(chromium, 390, 844)
        finally:
            chromium.close()
