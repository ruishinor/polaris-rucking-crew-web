#!/usr/bin/env python3
"""Rebuild reviewed public content from a WXR export and checksummed public capture."""
import argparse
import concurrent.futures
import hashlib
import io
import json
import re
import stat
import warnings
from pathlib import Path, PurePosixPath
from urllib.parse import parse_qs, unquote, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener
from zipfile import ZipFile

from lxml import etree, html
from PIL import Image, ImageOps

HOSTS = {"polarisruckingcrew.com", "www.polarisruckingcrew.com",
         "polarisruckingcrew.no", "www.polarisruckingcrew.no"}
BASE = "https://polarisruckingcrew.com"
LIMIT = 24 * 1024 * 1024
ROUTE = re.compile(r"/(?:[a-z0-9]+(?:-[a-z0-9]+)*/)*\Z")
UPLOAD = re.compile(r"/wp-content/uploads/20[0-9]{2}/[0-9]{2}/[a-zA-Z0-9_.-]+\.(?:png|jpe?g|webp)\Z", re.I)
CONTENT = "{http://purl.org/rss/1.0/modules/content/}encoded"
PUBLIC_TYPES = {"page": "page", "post": "article", "tribe_events": "event"}
CAPTURE_PAGES = ("/", "/about/", "/testimonials/", "/funding-and-support/",
                 "/ruck-clubs/", "/video-gallery/", "/volunteering/", "/polaris-way/", "/cact/")
DROP = {"script", "style", "iframe", "form", "input", "button", "svg", "object", "embed", "noscript"}
TAGS = set("p h2 h3 h4 ul ol li blockquote cite strong em br hr a figure figcaption table thead tbody tr th td".split())
ANCHORS = {"about-founder", "mission", "sponsorship", "specialevents", "newsletter"}
ROW_LAYOUTS = {
    ("/", "mission"): "concept-mission",
    ("/", "specialevents"): "community-events",
    ("/", "about-founder"): "home-founder",
    ("/about/", "about-founder"): "founder-columns",
}
SOURCE_LAYOUTS = {
    "/": {
        "kadence-column8_068934-fe": "column",
        "kadence-column8_2874b5-1a": "column",
        "kadence-column8_98b909-3f": "column",
        "kadence-column8_790ee2-db": "column",
        "wp-block-media-text": "founder-quote",
    },
    "/about/": {
        "kadence-column605_c9c875-05": "founder-copy",
        "kadence-column605_268d15-47": "founder-media",
        "kb-gallery-ul": "founder-photos",
    },
    "/testimonials/": {
        "kadence-column1732_5e114a-63": "testimonial-intro",
        "kadence-column1732_6e7917-00": "testimonial-invitation",
        "kt-testimonial-grid-wrap": "testimonial-collection",
    },
    "/cact/": {"kb-gallery-ul": "programme-photos"},
    "/polaris-way/": {"kb-gallery-ul": "programme-photos"},
}
TESTIMONIAL_ANCHORS = {
    "Dag": "testimonial-dag",
    "Guðni": "testimonial-gudni",
    "Aina": "testimonial-aina",
    "Ásta": "testimonial-asta",
}
PHOTO_ALTS = {
    "Team-Dice-Move-6-kavesk-JPG.jpg": "Polaris crew members working together outdoors",
    "Collage-Year-One-Digital-Post-Ready-681x1024.png": "Polaris in 2025: 50 Saturdays rucked, 152 hours on the move and 444 km tracked, equivalent to 96% of the way from Oslo to Bergen.",
    "Screenshot_20250826_201526_Gallery2-300x247.png": "Polaris participants carrying a shared load together",
    "Screenshot_20250826_201526_Gallery2.png": "Polaris participants carrying a shared load together",
    "Portrett-Holf2.png": "Portrait of Alexander Holf",
    "Polaris-Aktivitet-2025-682x1024.png": "Photo collage of Polaris Rucking Crew activities in 2025",
    "Crew4-1024x749.png": "Three backpacks bearing the Polaris crew patch",
    "Crew1-1009x1024.png": "Polaris crew patch design",
    "Crew2-1.png": "Stacks of Polaris crew patches",
    "Polaris-Promo-01-Weekly.jpg": "The weekly Saturday Ruck",
    "Polaris-Promo-02-Adversity.jpg": "Adversity builds capacity",
    "Polaris-Promo-03-Embrace-Discomfort.jpg": "Embrace discomfort",
    "Polaris-Promo-04-Adventure-577x1024.jpg": "Adventure with Polaris",
    "Flight-Tag-Two-Sides-Clean-1024x437.png": "Both sides of the Community Asset flight tag",
    "polaris-way-lineup-2-1024x1024.png": "A line of Polaris Way participants carrying backpacks",
}
VIDEO_LABELS = {
    "Z8Fmizib3n8": "The weekly Saturday Ruck (YouTube)",
    "5Sd6XL478Xk": "Adversity Builds Capacity (YouTube)",
    "tHQqF2cr2iE": "Embrace Discomfort (YouTube)",
    "Ihx0PRqhekc": "Adventure with Polaris (YouTube)",
}

