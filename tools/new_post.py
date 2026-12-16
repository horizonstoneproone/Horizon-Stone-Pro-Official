#!/usr/bin/env python3
"""
Horizon Stone Pro - news publisher.

Turns a post folder (post.md + images) into a finished article page, a card on
the News index, and a sitemap entry.  Vanilla Python 3 + Pillow, no other deps.

  python3 tools/new_post.py /workspace/horizon-news/inbox/<slug>/     publish / update a post
  python3 tools/new_post.py --rebuild                                  regenerate every page from tools/posts/
  python3 tools/new_post.py --remove <slug>                            unpublish a post
  python3 tools/new_post.py <folder> --root /some/copy/of/the/site     work on another copy of the site

Format of post.md: see /workspace/horizon-news/README.md
"""
import argparse, datetime, html, json, math, re, shutil, sys, urllib.parse
from pathlib import Path

try:
    from PIL import Image, ImageOps
except ImportError:
    sys.exit("Pillow is required:  pip install pillow")

SITE = "https://www.horizonstonepro.com"
CATS = {"Press Release": "press-release", "Team": "team", "Article": "article", "Project": "project"}
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August",
          "September", "October", "November", "December"]
CONTACT = {"name": "Laura Rogers", "role": "Public Relations", "email": "Laura.rogers@horizonstonepro.com"}
ARROW = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" stroke="currentColor" stroke-width="1.6"/></svg>'
def logo_svg(n):
    return ('<svg class="hmark" viewBox="0 0 40 40" width="%d" height="%d" aria-hidden="true"><rect width="40" height="40" rx="6" fill="#123A7A"/>'
            '<path d="M11 10v20M29 10v20M11 20h18" stroke="#fff" stroke-width="3.2" stroke-linecap="square"/><path d="M5 34h30" stroke="#C9B79C" stroke-width="2"/></svg>') % (n, n)


OLD_ROBOTS = '<meta name="robots" content="noindex, nofollow" />'
NEW_ROBOTS = '<meta name="robots" content="index, follow" />'


def esc(s):
    return html.escape(s, quote=True)


def die(msg):
    sys.exit("ERROR: " + msg)


# ------------------------------------------------------------------ parsing
PLAIN_KEYS = {"title": "title", "publish date": "date", "publish_date": "date", "date": "date", "category": "category",
              "excerpt": "excerpt", "image": "image", "image alt": "image_alt", "image_alt": "image_alt",
              "image caption": "image_caption", "image_caption": "image_caption", "image focus": "image_focus",
              "author": "author", "author title": "author_title", "slug": "slug", "updated": "updated"}
DATELINE = re.compile(r"^(?P<dl>[A-Z][A-Z .'-]+,\s*[A-Z]{2}\s*[\u2013\u2014-]\s*[A-Za-z]+\s+\d{1,2},\s*\d{4}\s*[\u2013\u2014-])\s*(?P<rest>.+)$")


def parse_date(v):
    for fmt in ("%Y-%m-%d", "%B %d, %Y", "%b %d, %Y", "%m/%d/%Y"):
        try:
            return datetime.datetime.strptime(v.strip(), fmt).date()
        except ValueError:
            pass
    die("date must be YYYY-MM-DD (or 'December 14, 2026'), got '%s'" % v)


def split_header(text):
    """Return (meta, body, is_plain).  Accepts '---' front matter or plain 'Key: value' header lines."""
    text = text.replace("\r\n", "\n").lstrip("\ufeff")
    m = re.match(r"\A\s*---\s*\n(.*?)\n---\s*\n?(.*)\Z", text, re.S)
    if m:
        meta = {}
        for line in m.group(1).splitlines():
            if not line.strip() or line.strip().startswith("#"):
                continue
            k, sep, v = line.partition(":")
            if not sep:
                die("front matter line without ':' -> " + line)
            v = v.strip()
            if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
                v = v[1:-1]
            meta[k.strip().lower().replace(" ", "_")] = v
        return meta, m.group(2), False
    lines, meta, i = text.split("\n"), {}, 0
    while i < len(lines) and lines[i].strip():
        k, sep, v = lines[i].partition(":")
        key = k.strip().lower()
        if not sep or key not in PLAIN_KEYS:
            break
        meta[PLAIN_KEYS[key]] = v.strip()
        i += 1
    if "title" not in meta:
        die("post.md must start with a '---' front matter block, or plain 'Title: ...' header lines")
    return meta, "\n".join(lines[i:]), True


def link_www(t):
    return re.sub(r"(?<![\w/@.=\"])(www\.[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})(?=[\s.,;:)<]|$)",
                  r'<a href="https://\1" target="_blank" rel="noopener">\1</a>', t)


