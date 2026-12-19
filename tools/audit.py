#!/usr/bin/env python3
"""Check every shelf entry against the exact archive bytes shipped to Pages."""
import argparse
import base64
from collections import Counter, defaultdict
import gzip
import hashlib
import json
from pathlib import Path
import re
import sys
import unicodedata

FEATURED = {11, 74, 84, 120, 200, 345, 1342, 1661, 2701}
LANG = {"en": "English", "de": "German"}
SHELVES = {(s, r) for s in range(1, 7) for r in range(1, 6)}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def words(s):
    letters = unicodedata.normalize("NFKD", s.casefold())
    return re.findall(r"[^\W_]+", "".join(c for c in letters if not unicodedata.combining(c)))


def digest(content):
    return hashlib.sha256(content).hexdigest()


def audit(root):
    records = json.loads((root / "catalogue.json").read_text(encoding="utf-8"))
    require(isinstance(records, list) and records, "expected a nonempty catalogue array")
    errors, warnings = [], []
    slots, languages, titles, identities = Counter(), Counter(), {}, set()
    hashes, bodies, ranges, positions = {}, {}, defaultdict(list), set()
    total = 0

    def unique(mapping, key, kind):
        if key in mapping:
            raise ValueError(f"{kind} also appears as #{mapping[key]}")
        mapping[key] = i

    for number, item in enumerate(records, 1):
        label = f"entry {number}"
        try:
            i = item["id"]
            require(type(i) is int and i > 0, "invalid Gutenberg number")
            label = f"#{i}"
            require(i not in identities, "duplicate Gutenberg number")
            identities.add(i)
            lang = item["lang"]
            require(lang in LANG, f"unrecognized language {lang!r}")
            languages[lang] += 1
            slot = item["shelf"], item["row"]
            require(slot in SHELVES, f"invalid location {slot}")
            if "slot" in item:
                position = (*slot, item["slot"])
                require(position not in positions, f"repeated location {position}")
                positions.add(position)
            require((i in FEATURED) == (slot == (1, 2)), "featured bay assignment mismatch")
            slots[slot] += 1
            for key in ["author", "title"]:
                field = item[key]
                require(isinstance(field, str) and field.strip(), f"empty {key}")
                require(not re.search(r"[<>\x00-\x1f\ufffd]", field), f"invalid {key}: {field!r}")
            title = tuple(words(item["title"]))
            require(title, "empty normalized title")
            unique(titles, (title, lang), "same-language title")
            if i in FEATURED:
                encoded = json.loads((root / f"{i}.json").read_text(encoding="utf-8"))
                payload = base64.b64decode(encoded, validate=True)
                if i != 200:
                    require((root / f"{i}.jpg").read_bytes()[:3] == b"\xff\xd8\xff", "missing cover")
            else:
                pack = (root / item["file"]).resolve()
                require(root.resolve() in pack.parents, "pack outside site directory")
                offset, size = item["offset"], item["bytes"]
                require(type(offset) is int and offset >= 0 and type(size) is int and size > 0, "invalid range")
                ranges[pack].append((offset, offset + size, i))
                with pack.open("rb") as f:
                    f.seek(offset)
                    payload = f.read(size)
                require(len(payload) == size, "truncated pack member")
            raw = gzip.decompress(payload)
            total += len(raw)
            sha = digest(raw)
            require(sha == item["sha256"], "uncompressed SHA-256 mismatch")
            unique(hashes, sha, "identical archive")
            text = raw.decode("utf-8-sig").replace("\r", "")
            head, start, body = text.partition("*** START OF THE PROJECT GUTENBERG EBOOK")
            body, end, foot = body.partition("*** END OF THE PROJECT GUTENBERG EBOOK")
            require(start and end, "missing or out-of-order Gutenberg boundaries")
            body = body.partition("\n")[2].strip()
            require(len(body) > 1000 and "\x00" not in body, "missing or invalid body")
            unique(bodies, digest(body.encode("utf-8")), "identical book body")
            require(re.search(rf"/ebooks/{i}\b", head), "source number differs from catalogue")
            require(re.search(rf"^Language:\s*{LANG[lang]}\s*$", head, re.M), "language mismatch")
            require("This eBook is for the use" in head and "Project Gutenberg License" in head,
                    "missing opening notice")
            require("START: FULL LICENSE" in foot and "1.E.1." in foot and "Section 5." in foot
                    and "hear about new eBooks." in foot[-250:], "missing or incomplete licence footer")
            for key in ["title", "author"]:
                match = re.search(rf"^{key}s?: (.+?)(?=\n\s*\n)", head, re.I | re.S | re.M)
                require(match, f"missing source {key}")
                source = set(words(match[1]))
                given = set(words(item[key]))
                overlap = given & source
                # Allow shortened catalogue titles and abbreviated or alternate names.
                if (not overlap or (key == "title" and len(overlap) * 2 < len(given))) and i != 200:
                    warnings.append(f"{label}: check {key} {item[key]!r} against {match[1]!r}")
        except (ValueError, KeyError, TypeError, OSError, EOFError) as e:
            errors.append(f"{label}: {e}")
    for path, spans in sorted(ranges.items()):
        cursor = 0
        for start, end, i in sorted(spans):
            if cursor != start:
                errors.append(f"{path.name}: gap or overlap before #{i}")
            cursor = end
        if path.stat().st_size != cursor:
            errors.append(f"{path.name}: unreferenced or truncated tail")
    unlisted = {p.resolve() for p in (root / "books").glob("*.bin")} - ranges.keys()
    if unlisted:
        errors.append(f"unlisted packs {sorted(map(str, unlisted))}")
    if FEATURED - identities:
        errors.append(f"missing opening titles {sorted(FEATURED - identities)}")
    if SHELVES - slots.keys():
        errors.append(f"empty shelves {sorted(SHELVES - slots.keys())}")
    for warning in warnings:
        print("Review:", warning)
    for error in errors:
        print("Error:", error, file=sys.stderr)
    print(f"{len(records)} catalogue entries, {len(bodies)} unique bodies, "
          f"{len(slots)}/30 shelves, {len(ranges)} packs, {total:,} decoded bytes")
    print(", ".join(f"{n} {LANG[k]}" for k, n in sorted(languages.items())))
    print(f"{len(errors)} errors, {len(warnings)} metadata warnings")
    return int(bool(errors))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path, nargs="?", default=Path(__file__).resolve().parents[1] / "docs")
    sys.exit(audit(parser.parse_args().site))