ENTRY_OVERRIDES = {
    "/": {"title": "Adversity Builds Capacity",
           "description": "Weekly rucking sessions open to everyone, regardless of experience or gear. All levels and ages welcome.",
           "heroSubtitle": "Social Fitness To Counteract Isolation.",
           "heroClosing": "Gear lending available. No cost.",
           "image": "/wp-content/uploads/2026/01/Team-Dice-Move-6-kavesk-JPG.jpg",
           "imageAlt": "Polaris crew members working together outdoors"},
    "/about/": {"title": "The Founder",
                "description": "Our founder Alexander Holf on the crew, sharing effort and making rucking accessible."},
    "/testimonials/": {"description": "Polaris participants share how the Saturday Ruck helps them find connection and community in Oslo."},
    "/video-gallery/": {"description": "Watch four original clips from the crew about Saturday rucks, adversity and adventure."},
    "/funding-and-support/": {"description": "Help keep Polaris rucks free by contributing equipment, storage space or financial support."},
    "/event/the-polaris-way-earn-your-patch/": {"description": "The 28 June 2026 team ruck in Oslo, with the original event details, route distance and packing list."},
    "/polaris-way/": {"description": "The crew’s annual team ruck in Oslo. Explore the 2026 programme and how participants earned their patch."},
    "/cact/": {"description": "The published May 2026 programme for the Community Asset Capability Test in Oslo."},
}

IMAGE_ALTS = {
    "Flight-Tag-Two-Sides-Clean-1024x437.png": "Both sides of the flight tag, reading Community Asset and Polaris Rucking Crew",
    "Polaris-Aktivitet-2025-682x1024.png": "Photo collage of Polaris Rucking Crew activities in 2025",
    "Skjermbilde-2026-01-06-032329.png": "Alexander Holf lifting a training weight overhead",
    "image-300x227.png": "A loaded backpack overlooking a valley in the Alps",
    "20250712_122917-1152x1536.jpg": "Crew members with their gear on the bank of a stream",
    "20250712_124505-1152x1536.jpg": "A participant with a backpack in a green wooded area",
    "5.png": "The Polaris Rucking Crew patch over an out-of-focus crew photograph",
}


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def plain(value):
    return " ".join(value.split())


def load_xml(raw):
    if len(raw) > LIMIT:
        raise ValueError("XML exceeds the input limit")
    doc = etree.fromstring(raw, etree.XMLParser(resolve_entities=False, no_network=True, recover=False))
    if doc.getroottree().docinfo.doctype:
        raise ValueError("DTD declarations are forbidden")
    return doc


def parse_html(raw):
    return html.fragment_fromstring(raw, create_parent=True, parser=html.HTMLParser(no_network=True))