def plain_contact(lines):
    first = lines[0] if lines else ""
    name, _, role = first.partition(",")
    h = ['<aside class="mcontact" aria-label="Media contact"><p class="mclabel">Media contact</p><p class="mcname">%s</p>' % esc(name.strip())]
    if role.strip():
        h.append('<p class="mcrole">%s</p>' % esc(role.strip()))
    for ln in lines[1:]:
        if "@" in ln:
            h.append('<a class="mcmail" href="mailto:%s" data-track="email">%s</a>' % (esc(ln.strip()), esc(ln.strip())))
        elif re.match(r"(https?://|www\.)", ln.strip()):
            u = ln.strip()
            h.append('<p class="mcweb"><a href="%s" target="_blank" rel="noopener">%s</a></p>' % (esc(u if u.startswith("http") else "https://" + u), esc(re.sub(r"^https?://", "", u))))
        else:
            h.append('<p class="mcco">%s</p>' % esc(ln.strip()))
    h.append("</aside>")
    return "".join(h)


PROFILE_PAGES = {"Carlos Molero": "/carlos-molero"}


def quote_name_html(name):
    """Link a quoted leader's name to their profile page when one exists."""
    url = PROFILE_PAGES.get(name)
    return '<a href="%s">%s</a>' % (url, esc(name)) if url else esc(name)


def render_plain(meta, body):
    """Press-release style body: FOR IMMEDIATE RELEASE / headline / dek / dateline / quote / About / Media Contact / ###."""
    paras = [" ".join(p.split()) for p in re.split(r"\n\s*\n", body.strip()) if p.strip()]
    out, i, n = [], 0, len(paras)
    if i < n and paras[i].upper() == "FOR IMMEDIATE RELEASE":
        meta["_release"] = True
        i += 1
    if i < n and paras[i].strip().lower() == meta["title"].strip().lower():
        i += 1  # headline repeated in the body: it is already the page title
    meta["dek"] = None
    if i < n and not DATELINE.match(paras[i]) and len(paras[i]) < 260 and not paras[i].startswith('"'):
        meta["dek"] = paras[i]
        i += 1
    first_rest = None
    while i < n:
        p = paras[i]
        low = p.lower()
        if p == "###":
            out.append('<p class="endmark" aria-hidden="true">###</p>')
            i += 1
        elif low == "media contact":
            j, lines = i + 1, []
            while j < n and paras[j] != "###":
                lines.append(paras[j])
                j += 1
            out.append(plain_contact(lines))
            meta["_has_contact"] = True
            i = j
        elif low.startswith("about ") and len(p) < 80 and not p.endswith("."):
            j, ps = i + 1, []
            while j < n and paras[j] != "###" and paras[j].lower() != "media contact":
                ps.append(paras[j])
                j += 1
            out.append('<section class="boiler"><h2>%s</h2>%s</section>' % (esc(p), "".join("<p>%s</p>" % link_www(inline(x)) for x in ps)))
            i = j
        elif DATELINE.match(p):
            m = DATELINE.match(p)
            if first_rest is None:
                first_rest = m.group("rest")
            out.append("<p><strong>%s</strong> %s</p>" % (esc(m.group("dl")), inline(m.group("rest"))))
            i += 1
        elif re.match(r'^["\u201c].+["\u201d]', p) and re.match(r'^["\u201c](.+?)["\u201d]\s+(\S.*)$', p):
            m = re.match(r'^["\u201c](.+?)["\u201d]\s+(\S.*)$', p)
            if meta.get("quote_name"):
                photo = ('<img src="%s" alt="%s" width="720" height="850" loading="lazy">' % (esc(meta["quote_photo"]), esc(meta.get("quote_photo_alt", meta["quote_name"])))) if meta.get("quote_photo") else ""
                out.append('<figure class="leader">%s<div><blockquote><p>\u201c%s\u201d</p></blockquote><figcaption><span class="lsaid">said <b>%s</b>, %s.</span></figcaption></div></figure>'
                           % (photo, inline(m.group(1)), quote_name_html(meta["quote_name"]), esc(meta.get("quote_title", ""))))
            else:
                out.append("<blockquote><p>\u201c%s\u201d</p><footer>%s</footer></blockquote>" % (inline(m.group(1)), inline(m.group(2))))
            i += 1
        elif len(p) < 70 and not re.search(r'[.,;:!?"\u201d]$', p) and i > 0:
            out.append("<h2>%s</h2>" % inline(p))
            i += 1
        else:
            out.append("<p>%s</p>" % link_www(inline(p)))
            i += 1
    if not meta.get("excerpt"):
        ex = first_rest or meta.get("dek") or ""
        if len(ex) > 260:
            ex = ex[:257].rsplit(" ", 1)[0] + "\u2026"
        meta["excerpt"] = ex
    return "\n".join(out)


