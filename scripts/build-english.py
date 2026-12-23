# Makes history/en.html, the English copy of the history page. Run it after build-history.mjs:
#   python scripts/build-english.py
# Every Arabic phrase comes from scripts/history-en.json; a phrase missing there is listed and nothing is written.
import html, json, re, sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
english = json.loads((root / "scripts/history-en.json").read_text(encoding="utf-8"))
ARABIC = re.compile(r"[\u0600-\u06FF]")
ATTRIBUTES = ("alt", "aria-label", "title", "content", "data-label", "placeholder", "aria-roledescription")
missing = []


def say(text):
    if text not in english:
        missing.append(text)
        return text
    return english[text]


def in_tag(tag):
    def swap(match):
        value = html.unescape(match[2])
        if not ARABIC.search(value):
            return match[0]
        return f'{match[1]}="{html.escape(say(value.strip()))}"'
    return re.sub(r'\b(%s)="([^"]*)"' % "|".join(ATTRIBUTES), swap, tag)


def between_tags(raw):
    text = html.unescape(raw)
    if not ARABIC.search(text):
        return raw
    core = text.strip()
    start = text.index(core)
    return text[:start] + html.escape(say(core), quote=False) + text[start + len(core):]


page = (root / "history/index.html").read_text(encoding="utf-8")
out, inside = [], None
for token in re.split(r"(<!--.*?-->|<[^>]*>)", page, flags=re.S):
    if token.startswith("<"):
        name = re.match(r"</?\s*([a-zA-Z0-9]+)", token)
        name = name[1].lower() if name else ""
        if name in ("script", "style"):
            inside = None if token.startswith("</") else name
        out.append(in_tag(token))
    else:
        out.append(token if inside else between_tags(token))
page = "".join(out)

# each station is searched by the words it now shows
def searchable(match):
    words = " ".join(html.unescape(re.sub(r"<[^>]*>", " ", match[2])).split()).lower()
    return re.sub(r'data-search="[^"]*"', lambda _: f'data-search="{html.escape(words)}"', match[1]) + match[2] + match[3]


page = re.sub(r"(<article\b[^>]*data-search=[^>]*>)(.*?)(</article>)", searchable, page, flags=re.S)
page = page.replace('<html lang="ar" dir="rtl">', '<html lang="en" dir="ltr">')
page = page.replace('href="../"', 'href="../?lang=en"')
page = page.replace('<a class="lang-link" href="./en.html" lang="en" aria-label="English">EN</a>', '<a class="lang-link" href="./" lang="ar" aria-label="العربية">ع</a>')

logo = 'src="../words/logo.png?v=3" width="132"'
assert logo in page, 'the header logo moved'
page = page.replace(logo, 'src="../words/en-logo.png?v=3" width="133"')

page = page.replace("↖", "↗")  # the arrow in a card's corner points the way the page reads

page, n = re.subn(r'(<div class="atlas-nav-links".*?)>Imams and Kings</a>', r"\1>Rulers</a>", page, count=1, flags=re.S)
assert n == 1, "the Rulers tab moved"

if missing:
    sys.exit("No English for:\n" + "\n".join(dict.fromkeys(missing)))
(root / "history/en.html").write_text(page, encoding="utf-8", newline="\n")
print("history/en.html written")