def capture(path):
    pages, routes, sitemap_files, observed_media, article_summaries = {}, {}, {}, set(), {}
    with ZipFile(path) as archive:
        entries = archive.infolist()
        if len(entries) > 500 or sum(info.file_size for info in entries) > 40 * 1024 * 1024:
            raise ValueError("Capture exceeds the archive limit")
        names = set()
        for info in entries:
            member = PurePosixPath(info.filename)
            mode = stat.S_IFMT(info.external_attr >> 16)
            if (member.is_absolute() or ".." in member.parts or "\\" in info.filename
                    or info.filename in names or mode not in {0, stat.S_IFREG}
                    or info.flag_bits & 1 or info.file_size > LIMIT
                    or not re.fullmatch(r"(?:README\.txt|checksums\.json|pages/[a-z0-9-]+\.html|sitemaps/[a-z0-9_-]+\.xml)", info.filename)):
                raise ValueError("Unexpected archive member")
            names.add(info.filename)
        checksums = json.loads(archive.read("checksums.json"))
        if set(checksums) != names - {"checksums.json"}:
            raise ValueError("Capture checksum manifest is incomplete")
        for name, expected in checksums.items():
            raw = archive.read(name)
            if hashlib.sha256(raw).hexdigest() != expected:
                raise ValueError(f"Capture checksum mismatch for {name}")
            if name.startswith("pages/"):
                doc = html.document_fromstring(raw, parser=html.HTMLParser(no_network=True))
                for value in doc.xpath("//img/@src | //img/@srcset | //a/@href | //link[contains(@rel,'icon')]/@href"):
                    for url in re.findall(r"https://[^,\s]+", value):
                        source = asset_path(url)
                        if source:
                            observed_media.add(source)
                canonical = doc.xpath("string(//link[@rel='canonical']/@href)")
                target = urlsplit(canonical)
                if target.hostname in HOSTS and target.path in CAPTURE_PAGES:
                    if target.path in pages:
                        raise ValueError(f"Duplicate capture for {target.path}")
                    content = doc.xpath("//*[contains(concat(' ',normalize-space(@class),' '),' entry-content ')]")
                    if content:
                        pages[target.path] = content[0]
                if "blog" in doc.xpath("string(//body/@class)").split():
                    for card in doc.xpath("//main//article"):
                        url = urlsplit(card.xpath('string(.//h2[contains(@class,"entry-title")]/a/@href)'))
                        paragraphs = card.xpath('.//*[contains(@class,"entry-summary")]/p')
                        if url.hostname in HOSTS and ROUTE.fullmatch(url.path) and paragraphs:
                            article_summaries[url.path] = " ".join(plain(p.text_content()) for p in paragraphs)
            if name.startswith("sitemaps/"):
                locs = [urlsplit(n.text) for n in load_xml(raw).findall(".//{*}loc")]
                sitemap_files[PurePosixPath(name).name] = [loc.path for loc in locs if loc.hostname in HOSTS]
                for loc in locs:
                    if loc.hostname in HOSTS and ROUTE.fullmatch(loc.path):
                        routes[loc.path] = name
    return pages, routes, sitemap_files, observed_media, article_summaries


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def media_input(source, args):
    # Recovery never follows redirects or fetches destinations supplied by page links.
    local = args.originals / source.removeprefix("/wp-content/uploads/")
    if local.is_file():
        if local.stat().st_size > LIMIT:
            raise ValueError("Image exceeds input limit")
        return local.read_bytes()
    if not args.fetch_public:
        raise ValueError(f"Missing approved media input: {source}")
    request = Request(BASE + source, headers={"User-Agent": "PolarisMigration/1.0"})
    with build_opener(NoRedirect).open(request, timeout=20) as response:
        if response.headers.get_content_type() not in {"image/jpeg", "image/png", "image/webp"}:
            raise ValueError(f"Unexpected image content type for {source}")
        data = response.read(LIMIT + 1)
    if len(data) > LIMIT:
        raise ValueError("Image exceeds input limit")
    local.parent.mkdir(parents=True, exist_ok=True)
    local.write_bytes(data)
    return data