def parse_post_md(text, folder_name, need_image=False, extra=None):
    meta, body, plain = split_header(text)
    if extra:
        meta.update(extra)
    for k in ("title", "date", "category"):
        if not meta.get(k):
            die("post is missing '%s'" % k)
    if need_image and not meta.get("image"):
        pass  # may be supplied with --image
    cat = next((c for c in CATS if c.lower() == meta["category"].strip().lower()), None)
    if not cat:
        die("category must be exactly one of: " + ", ".join(CATS))
    meta["category"] = cat
    meta["date_obj"] = parse_date(meta["date"])
    slug = re.sub(r"[^a-z0-9-]+", "-", (meta.get("slug") or folder_name).lower()).strip("-")
    if not slug or slug.startswith("_"):
        die("could not derive a slug; add a slug line to the header")
    meta["slug"] = slug
    meta["_plain"] = plain
    if plain:
        meta["_plain_html"] = render_plain(meta, body)
    if not meta.get("excerpt"):
        die("post is missing 'excerpt'")
    if len(meta["excerpt"]) > 280:
        print("WARN: excerpt is %d chars; ~160-220 reads best on cards and in search results" % len(meta["excerpt"]))
    return meta, body


def inline(text):
    t = esc(text)
    def link(m):
        label, url = m.group(1), m.group(2)
        if not re.match(r"(https?://|mailto:|tel:|/|#)", url):
            return m.group(0)
        ext = url.startswith("http")
        extra = ' target="_blank" rel="noopener"' if ext else ""
        return '<a href="%s"%s>%s</a>' % (url, extra, label)
    t = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", link, t)
    t = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", t)
    t = re.sub(r"(?<![*\w])\*(?!\s)(.+?)(?<!\s)\*(?![*\w])", r"<em>\1</em>", t)
    t = re.sub(r"(?<![\w_])_(?!\s)(.+?)(?<!\s)_(?![\w_])", r"<em>\1</em>", t)
    return t


IMG_RE = re.compile(r'^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)\s*$')


def md_to_html(body, slug, folder, root, force_img):
    lines = body.replace("\r\n", "\n").split("\n")
    out, i, n = [], 0, len(lines)

    def starts_block(s):
        return bool(re.match(r"(#{1,3}\s|>|[-*]\s|\d+[.)]\s|!\[|---+$|\*\s?\*\s?\*$|###$)", s.strip()))

    while i < n:
        s = lines[i].strip()
        if not s:
            i += 1
            continue
        if s == "###":
            out.append('<p class="endmark" aria-hidden="true">###</p>')
            i += 1
        elif re.match(r"#{1,3}\s+\S", s):
            lvl = min(max(len(s) - len(s.lstrip("#")), 2), 3)
            out.append("<h%d>%s</h%d>" % (lvl, inline(s.lstrip("#").strip()), lvl))
            i += 1
        elif re.match(r"(---+|\*\s?\*\s?\*)$", s):
            out.append("<hr>")
            i += 1
        elif s.startswith(">"):
            buf = []
            while i < n and lines[i].strip().startswith(">"):
                buf.append(re.sub(r"^\s*>\s?", "", lines[i]))
                i += 1
            paras = [p.strip() for p in "\n".join(buf).split("\n\n") if p.strip()]
            cite = ""
            if paras and re.match(r"(\u2014|\u2013|--)\s*\S", paras[-1]):
                cite = '<footer>%s</footer>' % inline(re.sub(r"^(\u2014|\u2013|--)\s*", "", paras.pop()))
            out.append("<blockquote>%s%s</blockquote>" % ("".join("<p>%s</p>" % inline(" ".join(p.split("\n"))) for p in paras), cite))
        elif re.match(r"[-*]\s", s):
            items = []
            while i < n and re.match(r"\s*[-*]\s", lines[i]):
                items.append(re.sub(r"^\s*[-*]\s+", "", lines[i]).strip())
                i += 1
                while i < n and lines[i].startswith("  ") and lines[i].strip():
                    items[-1] += " " + lines[i].strip()
                    i += 1
            out.append("<ul>%s</ul>" % "".join("<li>%s</li>" % inline(x) for x in items))
        elif re.match(r"\d+[.)]\s", s):
            items = []
            while i < n and re.match(r"\s*\d+[.)]\s", lines[i]):
                items.append(re.sub(r"^\s*\d+[.)]\s+", "", lines[i]).strip())
                i += 1
                while i < n and lines[i].startswith("  ") and lines[i].strip():
                    items[-1] += " " + lines[i].strip()
                    i += 1
            out.append("<ol>%s</ol>" % "".join("<li>%s</li>" % inline(x) for x in items))
        elif IMG_RE.match(s):
            alt, fname, cap = IMG_RE.match(s).groups()
            src = Path(folder) / fname if folder else None
            stem = re.sub(r"[^a-z0-9-]+", "-", Path(fname).stem.lower()).strip("-")
            dest = root / "img" / "news" / ("%s-%s.jpg" % (slug, stem))
            if src and src.exists() and (force_img or not dest.exists()):
                write_jpeg(src, dest, max_w=1400)
            if not dest.exists():
                die("body image '%s' not found in %s" % (fname, folder))
            w, h = Image.open(dest).size
            figcap = "<figcaption>%s</figcaption>" % inline(cap) if cap else ""
            out.append('<figure class="wide"><img src="/img/news/%s" alt="%s" width="%d" height="%d" loading="lazy">%s</figure>'
                       % (dest.name, esc(alt), w, h, figcap))
            i += 1
        else:
            buf = [s]
            i += 1
            while i < n and lines[i].strip() and not starts_block(lines[i]):
                buf.append(lines[i].strip())
                i += 1
            out.append("<p>%s</p>" % inline(" ".join(buf)))
    return "\n".join(out)


