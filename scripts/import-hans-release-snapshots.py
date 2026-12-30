#!/usr/bin/env python3
"""Import structured, reviewed public wiki JSON only, from immutable Git commits.
Does not modify current Jerry catalog, model, site UI, game runtime, or artwork.
Usage: python scripts/import-hans-release-snapshots.py /path/to/hans-fanwiki-clone
"""
import gzip, hashlib, json, pathlib, subprocess, sys
from collections import OrderedDict
ROOT = pathlib.Path(__file__).resolve().parents[1]
UPSTREAM = pathlib.Path(sys.argv[1]).resolve()
OUT = ROOT / "public/data/game-releases"
OUT.mkdir(parents=True, exist_ok=True)
# Exact wiki checkpoints evidenced by upstream synchronization commits.
# They describe the wiki at that checkpoint, not the complete game executable.
POINTS = [
    ("0.28.35", "533105d", "V0.28.32～V0.28.35"),
    ("0.28.40", "2b0b488", "V0.28.36～V0.28.40"),
    ("0.28.42", "d849b1a", "V0.28.41～V0.28.42"),
    ("0.33.2", "4ac7db6", "V0.29.0～V0.33.2"),
    ("0.34.0", "dcd9d0b", "V0.34.0"),
    ("0.35.0", "a331007", "V0.35.0"),
    ("0.36.0", "23db3d5", "V0.36.0 補充"),
    ("0.37.0", "46376db", "V0.37.0"),
    ("0.38.0", "19a55cb", "V0.38.0 與後續維基修正"),
    ("0.39.0", "4899d8684f338856d33f17bf90d85e2994f43e15", "V0.39.0 公開維基先行資料（與 JERRY 凍結 0.38 分離）"),
]
def git(*a):
    return subprocess.check_output(["git", "-C", str(UPSTREAM), *a])
def compact(obj):
    return json.dumps(obj, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()
def sha(data):
    return hashlib.sha256(data).hexdigest()
def source_version(data):
    if not isinstance(data, dict): return None
    s = data.get("source")
    v = data.get("sourceVersion") or (data.get("version") if isinstance(data.get("version"), str) else None) or (s.get("version") if isinstance(s,dict) else None)
    return v
# Read exact git blob once, validated as JSON; never include raw JS, icon assets or credentials.
cache = {}
def read_blob(blob):
    if blob not in cache:
        raw = git("cat-file", "blob", blob)
        cache[blob] = (json.loads(raw), sha(raw))
    return cache[blob]
def category(path):
    if path == "public/data/catalog.json": return "catalog"
    if path in ("public/data/skills.json","public/data/talents.json"): return "profession"
    return "mechanics"
def eligible(p):
    return p in ("public/data/catalog.json","public/data/skills.json","public/data/talents.json","public/data/balance.json","docs/HANS_SOURCE_AUDIT.json","docs/HANS_BALANCE_RELEASES.json") or (p.startswith("src/data/hans-") and p.endswith(".json"))
manifest={"schemaVersion":1,"sourceRepository":"https://github.com/hans-ro-fanwiki/hans-ro-fanwiki.github.io","sourceSite":"https://hans-ro-fanwiki.github.io/","latestReference":"0.39.0","snapshots":[]}
for version,ref,description in POINTS:
    commit=git("rev-parse",ref).decode().strip()
    date=git("show","-s","--format=%cs",commit).decode().strip()
    files=[]
    for line in git("ls-tree","-r",commit,"public/data","src/data","docs/HANS_SOURCE_AUDIT.json","docs/HANS_BALANCE_RELEASES.json").decode().splitlines():
        info,path=line.split("\t")
        if eligible(path):
            _, typ, blob=info.split()
            if typ!="blob": raise ValueError(path)
            files.append((path,blob))
    snap={"version":version,"commit":commit,"date":date,"description":description,"coverage":"wiki-reference","packs":{},"files":{},"counts":{}}
    for cat in ("catalog","profession","mechanics"):
        bundle={}
        for path,blob in files:
            if category(path)!=cat: continue
            data,original_hash=read_blob(blob)
            bundle[path]=data
            snap["files"][path]={"pack":cat,"gitBlob":blob,"sourceSha256":original_hash,"sourceVersion":source_version(data)}
        if cat=="catalog":
            data=bundle["public/data/catalog.json"]
            assert data["server"]=="hans" and data["schemaVersion"]==2
            snap["counts"].update({key:len(data[key]) for key in ["items","cards","stages","monsters"]})
        if cat=="profession":
            data=bundle["public/data/skills.json"]
            assert data["server"]=="hans" and data["schemaVersion"]==1
            snap["counts"].update(skills=len(data["skills"]),jobs=len(data["jobs"]))
        if cat=="mechanics":
            sets=bundle.get("src/data/hans-card-sets.json",{}).get("sets",[])
            gear=bundle.get("src/data/hans-gear-sets.json",{}).get("sets",[])
            snap["counts"].update(cardSets=len(sets),gearSets=len(gear),mechanicsFiles=len(bundle))
        raw=compact(bundle); digest=sha(raw)
        name=cat+"-"+digest+".json.gz"
        packed=gzip.compress(raw,compresslevel=9,mtime=0)
        target=OUT/name
        if not target.exists(): target.write_bytes(packed)
        snap["packs"][cat]={"file":name,"sha256":digest,"bytes":len(raw),"compressedBytes":len(packed)}
    manifest["snapshots"].append(snap)
    print(version,commit[:9],snap["counts"],flush=True)
(OUT/"index.json").write_bytes(json.dumps(manifest,ensure_ascii=False,indent=2).encode()+b"\n")
print("Imported",len(manifest["snapshots"]),"immutable reference checkpoints;",len(cache),"unique wiki JSON files.",flush=True)