def image_entry(source, args):
    data = media_input(source, args)
    key = re.sub(r"[^a-z0-9]+", "-", Path(source).stem.lower()).strip("-")[:64]
    key += "-" + hashlib.sha256(source.encode()).hexdigest()[:8]
    with warnings.catch_warnings():
        warnings.simplefilter("error", Image.DecompressionBombWarning)
        with Image.open(io.BytesIO(data), formats=["JPEG", "PNG", "WEBP"]) as original:
            if getattr(original, "n_frames", 1) != 1 or original.width * original.height > 32_000_000:
                raise ValueError("Unsupported image dimensions or animation")
            image = ImageOps.exif_transpose(original)
            image = image.convert("RGBA" if "A" in image.getbands() or "transparency" in image.info else "RGB")
    widths = sorted({min(image.width, w) for w in (480, 900, 1600)})
    variants = []
    for width in widths:
        height = max(1, round(image.height * width / image.width))
        derivative = image.resize((width, height), Image.Resampling.LANCZOS)
        name = f"{key}-{width}.webp"
        derivative.save(args.output / "media" / name, "WEBP", quality=83, method=5)
        variants.append({"file": name, "width": width, "height": height})
    return {"source": BASE + source, "sha256": hashlib.sha256(data).hexdigest(), "variants": variants}


def wp_path(raw):
    url = urlsplit(raw)
    if url.hostname not in HOSTS or not ROUTE.fullmatch(url.path):
        raise ValueError("Invalid public WordPress URL")
    return url.path


def asset_path(raw):
    url = urlsplit(raw)
    path = unquote(url.path)
    if url.hostname in HOSTS and UPLOAD.fullmatch(path):
        if re.search(r"grasqr|checkin|poster-trail-6-qr|paypal-logo|liberapay|2026-01-16-185106", path, re.I):
            return None
        return path
    return None


def media_family(source):
    return re.sub(r"-[0-9]+x[0-9]+(?=\.[a-z]+$)", "", source, flags=re.I)


def public_href(raw, id_paths, path):
    if not raw or re.search(r"[\x00-\x20\x7f\\]", raw):
        return None
    parsed = urlsplit(raw)
    if parsed.scheme == "mailto":
        if parsed.path.lower() in {"info@polarisruckingcrew.com", "polarisruckingcrew@gmail.com"} and not parsed.query:
            return "/contact/"
        return None
    if parsed.scheme not in {"", "http", "https"} or parsed.username or parsed.password:
        return None
    if parsed.hostname in HOSTS or raw.startswith("/") and not raw.startswith("//"):
        params = parse_qs(parsed.query)
        if set(params) in ({"page_id"}, {"p"}):
            return id_paths.get(next(iter(params.values()))[0])
        target = parsed.path or "/"
        if target in {"/about/testimonials/", "/testimonials/"} and path == "/testimonials/":
            return None
        if re.match(r"^/wp-content/uploads/", target):
            return None  # Galleries and large images are rendered from the reviewed local derivatives.
        if ROUTE.fullmatch(target) and not parsed.query:
            return target + ("#" + parsed.fragment if parsed.fragment else "")
        return None
    if raw.startswith("#") and raw[1:] in ANCHORS:
        return raw
    if parsed.scheme in {"http", "https"} and parsed.hostname:
        if re.search(r"paypal\.me|spleis\.no|liberapay\.com/.+/donate|finn\.no/recommerce|norsk-tipping\.no/grasrotandelen/din-mottaker|event\.checkin\.no|calendar\.google\.com|outlook\.office\.com|add-to-calendar-button\.com", raw, re.I):
            return None
        return "https://" + raw.split("://", 1)[1]
    return None