# ------------------------------------------------------------------ images
def open_rgb(src):
    im = ImageOps.exif_transpose(Image.open(src))
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGB", im.size, "white")
        bg.paste(im, mask=im.split()[-1])
        return bg
    return im.convert("RGB")


def write_jpeg(src, dest, max_w=None, fit=None, focus=0.5):
    im = open_rgb(src)
    if fit:
        im = ImageOps.fit(im, fit, Image.LANCZOS, centering=(0.5, focus))
    elif max_w and im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, "JPEG", quality=82, optimize=True, progressive=True)


def make_variants(src, slug, root, focus):
    d = root / "img" / "news"
    im = open_rgb(src)
    write_jpeg(src, d / (slug + ".jpg"), max_w=1600)
    cw = min(960, im.width)
    write_jpeg(src, d / (slug + "-card.jpg"), fit=(cw, round(cw * 2 / 3)), focus=focus)
    write_jpeg(src, d / (slug + "-og.jpg"), fit=(1200, 630), focus=focus)


# ------------------------------------------------------------------ rendering
def human_date(d):
    return "%s %d, %d" % (MONTHS[d.month - 1], d.day, d.year)


def load_posts(root):
    posts = []
    for p in sorted((root / "tools" / "posts").glob("*/post.md")):
        ex = p.parent / "extra.json"
        meta, body = parse_post_md(p.read_text(encoding="utf-8"), p.parent.name,
                                   extra=json.loads(ex.read_text(encoding="utf-8")) if ex.exists() else None)
        meta["_body_md"] = body
        meta["_folder"] = p.parent
        posts.append(meta)
    posts.sort(key=lambda m: (m["date_obj"], m["slug"]), reverse=True)
    return posts


def tag_html(cat):
    return '<span class="ntag t-%s">%s</span>' % (CATS[cat], esc(cat))


def time_html(m):
    return '<time datetime="%s">%s</time>' % (m["date_obj"].isoformat(), human_date(m["date_obj"]))


def card_html(m):
    s = m["slug"]
    return (
        '<article class="ncard" data-cat="%(c)s">'
        '<a class="nimg" href="/news/%(s)s" tabindex="-1" aria-hidden="true"><img src="/img/news/%(s)s-card.jpg" alt="" width="%(w)d" height="%(h)d" loading="lazy"></a>'
        '<div class="nbody"><div class="nmeta">%(tag)s%(time)s</div>'
        '<h3><a href="/news/%(s)s">%(t)s</a></h3><p>%(e)s</p>'
        '<a class="nmore" href="/news/%(s)s" aria-label="Read: %(ta)s">Read more %(arrow)s</a></div></article>'
    ) % dict(c=CATS[m["category"]], s=s, w=m["_cw"], h=m["_ch"], tag=tag_html(m["category"]), time=time_html(m),
             t=esc(m["title"]), ta=esc(m["title"]), e=esc(m["excerpt"]), arrow=ARROW)


