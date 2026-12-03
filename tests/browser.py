"""Run representative Chromium journeys with the generated local preview."""
import argparse
import re
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright


def verify(url, executable, axe, captures):
    origin = urlparse(url).netloc
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=executable)
        for width, height in ((1440, 1000), (390, 844), (320, 740)):
            context = browser.new_context(viewport={"width": width, "height": height},
                                          is_mobile=width < 600, has_touch=width < 600,
                                          reduced_motion="reduce")
            page = context.new_page()
            outbound, errors, failures = [], [], []

            def handle(route):
                if urlparse(route.request.url).netloc == origin:
                    route.continue_()
                else:
                    outbound.append(route.request.url)
                    route.abort()

            page.route("**/*", handle)
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("requestfailed", lambda request: failures.append(request.url))
            response = page.goto(url, wait_until="networkidle")
            assert response.status == 200
            expect(page.get_by_role("heading", level=1)).to_have_text("Adversity Builds Capacity")
            if width == 1440:
                assert page.locator(".home-hero h1").evaluate("""heading => {
                    const range = document.createRange();
                    range.selectNodeContents(heading);
                    return range.getClientRects().length;
                }""") == 1, "Desktop hero title wraps"
            hero = page.locator(".hero-photo img")
            expect(hero).to_be_visible()
            assert hero.evaluate("(image) => image.complete && image.naturalWidth > 0")

            if captures and width in (390, 1440):
                page.screenshot(path=str(captures / f"home-{width}.png"))
                for path, label in (("/about/", "about"), ("/events/", "events")):
                    page.goto(url.rstrip("/") + path, wait_until="networkidle")
                    page.screenshot(path=str(captures / f"{label}-{width}.png"))
                page.goto(url, wait_until="networkidle")

            page.keyboard.press("Tab")
            skip = page.get_by_role("link", name="Skip to content")
            expect(skip).to_be_focused()
            assert skip.evaluate("(el) => getComputedStyle(el).outlineStyle") == "solid"
            page.keyboard.press("Enter")
            expect(page.get_by_role("main")).to_be_focused()
            def main_menu():
                if width < 600:
                    disclosure = page.locator(".mobile-nav > summary")
                    disclosure.click()
                    expect(page.locator(".mobile-nav")).to_have_attribute("open", "")
                return page.get_by_role("navigation", name="Main navigation")

            page.get_by_role("link", name="Join the Saturday Ruck").click()
            expect(page.get_by_role("heading", level=1)).to_have_text("The Saturday Ruck")
            expect(page.get_by_text("Every Saturday · Oslo, Norway")).to_be_visible()
            expect(page.get_by_text("Participation is free.", exact=False)).to_be_visible()
            expect(page.get_by_text("Packs and weights are available to borrow.", exact=False)).to_be_visible()
            page.get_by_role("link", name="Ask the crew", exact=True).click()
            expect(page.get_by_role("main").locator('a[href^="mailto:"]')).to_have_attribute(
                "href", "mailto:polarisruckingcrew@gmail.com")

            main_menu().get_by_role("link", name="Events", exact=True).click()
            expect(main_menu().get_by_role("link", name="Events", exact=True)).to_have_attribute("aria-current", "page")
            if width < 600:
                page.locator(".mobile-nav > summary").click()
            expect(page.locator("#upcoming")).to_contain_text("There are no upcoming special events")
            page.locator("#past").get_by_role("link", name=re.compile("Earn Your Patch")).click()
            expect(page.get_by_text("Past event", exact=True)).to_be_visible()
            expect(page.get_by_role("heading", name="Packing list")).to_be_visible()

            main_menu().get_by_role("link", name="Blog", exact=True).click()
            page.get_by_role("link", name="Browse topics").click()
            page.get_by_role("link", name="Rucking", exact=True).first.click()
            expect(page.get_by_role("heading", level=1)).to_have_text("Rucking")
            page.get_by_role("main").get_by_role("link", name=re.compile("How Much Weight")).click()
            expect(page.get_by_role("heading", level=1)).to_contain_text("How Much Weight")
            expect(page.get_by_text("By RuckLeader", exact=False)).to_be_visible()
            expect(page.locator("table").first).to_be_visible()

            more = page.get_by_role("navigation", name="More from Polaris")
            more.get_by_role("link", name="Ruck Clubs").click()
            expect(page.get_by_role("link", name="Open the community ruck club map")).to_have_attribute(
                "href", "https://www.myruck.club/#/")
            more.get_by_role("link", name="Volunteering").click()
            expect(page.get_by_role("heading", level=1)).to_have_text("Volunteering")

            for path in ("/", "/saturday-ruck/", "/events/", "/blog/", "/testimonials/",
                         "/video-gallery/", "/contact/", "/cact/", "/polaris-way/"):
                page.goto(url.rstrip("/") + path)
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, path)
                assert page.locator("img:not([alt])").count() == 0, path
                if axe and width in (1440, 390):
                    page.evaluate(axe)
                    results = page.evaluate("""() => axe.run({runOnly: {type: 'tag',
                        values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']}})""")
                    assert not results["violations"], (width, path, [
                        (item["id"], [n["target"] for n in item["nodes"]])
                        for item in results["violations"]
                    ])

            response = page.goto(url.rstrip("/") + "/missing-example/")
            assert response.status == 404
            expect(page.get_by_role("heading", level=1)).to_have_text("Page not found")
            assert not outbound and not errors, (outbound, errors)
            # Navigating away cancels pending document resources. Any other network failure is unexpected.
            assert all(urlparse(request).path.startswith("/media/") for request in failures), failures
            print(f"Chromium {width}×{height}: newcomer, events, articles, directory, volunteering and 404 passed")
            context.close()
        browser.close()


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("url", nargs="?", default="http://127.0.0.1:3000/")
    args.add_argument("--executable")
    args.add_argument("--axe", type=Path, help="Optional local axe-core minified JavaScript")
    args.add_argument("--captures", type=Path, help="Optional screenshot output directory")
    options = args.parse_args()
    if options.captures:
        options.captures.mkdir(parents=True, exist_ok=True)
    verify(options.url, options.executable, options.axe.read_text() if options.axe else None, options.captures)