def convert_body(root, path, id_paths, media):
    seen_anchors = set()
    previous_heading = 2
    has_h2 = bool(root.xpath(".//h2"))
    source_layouts = SOURCE_LAYOUTS.get(path, {})

    def text_chunks(text):
        return [re.sub(r"\s+", " ", text)] if text and text.strip() else ([" "] if text else [])

    def walk(node):
        nonlocal previous_heading
        if not isinstance(node.tag, str) or node.tag in DROP:
            return []
        cls = node.get("class", "")
        anchor = node.get("id")
        copy = plain(node.text_content())
        if (anchor == "newsletter" or node.get("aria-hidden") == "true"
                or "polaris-way-container" in cls or "cact-button-block-container" in cls
                or "kb-splide-clone" in cls or "splide__slide--clone" in cls
                or "gear-icon-representation" in cls or "screen-reader-text" in cls
                or "kb-gallery-ul" in cls and not node.xpath(".//img")):
            return []
        if path == "/" and ("8_eedc1f-49" in cls or "8_d0b0f5-94" in cls
                            or ("Step 1: Bring the Basics" in copy and "The Concept" not in copy)
                            or copy == "Testimonials"):
            return []
        if path == "/testimonials/" and ("single mom" in copy.lower() and len(copy) < 900):
            return []
        if path == "/funding-and-support/" and re.search(r"Bank Account:|IBAN NO|9486\.07\.44400", copy, re.I) and node.tag in {"p", "li"}:
            return []
        if path in {"/polaris-way/", "/cact/"} and node.tag == "p" and copy.startswith("Direct sign-up link:"):
            return []
        if node.tag == "img":
            source = asset_path(node.get("src", ""))
            if not source:
                return []
            media.add(source)
            alt = node.get("alt", "").strip() or IMAGE_ALTS.get(Path(source).name, PHOTO_ALTS.get(Path(source).name, ""))
            if path == "/video-gallery/":
                alt = ""  # The link label names the video.
            if path == "/ruck-clubs/" and Path(source).name == "image-1.png":
                alt = "Mountain hut in the Alps"
            return [["img", {"src": source, "alt": alt}]]
        kids = text_chunks(node.text)
        for child in node:
            kids.extend(walk(child))
            kids.extend(text_chunks(child.tail))
        if node.tag in {"b", "i"}:
            return [[{"b": "strong", "i": "em"}[node.tag], *kids]] if kids else []
        if node.tag == "a":
            href = public_href(node.get("href"), id_paths, path)
            if href and path == "/video-gallery/":
                label = VIDEO_LABELS.get(urlsplit(href).path.rsplit("/", 1)[-1])
                if label:
                    return [["a", {"href": href.split("?")[0].replace("https://youtube.com/", "https://www.youtube.com/")}, *kids, label]]
            if href and copy:
                if href == "/contact/" and "@" in copy:
                    kids = ["Contact Polaris"]
                if path in {"/", "/testimonials/"} and "sk=events" in href:
                    href, kids = "/saturday-ruck/", ["Plan your Saturday ruck"]
                return [["a", {"href": href}, *kids]]
            return kids
        if node.tag in {"br", "hr"}:
            return [[node.tag]]
        if not kids or not any(isinstance(k, list) or k.strip() for k in kids):
            return []
        if node.tag in {"h1", "h2", "h3", "h4", "h5", "h6"}:
            if (path, copy) in {("/polaris-way/", "The Polaris Way"), ("/about/", "The Founder")}:
                return []
            if copy.casefold() == "special events" and path == "/":
                return [["h2", *kids]]
            if node.tag in {"h1", "h2"} or previous_heading == 2 and node.tag == "h3" and not has_h2:
                previous_heading = 2
            else:
                previous_heading = 3
            if path == "/testimonials/" and "kt-testimonial-title" in cls:
                return [["h2", {"lang": "nb"}, *kids]]
            heading_layout = None
            if path in {"/cact/", "/polaris-way/"} and "has-background" in cls:
                heading_layout = "programme-question"
            elif path in {"/funding-and-support/", "/cact/", "/polaris-way/"} and "has-text-align-center" in cls:
                heading_layout = "centered-heading"
            tag = f"h{previous_heading}"
            if path == "/volunteering/":
                tag = "h2"
            return [[tag, *([{"layout": heading_layout}] if heading_layout else []), *kids]]
        attrs = {}
        if anchor in ANCHORS and anchor not in seen_anchors:
            seen_anchors.add(anchor)
            attrs["id"] = anchor
        layout = ROW_LAYOUTS.get((path, anchor))
        if layout is None and node.tag in {"div", "ul"}:
            layout = next((source_layouts[token] for token in cls.split() if token in source_layouts), None)
        if path == "/funding-and-support/":
            if node.tag == "figure" and "wp-block-gallery" in cls:
                layout = "support-photos"
            if node.tag == "ul" and "kt-svg-icon-list" in cls:
                layout = "support-checklist"
        if layout:
            attrs["layout"] = layout
        if path == "/testimonials/" and node.tag == "li":
            author = next((plain(block_text(child)) for child in kids
                           if isinstance(child, list) and child[0] == "strong"), "")
            if author in TESTIMONIAL_ANCHORS:
                attrs["id"] = TESTIMONIAL_ANCHORS[author]
        if path == "/testimonials/" and node.tag == "blockquote" and any(c in copy.lower() for c in ("å", "ø", "æ", "flott tilbud", "anbefales")):
            attrs["lang"] = "nb"
        if node.tag in {"th", "td"} and node.get("colspan", "").isdigit() and 1 < int(node.get("colspan")) <= 12:
            attrs["colspan"] = int(node.get("colspan"))
        if node.tag in TAGS:
            return [[node.tag, *([attrs] if attrs else []), *kids]]
        if attrs:
            return [["div", attrs, *kids]]
        return kids

    def grouped(items):
        """Flatten layout whitespace and group inline fragments into semantic paragraphs."""
        block_tags = {"p", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "hr", "div", "figure", "table", "img"}
        blocks, pending = [], []
        for item in items:
            if isinstance(item, list) and item[0] in block_tags:
                if any(isinstance(k, list) and k[0] != "br" or isinstance(k, str) and k.strip() for k in pending):
                    blocks.append(["p", *pending])
                pending = []
                if item[0] == "div":
                    item = [*item[:2], *grouped(item[2:])]
                blocks.append(item)
            elif pending or isinstance(item, list) or item.strip():
                pending.append(item)
        if any(isinstance(k, list) and k[0] != "br" or isinstance(k, str) and k.strip() for k in pending):
            blocks.append(["p", *pending])
        return blocks

    return grouped(walk(root))