def featured_html(m, home=False):
    s = m["slug"]
    hl = "h3" if home else "h2"
    return (
        '<article class="nfeat" data-cat="%(c)s">'
        '<a class="nimg" href="/news/%(s)s" tabindex="-1" aria-hidden="true"><img src="/img/news/%(s)s.jpg" alt="" width="%(w)d" height="%(h)d" fetchpriority="high"><span class="nbadge">%(logo)s<b>Horizon Stone Pro</b><small>Newsroom</small></span></a>'
        '<div class="nfb"><p class="eyebrow">Featured story</p><div class="nmeta">%(tag)s%(time)s</div>'
        '<%(hl)s class="nft"><a href="/news/%(s)s">%(t)s</a></%(hl)s><p class="nex">%(e)s</p>'
        '<div class="cta"><a class="btn btn-blue" href="/news/%(s)s">Read the %(what)s %(arrow)s</a></div></div></article>'
    ) % dict(c=CATS[m["category"]], s=s, w=m["_hw"], h=m["_hh"], tag=tag_html(m["category"]), time=time_html(m),
             t=esc(m["title"]), e=esc(m["excerpt"]), arrow=ARROW, hl=hl, logo=logo_svg(30), what="release" if m["category"] == "Press Release" else "story")


def attach_dims(posts, root):
    d = root / "img" / "news"
    for m in posts:
        for name, kw, kh in ((m["slug"] + ".jpg", "_hw", "_hh"), (m["slug"] + "-card.jpg", "_cw", "_ch")):
            f = d / name
            if not f.exists():
                die("missing image %s (re-run with the post folder to regenerate)" % f)
            m[kw], m[kh] = Image.open(f).size


def body_region(posts, root):
    if not posts:
        return (root / "tools" / "templates" / "news_empty.html").read_text(encoding="utf-8").strip()
    feat, rest = posts[0], posts[1:]
    parts = ['<section class="sec tight" id="latest"><div class="wrap">', featured_html(feat)]
    if rest:
        chips = ['<a class="nchip on" href="news.html#all" data-filter="all" aria-current="true">All</a>']
        for c, sl in CATS.items():
            chips.append('<a class="nchip" href="news.html#%s" data-filter="%s">%s</a>' % (sl, sl, esc(c)))
        parts.append('<div class="nhead"><h2>Latest stories</h2><nav class="nfilter" aria-label="Filter news by category"><b>Filter</b>%s</nav></div>' % "".join(chips))
        parts.append('<div class="ngrid">%s</div>' % "\n".join(card_html(m) for m in rest))
        parts.append('<p class="nnone" hidden>No stories in this category yet. <a href="news.html#all" data-filter="all">Show all stories</a></p>')
    parts.append("</div></section>")
    return "\n".join(parts)


def home_region(posts):
    if not posts:
        return ""
    cards = ""
    if len(posts) > 1:
        cards = '<div class="ngrid n2">%s</div>' % "\n".join(card_html(p) for p in posts[1:3])
    return ('<section class="sec stone nhome" id="news"><div class="wrap"><div class="shead row"><div><p class="eyebrow">Newsroom</p><h2>Latest news.</h2></div>'
            '<a class="btn btn-line" href="/news.html">Visit the Newsroom %s</a></div>%s%s</div></section>' % (ARROW, featured_html(posts[0], True), cards))


def replace_region(text, name, content):
    a, b = "<!-- NEWS:%s:START -->" % name, "<!-- NEWS:%s:END -->" % name
    i, j = text.find(a), text.find(b)
    if i < 0 or j < 0:
        die("marker %s ... %s not found" % (a, b))
    return text[: i + len(a)] + "\n" + content + "\n" + text[j:]


def related_for(m, posts):
    others = [p for p in posts if p["slug"] != m["slug"]]
    others.sort(key=lambda p: (p["category"] == m["category"], p["date_obj"], p["slug"]), reverse=True)
    return others[:3]


def related_html(m, posts):
    rel = related_for(m, posts)
    if not rel:
        return ""
    return ('<section class="sec stone nrel"><div class="wrap"><div class="shead row"><div><p class="eyebrow">Keep reading</p><h2>More news</h2></div>'
            '<a class="btn btn-line" href="/news.html">All news %s</a></div><div class="ngrid">%s</div></div></section>'
            % (ARROW, "\n".join(card_html(p) for p in rel)))


def media_contact_html():
    return ('<aside class="mcontact" aria-label="Media contact"><p class="mclabel">Media contact</p>'
            '<p class="mcname">%(name)s</p><p class="mcrole">%(role)s</p>'
            '<a class="mcmail" href="mailto:%(email)s" data-track="email">%(email)s</a></aside>') % CONTACT


