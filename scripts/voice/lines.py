# Copies the coach's lines from src/lines.ts into src/voice-lines.json with a reading speed for each sentence.
import json, re, sys
root = sys.argv[1]
source, path = open(f"{root}/src/lines.ts").read(), f"{root}/src/voice-lines.json"
data = json.load(open(path))
slug = lambda t: re.sub(r"[^a-z]+", "-", t.lower()).strip("-")[:60].strip("-")
wanted = [json.loads(q) for q in re.findall(r'"(?:[^"\\]|\\.)*"', source[source.index("export const OPEN"):]) if re.search(r"[.!?]\"$", q)]
for text in wanted:
    if text in data["phrases"]: continue
    say = []
    for part in re.findall(r"[^.!?]+[.!?]+", text):
        part = part.strip()
        loud = re.search(r"\b[A-Z]{4,}\b", part)
        say.append([re.sub(r"QUE+N", "QUEEEN", part), .74 if loud else .95 if len(part.split()) <= 2 else 1.12])
    data["phrases"][text] = {"id": slug(text), "say": say}
ids = [p["id"] for p in data["phrases"].values()]
assert len(ids) == len(set(ids)), "two lines share a file name"
json.dump(data, open(path, "w"), indent=1)
print(len(wanted), "lines,", len(ids), "phrases")