def meta(item):
    return {m.findtext("{*}meta_key"): m.findtext("{*}meta_value") for m in item.findall("{*}postmeta")}


def block_text(node):
    if isinstance(node, str):
        return node
    if isinstance(node, list):
        return "".join(block_text(child) for child in node[1:])
    return ""


def group_concept(row):
    column = row[2]
    concept = next(block for block in column[2:] if block[0] == "ul")
    groups = []
    for item in (child for child in concept[1:] if isinstance(child, list)):
        parts = [part for part in item[1:] if not isinstance(part, str) or part.strip()]
        if len(parts) == 1 and isinstance(parts[0], list) and parts[0][0] == "strong":
            groups.append(["li", ["p", parts[0]]])
        elif groups:
            groups[-1].append(["p", *item[1:]])
    if groups:
        concept[1:] = [{"layout": "concept-list"}, *groups]


def reconcile_copy(blocks, path):
    """Adjust copy that depended on removed integrations or obsolete calls to action."""
    revised = []
    skip = False
    for block in blocks:
        line = plain(block_text(block))
        attrs = block[1] if len(block) > 1 and isinstance(block[1], dict) else {}
        if path == "/" and attrs.get("layout") == "concept-mission":
            group_concept(block)
        if path == "/" and attrs.get("id") == "sponsorship":
            block[2][0] = "h2"
        if path == "/" and block[0] == "figure":
            block = ["figure", {"layout": "home-poster"}, *block[1:]]
        if path == "/cact/" and line == "The Community Asset Capability Test (CACT)":
            block = ["p", {"layout": "programme-title"}, line]
        if path == "/ruck-clubs/":
            if line.startswith("Below, we have embedded"):
                continue
            if line.startswith("You can view the map"):
                block = ["p", ["a", {"href": "https://www.myruck.club/#/"}, "Open the community ruck club map"]]
            if line in {"Why This Network of Ruck Clubs Matter", "Finding Ruck Clubs Near You"}:
                block = ["h2", line]
        if path == "/funding-and-support/":
            if line.startswith("Want to avoid transaction fees") or line.startswith("Through the crowdfunding-platform"):
                skip = True
            if line in {"Grasrotandelen", "Storage Space for Equipment in Central Oslo"}:
                skip = False
            if skip or line.startswith("You can send any amount using the details below"):
                continue
            if line.startswith("Crew Patch"):
                block = ["h3", "Crew patch"]
            if line.startswith("The full amount goes"):
                block = ["p", "Patches are usually handed out in person during sessions or events. ",
                         ["a", {"href": "https://www.finn.no/recommerce/forsale/item/407088244"}, "View the Polaris crew patch on FINN"],
                         " or ", ["a", {"href": "/contact/"}, "ask the crew"], " about current availability."]
            if line.startswith("There are also other opportunities"):
                block = ["p", "As of December 2025, Polaris was registered as a grassroots recipient. ",
                         ["a", {"href": "https://www.norsk-tipping.no/grasrotandelen"}, "Read about Grasrotandelen"],
                         " or ", ["a", {"href": "https://www.norsk-tipping.no/grasrotandelen/mottaker/935841445"},
                                  "find Polaris by organization number at Norsk Tipping"], "."]
            if line.startswith("If you have any questions, please reach out"):
                block = ["p", ["a", {"href": "/contact/"}, "Contact Polaris"], " if you can help with storage."]
            if line == "Support methods" or line == "Become a monthly supporter":
                block = ["h2", {"layout": "centered-heading"}, line]
            if isinstance(block[1] if len(block) > 1 else None, dict) and block[1].get("id") == "sponsorship":
                if len(block) > 2 and block[2][0] == "h3":
                    block[2][0] = "h2"
        revised.append(block)
        if path == "/funding-and-support/" and line.startswith("Monthly supporters make"):
            revised.append(["ul",
                            ["li", ["a", {"href": "https://www.spleis.no/org/26332"}, "Polaris on Spleis"]],
                            ["li", ["a", {"href": "https://liberapay.com/PolarisRuckingCrew/donate"}, "Polaris on Liberapay"]]])
    if path == "/ruck-clubs/":
        first = next(i for i, block in enumerate(revised) if block[0] == "figure")
        revised[first:first + 2] = [["div", {"layout": "club-photos"}, *revised[first:first + 2]]]
    return revised