def jsonld(m, url, og, hero):
    author = ({"@type": "Person", "name": m["author"]} if m.get("author")
              else {"@type": "Organization", "name": "Horizon Stone Pro LLC", "url": SITE})
    data = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "NewsArticle", "@id": url + "#article",
                "mainEntityOfPage": {"@type": "WebPage", "@id": url},
                "headline": m["title"], "description": m["excerpt"],
                "image": [og, hero],
                "datePublished": m["date_obj"].isoformat(),
                "dateModified": m.get("updated") or m["date_obj"].isoformat(),
                "articleSection": m["category"], "inLanguage": "en-US",
                "author": author,
                "publisher": {"@type": "Organization", "name": "Horizon Stone Pro LLC", "url": SITE,
                              "logo": {"@type": "ImageObject", "url": SITE + "/android-chrome-512x512.png", "width": 512, "height": 512}},
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "Home", "item": SITE + "/"},
                    {"@type": "ListItem", "position": 2, "name": "News", "item": SITE + "/news.html"},
                    {"@type": "ListItem", "position": 3, "name": m["title"], "item": url},
                ],
            },
        ],
    }
    if m.get("quote_name") in PROFILE_PAGES:
        art = data["@graph"][0]
        pub = art.pop("publisher")
        art["mentions"] = {"@type": "Person", "@id": SITE + PROFILE_PAGES[m["quote_name"]] + "#person",
                           "name": m["quote_name"], "url": SITE + PROFILE_PAGES[m["quote_name"]]}
        art["publisher"] = pub
    return json.dumps(data, indent=2, ensure_ascii=False).replace("</", "<\\/")


def render_article(m, posts, tpl, root):
    slug = m["slug"]
    url = "%s/news/%s" % (SITE, slug)
    og = "%s/img/news/%s-og.jpg" % (SITE, slug)
    hero = "%s/img/news/%s.jpg" % (SITE, slug)
    hw, hh = Image.open(root / "img" / "news" / (slug + ".jpg")).size
    words = len(re.sub(r"<[^>]+>", " ", m["_body_html"]).split())
    byline = ""
    if m.get("author"):
        t = ", " + esc(m["author_title"]) if m.get("author_title") else ""
        byline = '<p class="byline">By <b>%s</b>%s</p>' % (esc(m["author"]), t)
    caption = '<figcaption>%s</figcaption>' % inline(m["image_caption"]) if m.get("image_caption") else ""
    reps = {
        "{{TITLE}}": esc(m["title"]), "{{DESC}}": esc(m["excerpt"]), "{{EXCERPT}}": esc(m["excerpt"]), "{{LEAD}}": esc(m.get("dek") or m["excerpt"]),
        "{{SLUG}}": slug, "{{URL}}": url, "{{URL_ENC}}": urllib.parse.quote(url, safe=""),
        "{{OG_IMAGE}}": og, "{{CATEGORY}}": esc(m["category"]), "{{CAT_SLUG}}": CATS[m["category"]],
        "{{DATE_ISO}}": m["date_obj"].isoformat(), "{{DATE_MOD}}": (m.get("updated") or m["date_obj"].isoformat()), "{{DATE_HUMAN}}": human_date(m["date_obj"]),
        "{{READ_MIN}}": str(max(1, math.ceil(words / 200))),
        "{{AUTHOR_BLOCK}}": byline,
        "{{HERO_IMG}}": "/img/news/%s.jpg" % slug, "{{HERO_W}}": str(hw), "{{HERO_H}}": str(hh),
        "{{HERO_ALT}}": esc(m.get("image_alt", "")), "{{HERO_CAPTION}}": caption,
        "{{BODY}}": m["_body_html"],
        "{{MEDIA_CONTACT}}": media_contact_html() if (m["category"] == "Press Release" and not m.get("_has_contact")) else "",
        "{{JSONLD}}": jsonld(m, url, og, hero),
        "{{RELATED}}": related_html(m, posts),
        "{{RELEASE_BAR}}": ('<div class="relbar"><div class="wrap"><b>For immediate release</b><span>Atlanta, GA &middot; %s</span></div></div>' % human_date(m["date_obj"])) if m["category"] == "Press Release" else "",
    }
    out = tpl.replace(OLD_ROBOTS, NEW_ROBOTS)
    for k, v in reps.items():
        out = out.replace(k, v)
    left = re.findall(r"\{\{[A-Z_]+\}\}", out)
    if left:
        die("unreplaced placeholders in template: %s" % sorted(set(left)))
    return out


