"""Run representative Chromium journeys with the generated local preview."""
import argparse
import re
from pathlib import Path
from urllib.parse import unquote, urlparse

from playwright.sync_api import expect, sync_playwright


def verify_header_without_web_fonts(browser, url):
    page = browser.new_page(viewport={"width": 1152, "height": 900})
    page.goto(url)
    page.evaluate("document.fonts.ready")
    header = page.locator(".site-header")
    height = header.bounding_box()["height"]

    page.route("**/assets/fonts/*.woff2", lambda route: route.abort())
    page.locator(".desktop-nav").get_by_role("link", name="About", exact=True).click()
    expect(page.get_by_role("heading", level=1)).to_have_text("The Founder")
    assert not page.evaluate("document.fonts.check('500 17px Oswald')")
    assert header.bounding_box()["height"] == height
    links = page.locator(".desktop-nav > nav > a, .desktop-nav .event-nav-item > a")
    assert len({link.bounding_box()["y"] for link in links.all()}) == 1
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.close()


def verify(url, executable, axe, captures):
    origin = urlparse(url).netloc
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=executable)
        verify_header_without_web_fonts(browser, url)
        for width, height in ((1440, 1000), (820, 820), (390, 844), (320, 740)):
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
            brand = page.get_by_role("link", name="Polaris Rucking Crew home")
            expect(brand).to_have_attribute("href", "/")
            expect(brand.locator(".brand-tagline")).to_have_text("ADVERSITY | TEAMWORK | BELONGING")
            assert brand.locator("img").evaluate("image => image.decode().then(() => image.naturalWidth > 0)")
            assert brand.evaluate("""brand => {
                const midpoint = selector => {
                    const range = document.createRange();
                    range.selectNodeContents(brand.querySelector(selector));
                    const text = range.getBoundingClientRect();
                    return text.left + text.width / 2;
                };
                return Math.abs(midpoint('.brand-name') - midpoint('.brand-tagline')) < 1;
            }""")
            expect(page.get_by_role("heading", level=1)).to_have_text("Adversity Builds Capacity")
            if width in (1440, 820, 390):
                assert page.locator(".home-hero h1").evaluate("""heading => {
                    const range = document.createRange();
                    range.selectNodeContents(heading);
                    return range.getClientRects().length;
                }""") == (1 if width == 1440 else 2), (width, "Hero title line count")
            hero = page.locator(".hero-photo img")
            expect(hero).to_be_visible()
            expect(hero).to_have_attribute("src", "/media/home-training-header-798.webp")
            assert hero.evaluate("(image) => image.complete && image.naturalWidth > 0")
            cluster = page.locator(".community-events")
            community = cluster.get_by_role("heading", name="The Community").bounding_box()
            events_section = cluster.locator("#specialevents").bounding_box()
            sponsorship = cluster.locator("#sponsorship").bounding_box()
            assert events_section["x"] == community["x"] and events_section["y"] > community["y"]
            if width <= 767:
                assert sponsorship["y"] >= events_section["y"] + events_section["height"]
            else:
                assert abs(sponsorship["y"] - community["y"]) < 1 and sponsorship["x"] > community["x"]

            if captures and width in (390, 820, 1440):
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

            uses_mobile_menu = page.locator(".mobile-nav > summary").is_visible()

            def main_menu():
                if uses_mobile_menu:
                    disclosure = page.locator(".mobile-nav > summary")
                    if page.locator(".mobile-nav").get_attribute("open") is None:
                        disclosure.click()
                    expect(page.locator(".mobile-nav")).to_have_attribute("open", "")
                return page.get_by_role("navigation", name="Main navigation")

            home_link = main_menu().get_by_role("link", name="Home", exact=True)
            expect(home_link).to_have_attribute("href", "/")
            expect(home_link).to_have_attribute("aria-current", "page")
            expect(home_link).to_have_css("color", "rgb(255, 255, 255)")
            if uses_mobile_menu:
                home_link.press("Escape")
                expect(home_link).to_be_hidden()
                expect(page.locator(".mobile-nav > summary")).to_be_focused()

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
            if uses_mobile_menu:
                page.locator(".mobile-nav > summary").click()
            expect(page.locator("#upcoming")).to_contain_text("There are no upcoming special events")
            if not uses_mobile_menu:
                event_link = page.get_by_role("navigation", name="Main navigation").get_by_role("link", name="Events", exact=True)
                toggle = page.get_by_label("More event pages")
                event_link.hover()
                submenu = page.get_by_role("navigation", name="Event pages")
                longest = submenu.get_by_role("link", name=re.compile("Community Asset Capability Test"))
                longest.hover()
                expect(longest).to_be_visible()
                assert longest.evaluate("""el => {
                    const text = document.createRange();
                    text.selectNodeContents(el);
                    const label = text.getBoundingClientRect();
                    const panel = el.closest('.event-menu-links').getBoundingClientRect();
                    return label.left >= panel.left && label.right <= panel.right && panel.right <= innerWidth;
                }""")
                page.keyboard.press("Escape")
                expect(submenu).to_be_hidden()
                toggle.focus()
                page.keyboard.press("Enter")
                page.keyboard.press("Tab")
                expect(submenu.get_by_role("link", name="Saturday Ruck")).to_be_focused()
                page.keyboard.press("Escape")
                expect(toggle).to_be_focused()
                expect(submenu).to_be_hidden()
            overview = page.locator(".event-overview")
            expect(overview.locator(".card")).to_have_count(3)
            for href, title in (("/saturday-ruck/", "The Saturday Ruck"), ("/cact/", "The Community Asset Capability Test (CACT)"),
                                ("/polaris-way/", "The Polaris Way")):
                card = overview.locator(".card").filter(has=page.locator(f'h3 a[href="{href}"]'))
                expect(card.locator("h3 a")).to_have_text(title)
                expect(card.locator("img")).to_be_visible()
                email = card.locator('p + a[href^="mailto:"]')
                expect(email).to_be_visible()
                assert title in unquote(email.get_attribute("href"))
                assert ("future edition" in unquote(email.get_attribute("href"))) == (href != "/saturday-ruck/")
            saturday = overview.locator(".card").filter(has=page.locator('h3 a[href="/saturday-ruck/"]'))
            cover = saturday.locator("img").get_attribute("src")
            assert "/media/saturday-ruck-pixel-forest-" in cover
            saturday.get_by_role("link", name="The Saturday Ruck", exact=True).click()
            expect(page.locator(".page-photo-hero img")).to_have_attribute("src", cover)
            page.go_back()
            expect(page.locator("#past h3 a")).to_have_count(2)
            expect(page.locator("#past h3 a").last).to_contain_text("2025")
            page.locator('#past h3 a[href="/event/the-polaris-way-earn-your-patch/"]').click()
            expect(page.get_by_text("Past event", exact=True)).to_be_visible()
            expect(page.get_by_role("heading", name="Packing list")).to_be_visible()

            main_menu().get_by_role("link", name="Blog", exact=True).click()
            expect(page.locator('.guest-author a')).to_have_attribute("href", "mailto:info@polarisruckingcrew.com")
            page.get_by_role("link", name="Browse topics").click()
            page.get_by_role("link", name="Rucking", exact=True).first.click()
            expect(page.get_by_role("heading", level=1)).to_have_text("Rucking")
            page.get_by_role("main").get_by_role("link", name=re.compile("How Much Weight")).click()
            expect(page.get_by_role("heading", level=1)).to_contain_text("How Much Weight")
            byline = page.locator(".article-heading .byline")
            expect(byline.locator(".byline-name")).to_have_text("Alexander")
            expect(byline.locator("img")).to_have_css("border-radius", "50%")
            expect(byline.locator(".byline-details")).to_contain_text(re.compile(r"\b[1-9]\d* min read\b"))
            expect(byline.locator("time")).to_have_attribute("datetime", "2026-03-19")
            expect(byline.locator("time")).to_have_text("Mar 19, 2026")
            expect(page.locator("table").first).to_be_visible()

            more = page.get_by_role("navigation", name="More from Polaris")
            more.get_by_role("link", name="Ruck Clubs").click()
            expect(page.get_by_role("link", name="O Load the interactive map from My Ruck Club")).to_have_attribute(
                "href", "https://www.myruck.club/#/")
            expect(page.get_by_role("img", name="Map of Europe with markers showing the locations of ruck clubs")).to_be_visible()
            more.get_by_role("link", name="Volunteering").click()
            expect(page.get_by_role("heading", level=1)).to_have_text("Volunteering")
            expect(page.locator(".page-photo-hero img")).to_have_attribute(
                "src", re.compile(r"^/media/volunteering-crew-group-"))

            page.goto(url, wait_until="networkidle")
            carousel = page.locator("[data-carousel]")
            expect(carousel.locator("[data-slide]:visible")).to_have_count(1)
            expect(carousel.locator("[data-slide]:visible .testimonial-author")).to_have_text("– Dag")
            next_button = carousel.get_by_role("button", name="Next testimonial")
            next_button.focus()
            page.keyboard.press("Enter")
            expect(next_button).to_be_focused()
            expect(carousel.locator("[data-slide]:visible .testimonial-author")).to_have_text("– Guðni")
            page.keyboard.press("ArrowLeft")
            expect(carousel.get_by_role("button", name="Testimonial by Dag")).to_have_attribute("aria-current", "true")
            carousel.get_by_role("button", name="Previous testimonial").click()
            expect(carousel.locator("[data-slide]:visible .testimonial-author")).to_have_text("– Ásta")
            carousel.get_by_role("button", name="Testimonial by Aina").click()
            carousel.get_by_role("link", name="Read the full testimonial").click()
            expect(page).to_have_url(re.compile(r"/testimonials/#testimonial-aina$"))
            expect(page.locator("#testimonial-aina")).to_be_visible()
            collection = page.locator(".testimonial-collection")
            expect(collection.locator(".quote-card")).to_have_count(4)
            assert collection.evaluate("el => getComputedStyle(el).gridTemplateColumns.split(' ').length") == (
                2 if width >= 768 else 1
            )
            disclosure = collection.get_by_text("Read Dag’s full testimonial", exact=True)
            disclosure.focus()
            page.keyboard.press("Enter")
            expect(page.locator("#testimonial-dag")).to_be_visible()
            page.keyboard.press("Enter")
            expect(page.locator("#testimonial-dag")).to_be_hidden()
            invitation_link = page.get_by_role("link", name="Join the Saturday Ruck")
            gallery = page.locator(".testimonial-videos")
            expect(gallery.get_by_role("link")).to_have_count(4)
            assert invitation_link.bounding_box()["y"] < gallery.bounding_box()["y"]
            invitation_link.click()
            expect(page).to_have_url(re.compile(r"/saturday-ruck/$"))

            page.goto(url.rstrip("/") + "/about/", wait_until="networkidle")
            expect(page.get_by_role("heading", level=1)).to_have_text("The Founder")
            expect(page.locator(".founder-media .founder-photos")).to_have_count(0)
            for selector, heading_name in ((".founder-columns > .founder-photos", "The Founder"),
                                           (".about-story > .founder-photos", "Building The Tribe")):
                gallery = page.locator(f"{selector} img")
                expect(gallery).to_have_count(2)
                first, second = [photo.bounding_box() for photo in gallery.all()]
                heading = page.get_by_role("heading", name=heading_name).bounding_box()
                assert first["y"] == second["y"] and first["x"] < second["x"]
                if heading_name == "The Founder":
                    nav = page.locator(".site-header").bounding_box()
                    assert first["y"] - nav["y"] - nav["height"] < 90
                    assert first["y"] + first["height"] < height
                    if width >= 768:
                        weight = page.locator(".founder-media > h2").bounding_box()
                        assert heading["x"] < first["x"] == weight["x"]
                        assert abs(heading["y"] - first["y"]) < 1
                        assert weight["y"] >= first["y"] + max(first["height"], second["height"])
                    else:
                        assert first["y"] + first["height"] <= heading["y"]
                else:
                    assert first["y"] + first["height"] <= heading["y"]
                for photo in gallery.all():
                    photo.scroll_into_view_if_needed()
                    assert photo.evaluate("image => image.decode().then(() => image.naturalWidth > 0)")

            story = page.locator(".founder-copy > .about-story").bounding_box()
            purpose = page.locator(".founder-copy > .about-purpose").bounding_box()
            assert story["x"] == purpose["x"] and purpose["y"] >= story["y"] + story["height"]
            year_one = page.locator(".founder-media > .about-year-one").bounding_box()
            gear = page.locator(".founder-media > .about-gear").bounding_box()
            assert gear["y"] >= year_one["y"] + year_one["height"]
            expect(page.locator(".about-body img[src*='polaris-aktivitet-2025']")).to_have_count(0)
            if width == 1440:
                page.goto(url, wait_until="networkidle")
                concept = page.get_by_role("heading", name="The Concept").bounding_box()
                mission = page.get_by_role("heading", name="The Polaris Mission").bounding_box()
                assert concept["y"] == mission["y"] and concept["x"] < mission["x"]

            shared_geometry = None
            for path in ("/", "/about/", "/saturday-ruck/", "/events/", "/blog/", "/testimonials/",
                         "/video-gallery/", "/contact/", "/cact/", "/polaris-way/", "/volunteering/",
                         "/funding-and-support/", "/ruck-clubs/", "/privacy-policy/", "/resources/",
                         "/topics/", "/category/rucking/", "/event/the-polaris-way-earn-your-patch/"):
                page.goto(url.rstrip("/") + path)
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, path)
                assert page.locator("img:not([alt])").count() == 0, path
                if path == "/cact/":
                    pair = page.locator(".programme-photos img")
                    expect(pair).to_have_count(2)
                    expect(page.locator(".programme-photos + ul")).to_contain_text("Starting Point")
                    left, right = [photo.bounding_box() for photo in pair.all()]
                    assert left["x"] < right["x"] and left["y"] == right["y"]
                    assert abs(left["width"] - right["width"]) < 1 and abs(left["height"] - right["height"]) < 1
                    assert pair.first.evaluate("el => getComputedStyle(el).objectFit") == "contain"
                    expect(page.locator("p:has-text('Earn your tag.') + figure img")).to_have_attribute("src", re.compile("flight-tag"))
                    team = page.locator("p:has-text('Individual adjustments applicable.') + figure")
                    expect(team.locator("img")).to_have_attribute("src", re.compile("poster-team"))
                    expect(page.locator(".programme-illustration + h2")).to_have_text("Questions & Answers")
                    expect(page.locator(".section-disclosure")).to_have_count(12)
                if path == "/polaris-way/":
                    followups = page.locator(".page-body .programme-illustration + p > strong")
                    expect(followups).to_have_text(["This is not a race", "Packing list", "Finish and afterparty"])
                if path == "/funding-and-support/":
                    paypal = page.get_by_role("link", name="Support Polaris Rucking Crew on PayPal")
                    liberapay = page.get_by_role("link", name="Donate to Polaris Rucking Crew on Liberapay")
                    expect(paypal).to_have_attribute("href", "https://www.paypal.me/polarisruckingcrew")
                    expect(liberapay).to_have_attribute("href", "https://liberapay.com/PolarisRuckingCrew/donate")
                    assert paypal.bounding_box()["y"] == liberapay.bounding_box()["y"]
                if path not in ("/", "/about/"):
                    page.evaluate("document.fonts.ready")
                    geometry = page.locator(".standard-page").evaluate("""frame => {
                        const nav = document.querySelector('.site-header').getBoundingClientRect();
                        const hero = frame.querySelector('.page-hero').getBoundingClientRect();
                        const title = frame.querySelector('h1').getBoundingClientRect();
                        const body = frame.querySelector('.page-body').getBoundingClientRect();
                        const footer = document.querySelector('.site-footer').getBoundingClientRect();
                        const card = frame.getBoundingClientRect();
                        return [card.top - nav.bottom, hero.top - card.top,
                            hero.left, hero.width, title.left,
                            body.left, body.width, body.top - hero.bottom, footer.top - card.bottom];
                    }""")
                    if shared_geometry is None:
                        shared_geometry = geometry
                    assert all(abs(position - expected) < 1 for position, expected in zip(geometry, shared_geometry)), (
                        width, path, geometry, shared_geometry
                    )
                    if width <= 900:
                        photo = page.locator(".page-photo-hero > img")
                        if photo.count():
                            title = page.get_by_role("heading", level=1).bounding_box()
                            crop = photo.bounding_box()
                            assert crop["y"] + crop["height"] < title["y"], (width, path)
                        if path == "/events/":
                            assert page.locator(".page-hero").bounding_box()["height"] < 170, width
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
            assert all(urlparse(request).path.startswith(("/media/", "/assets/")) for request in failures), failures
            print(f"Chromium {width}×{height}: newcomer, events, articles, directory, volunteering and 404 and carousel passed")
            context.close()
        fallback = browser.new_page(java_script_enabled=False)
        fallback.goto(url)
        expect(fallback.locator("[data-slide]:visible")).to_have_count(4)
        expect(fallback.get_by_role("button", name="Next testimonial")).to_be_hidden()
        fallback.goto(url.rstrip("/") + "/testimonials/#testimonial-dag")
        expect(fallback.locator("#testimonial-dag")).to_be_visible()
        for path in ("/polaris-way/", "/cact/", "/privacy-policy/"):
            fallback.goto(url.rstrip("/") + path)
            questions = fallback.locator(".section-disclosure")
            expect(fallback.locator(".section-disclosure[open]")).to_have_count(0)
            for index in (0, 1):
                question = questions.nth(index)
                expect(question.locator(".disclosure-body")).to_be_hidden()
                question.locator("summary").press("Enter")
                expect(question.locator(".disclosure-body")).to_be_visible()
            expect(fallback.locator(".section-disclosure[open]")).to_have_count(2)
            questions.first.locator("summary").press("Space")
            expect(questions.first.locator(".disclosure-body")).to_be_hidden()
            expect(questions.nth(1).locator(".disclosure-body")).to_be_visible()
        fallback.goto(url.rstrip("/") + "/ruck-clubs/")
        expect(fallback.get_by_role("heading", name="Ruck Clubs", exact=True)).to_be_visible()
        expect(fallback.get_by_text("Preview only", exact=True)).to_be_visible()
        expect(fallback.get_by_role("link", name="O Load the interactive map from My Ruck Club")).to_be_visible()
        expect(fallback.get_by_role("button", name="Load the map")).to_be_hidden()

        directory = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True)
        map_requests = []

        def serve_map(route):
            map_requests.append(route.request.url)
            route.fulfill(status=200, content_type="text/html", body="<p>Map test response</p>")

        directory.route("https://www.myruck.club/**", serve_map)
        directory.goto(url.rstrip("/") + "/ruck-clubs/", wait_until="networkidle")
        expect(directory.locator("iframe")).to_have_count(0)
        assert map_requests == []
        map_button = directory.get_by_role("button", name="Load the map")
        expect(directory.locator(".club-map-preview + button")).to_be_visible()
        map_button.click()
        frame = directory.get_by_title("My Ruck Club interactive map")
        expect(frame).to_have_attribute("sandbox", "allow-scripts allow-same-origin")
        expect(frame.content_frame.get_by_text("Map test response")).to_be_visible()
        assert map_requests == ["https://www.myruck.club/"]
        directory.get_by_role("button", name="Hide the map").click()
        expect(frame).to_have_count(0)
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