def first_prose(blocks):
    def words(node):
        if isinstance(node, str):
            return node
        if isinstance(node, dict):
            return ""
        return "".join(words(child) for child in node[1:])
    for block in blocks:
        if block[0] == "p":
            line = plain(words(block))
            if len(line) > 40:
                return line if len(line) <= 160 else line[:157].rsplit(" ", 1)[0] + "…"
    return ""


def main(args):
    if args.output.exists():
        raise ValueError("Use a fresh output directory and review the result before copying it into Git")
    args.output.mkdir(parents=True)
    (args.output / "entries").mkdir()
    (args.output / "media").mkdir()
    args.originals.mkdir(parents=True, exist_ok=True, mode=0o700)
    wxr = load_xml(args.wxr.read_bytes()).find("channel")
    captured, routes, sitemap_files, observed_media, article_summaries = capture(args.capture)
    published = [i for i in wxr.findall("item") if i.findtext("{*}status") == "publish"
                 and i.findtext("{*}post_type") in PUBLIC_TYPES]
    ids = {i.findtext("{*}post_id"): wp_path(i.findtext("link")) for i in published}
    attachments = {i.findtext("{*}post_id"): i
                   for i in wxr.findall("item") if i.findtext("{*}post_type") == "attachment"}
    media, replaced = set(), {"/events/", "/blog/", "/resources/", "/privacy-policy/"}
    entries, index = set(), {}
    for item in published:
        source_id = item.findtext("{*}post_id")
        path = ids[source_id]
        if path in entries:
            raise ValueError(f"Duplicate published path: {path}")
        entries.add(path)
        kind = PUBLIC_TYPES[item.findtext("{*}post_type")]
        date = item.findtext("{*}post_date").split(" ")[0]
        index[path] = {"id": source_id, "kind": kind, "date": date,
                       "content": "replacement" if path in replaced else "capture" if path in captured else "wxr"}
        if path in replaced:
            continue
        source = captured.get(path)
        if source is None:
            source = parse_html(item.findtext(CONTENT, ""))
        blocks = reconcile_copy(convert_body(source, path, ids, media), path)
        title = plain(item.findtext("title"))
        entry = {"path": path, "kind": kind, "title": title, "published": date,
                 "description": first_prose(blocks) or f"{title} from Polaris Rucking Crew."}
        if kind == "article":
            entry["author"] = item.findtext("{*}creator")
            if article_summaries.get(path):
                entry["summary"] = article_summaries[path]
            for taxonomy in ("category", "post_tag"):
                entry["categories" if taxonomy == "category" else "tags"] = list(dict.fromkeys(
                    a.get("nicename") for a in item.findall("category") if a.get("domain") == taxonomy))
        if kind == "event":
            entry["startDate"] = meta(item)["_EventStartDate"].split(" ")[0]
            entry["endDate"] = meta(item)["_EventEndDate"].split(" ")[0]
            entry["venue"] = "Oda Kroghs Bro, Oslo"
        attachment = attachments.get(meta(item).get("_thumbnail_id"))
        if attachment is not None:
            feature = asset_path(attachment.findtext("{*}attachment_url", ""))
            if feature:
                entry["image"] = feature
                alt = plain(meta(attachment).get("_wp_attachment_image_alt", ""))
                if alt:
                    entry["imageAlt"] = alt
        entry.update(ENTRY_OVERRIDES.get(path, {}))
        if image := entry.get("image"):
            media.add(image)
        entry["blocks"] = blocks
        name = path.strip("/").replace("/", "--") or "home"
        output = args.output / "entries" / (name + ".json")
        # Put each paragraph or structural block on its own line for Git-based editing.
        header = json.dumps({k: v for k, v in entry.items() if k != "blocks"}, ensure_ascii=False, indent=2)
        block_lines = ",\n".join("    " + json.dumps(b, ensure_ascii=False) for b in blocks)
        output.write_text(header[:-2] + ',\n  "blocks": [\n' + block_lines + "\n  ]\n}\n", encoding="utf-8")
    logo = "/wp-content/uploads/2026/01/cropped-Logo-with-borders-COMPLETE-2025-12-04-StarLinearLight-192x192.png"
    media.add(logo)
    media.add("/wp-content/uploads/2026/01/Team-Dice-Move-6-kavesk-JPG.jpg")
    families = {media_family(source) for source in media}
    observed_media.update(source for item in attachments.values()
                          if (source := asset_path(item.findtext("{*}attachment_url", ""))) and media_family(source) in families)
    aliases = {}
    by_family = {}
    for source in sorted(media):
        family = media_family(source)
        if family not in by_family or source == family:
            by_family[family] = source
    for source in sorted(observed_media - media):
        selected = by_family.get(media_family(source))
        if selected:
            aliases[source] = selected
    write_json(args.output / "legacy.json", {
        "sources": {"wxr": hashlib.sha256(args.wxr.read_bytes()).hexdigest(),
                    "capture": hashlib.sha256(args.capture.read_bytes()).hexdigest()},
        "published": index, "sitemaps": sitemap_files, "mediaAliases": aliases,
        "listed": sorted(routes),
    })
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool:
        result = dict(zip(sorted(media), pool.map(lambda source: image_entry(source, args), sorted(media))))
    write_json(args.output / "media.json", result)
    print(f"Recovered {len(entries)} published entries and {len(result)} public images.")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("wxr", type=Path)
    cli.add_argument("capture", type=Path)
    cli.add_argument("output", type=Path)
    cli.add_argument("--originals", type=Path, required=True, help="Private directory containing public image originals by year/month")
    cli.add_argument("--fetch-public", action="store_true", help="Allow HTTPS GETs to the public Polaris uploads directory")
    main(cli.parse_args())
