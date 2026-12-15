"""Read public upstream source metadata; never execute upstream instructions."""
import concurrent.futures
import hashlib
import json
from pathlib import Path
import urllib.request
import urllib.error

ROOT = Path("docs/research/upstream")
REPOSITORIES = ["elvarofficial/teardown", "AirsupHQ/factory-skill", "AirsupHQ/machine-skill", "Aryanutkarsh/SeeCode", "wheresryan22/anatomy", "Garinmckay/anima"]

def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "VibeNotes-public-source-review", "Accept": "application/vnd.github+json"})
    with urllib.request.urlopen(request, timeout=25) as response:
        return response.read()

def inspect(repository):
    target = ROOT / repository.replace("/", "--")
    target.mkdir(parents=True, exist_ok=True)
    try:
        meta = json.loads(fetch("https://api.github.com/repos/" + repository))
        commit = json.loads(fetch("https://api.github.com/repos/" + repository + "/commits/" + meta["default_branch"]))["sha"]
        record = {"repository": repository, "url": meta["html_url"], "commit": commit, "defaultBranch": meta["default_branch"], "license": meta.get("license"), "stars": meta.get("stargazers_count"), "files": []}
        for filename in ["README.md", "LICENSE", "LICENSE.md", "LICENSE.txt", "SKILL.md", "package.json"]:
            try:
                url = "https://raw.githubusercontent.com/" + repository + "/" + commit + "/" + filename
                data = fetch(url)
                (target / filename).write_bytes(data)
                record["files"].append({"name": filename, "url": url, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()})
            except urllib.error.HTTPError as error:
                if error.code != 404:
                    raise
        (target / "source.json").write_text(json.dumps(record, indent=2, ensure_ascii=False))
        return {"repository": repository, "commit": commit, "license": (record.get("license") or {}).get("spdx_id"), "files": len(record["files"])}
    except Exception as error:
        record = {"repository": repository, "error": str(error)}
        (target / "source.json").write_text(json.dumps(record, indent=2))
        return record

ROOT.mkdir(parents=True, exist_ok=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
    results = list(pool.map(inspect, REPOSITORIES))
(ROOT / "index.json").write_text(json.dumps(results, indent=2))
print(json.dumps(results, indent=2))