def update_sitemap(posts, root):
    p = root / "sitemap.xml"
    xml = p.read_text(encoding="utf-8")
    xml = re.sub(r"\s*<url>\s*<loc>%s/news[^<]*</loc>.*?</url>" % re.escape(SITE), "", xml, flags=re.S)
    latest = posts[0]["date_obj"].isoformat() if posts else datetime.date.today().isoformat()
    def entry(loc, last, freq, prio):
        return ("  <url>\n    <loc>%s</loc>\n    <lastmod>%s</lastmod>\n    <changefreq>%s</changefreq>\n    <priority>%s</priority>\n  </url>\n"
                % (loc, last, freq, prio))
    add = entry(SITE + "/news.html", latest, "weekly", "0.7")
    for m in posts:
        add += entry("%s/news/%s" % (SITE, m["slug"]), m.get("updated") or m["date_obj"].isoformat(), "monthly", "0.6")
    xml = xml.replace("</urlset>", add + "</urlset>")
    p.write_text(xml, encoding="utf-8")


def rfc822(d):
    return datetime.datetime(d.year, d.month, d.day, 8, 0, 0).strftime("%a, %d %b %Y %H:%M:%S -0600")


def write_feed(posts, root):
    def x(t):
        return (t or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    items = []
    for m in posts[:30]:
        url = "%s/news/%s" % (SITE, m["slug"])
        img = root / "img" / "news" / (m["slug"] + "-og.jpg")
        enc = '<enclosure url="%s/img/news/%s-og.jpg" length="%d" type="image/jpeg"/>' % (SITE, m["slug"], img.stat().st_size) if img.exists() else ""
        items.append("    <item>\n      <title>%s</title>\n      <link>%s</link>\n      <guid isPermaLink=\"true\">%s</guid>\n      <pubDate>%s</pubDate>\n      <category>%s</category>\n      <description>%s</description>\n      %s\n    </item>"
                     % (x(m["title"]), url, url, rfc822(m["date_obj"]), x(m["category"]), x(m["excerpt"]), enc))
    last = rfc822(posts[0]["date_obj"]) if posts else rfc822(datetime.date.today())
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n'
           '    <title>Horizon Stone Pro News</title>\n    <link>%s/news.html</link>\n'
           '    <description>Press releases, project stories, expert articles and team profiles from Horizon Stone Pro LLC, an EPCM firm in Atlanta, Georgia.</description>\n'
           '    <language>en-us</language>\n    <lastBuildDate>%s</lastBuildDate>\n    <atom:link href="%s/feed.xml" rel="self" type="application/rss+xml"/>\n%s\n  </channel>\n</rss>\n'
           % (SITE, last, SITE, "\n".join(items)))
    (root / "feed.xml").write_text(xml, encoding="utf-8")


def index_seo(posts):
    og = "%s/img/news/%s-og.jpg" % (SITE, posts[0]["slug"]) if posts else SITE + "/android-chrome-512x512.png"
    d = {"@context": "https://schema.org", "@type": "CollectionPage", "@id": SITE + "/news.html#page",
         "url": SITE + "/news.html", "name": "News | Horizon Stone Pro",
         "description": "Press releases, team profiles, expert articles and project write-ups from Horizon Stone Pro LLC, an EPCM firm in Atlanta, Georgia.",
         "inLanguage": "en-US", "isPartOf": {"@type": "WebSite", "name": "Horizon Stone Pro", "url": SITE},
         "publisher": {"@type": "Organization", "name": "Horizon Stone Pro LLC", "url": SITE,
                       "logo": {"@type": "ImageObject", "url": SITE + "/android-chrome-512x512.png", "width": 512, "height": 512}},
         "mainEntity": {"@type": "ItemList", "numberOfItems": len(posts), "itemListOrder": "https://schema.org/ItemListOrderDescending",
                        "itemListElement": [{"@type": "ListItem", "position": i + 1, "url": "%s/news/%s" % (SITE, m["slug"]), "name": m["title"]} for i, m in enumerate(posts)]}}
    return ('<meta property="og:image" content="%s" />\n<meta property="og:image:width" content="1200" />\n<meta property="og:image:height" content="630" />\n'
            '<meta name="twitter:image" content="%s" />\n<script type="application/ld+json">\n%s\n</script>'
            % (og, og, json.dumps(d, indent=2, ensure_ascii=False).replace("</", "<\\/")))


def build_all(root, quiet=False):
    posts = load_posts(root)
    tpl = (root / "news" / "_template.html").read_text(encoding="utf-8")
    for m in posts:
        m["_body_html"] = m["_plain_html"] if m.get("_plain") else md_to_html(m["_body_md"], m["slug"], None, root, False)
    attach_dims(posts, root)
    for m in posts:
        (root / "news" / (m["slug"] + ".html")).write_text(render_article(m, posts, tpl, root), encoding="utf-8")
    idx = root / "news.html"
    idx.write_text(replace_region(idx.read_text(encoding="utf-8"), "BODY", body_region(posts, root)), encoding="utf-8")
    home = root / "index.html"
    if home.exists() and "<!-- NEWS:HOME:START -->" in home.read_text(encoding="utf-8"):
        home.write_text(replace_region(home.read_text(encoding="utf-8"), "HOME", home_region(posts)), encoding="utf-8")
    idx = root / "news.html"
    idx.write_text(replace_region(idx.read_text(encoding="utf-8"), "SEO", index_seo(posts)), encoding="utf-8")
    update_sitemap(posts, root)
    write_feed(posts, root)
    if not quiet:
        print("Built %d post(s): %s" % (len(posts), ", ".join(m["slug"] for m in posts) or "(none - showing the coming-soon state)"))
    return posts


def ingest(folder, root, image=None, alt=None, caption=None, slug_override=None, quote_by=None, quote_photo=None):
    folder = Path(folder).resolve()
    src_md = folder / "post.md"
    if not src_md.exists():
        die("%s has no post.md" % folder)
    ex_in = {}
    if quote_by:
        qn, _, qt = quote_by.partition("|")
        ex_in.update(quote_name=qn.strip(), quote_title=qt.strip(), quote_photo=quote_photo or "")
    meta, body = parse_post_md(src_md.read_text(encoding="utf-8"), folder.name, need_image=True, extra=ex_in)
    slug = re.sub(r"[^a-z0-9-]+", "-", slug_override.lower()).strip("-") if slug_override else meta["slug"]
    hero_src = Path(image).resolve() if image else folder / (meta.get("image") or "")
    if not hero_src.is_file():
        die("hero image not found (%s). Put it in the post folder and set 'Image: file.jpg', or pass --image PATH" % hero_src)
    make_variants(hero_src, slug, root, {"top": 0.2, "center": 0.5, "bottom": 0.8}.get(meta.get("image_focus", "center"), 0.5))
    if not meta["_plain"]:
        md_to_html(body, slug, folder, root, True)  # processes body images (and validates the markdown)
    dest = root / "tools" / "posts" / slug
    dest.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(src_md, dest / "post.md")
    extra = {"slug": slug} if slug_override else {}
    if (dest / "extra.json").exists():
        extra = json.loads((dest / "extra.json").read_text(encoding="utf-8"))
    extra.update(ex_in)
    if alt:
        extra["image_alt"] = alt
    if caption:
        extra["image_caption"] = caption
    if not (extra.get("image_alt") or meta.get("image_alt")):
        print("WARN: no hero image alt text. Add 'Image alt: ...' to post.md or pass --alt")
    if extra:
        (dest / "extra.json").write_text(json.dumps(extra, indent=2, ensure_ascii=False), encoding="utf-8")
    print("Imported '%s' (%s, %s)" % (meta["title"], meta["category"], meta["date"]))
    return slug


def main():
    ap = argparse.ArgumentParser(description="Publish a news post to the Horizon Stone Pro site.")
    ap.add_argument("folder", nargs="?", help="post folder containing post.md and its images")
    ap.add_argument("--root", help="site root (default: the repo this script lives in)")
    ap.add_argument("--rebuild", action="store_true", help="regenerate all news pages from tools/posts/")
    ap.add_argument("--remove", metavar="SLUG", help="unpublish a post")
    ap.add_argument("--image", help="hero image file (overrides / replaces the Image: line in post.md)")
    ap.add_argument("--slug", help="URL slug override (default: the folder name, or 'Slug:' in post.md)")
    ap.add_argument("--quote-by", help="'Name|Title' - show the first quote in the release as a branded leadership quote")
    ap.add_argument("--quote-photo", help="site path of the speaker photo, e.g. /img/carlos-b.jpg")
    ap.add_argument("--alt", help="alt text for the hero image")
    ap.add_argument("--caption", help="optional hero image caption")
    a = ap.parse_args()
    root = Path(a.root).resolve() if a.root else Path(__file__).resolve().parent.parent
    if not (root / "news" / "_template.html").exists():
        die("%s does not look like the site root (news/_template.html missing)" % root)
    if a.remove:
        shutil.rmtree(root / "tools" / "posts" / a.remove, ignore_errors=True)
        (root / "news" / (a.remove + ".html")).unlink(missing_ok=True)
        for f in (root / "img" / "news").glob(a.remove + "*"):
            f.unlink()
        print("Removed", a.remove)
    elif a.folder:
        ingest(a.folder, root, a.image, a.alt, a.caption, a.slug, a.quote_by, a.quote_photo)
    elif not a.rebuild:
        ap.error("give a post folder, or use --rebuild / --remove SLUG")
    build_all(root)


if __name__ == "__main__":
    main()
