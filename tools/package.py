"""Build both archives from the repo, without shipping examples as a skill."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from tempfile import TemporaryDirectory
import re, sys
root = Path(__file__).resolve().parents[1]
skill = root / 'skills/silk-web'
out = Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root.parent
if out == root or root in out.parents:
    raise SystemExit('Choose an output outside the repository')
out.mkdir(exist_ok=True, parents=True)
license_text = (root / 'LICENSE').read_bytes()
if not license_text.startswith(b'MIT License') or (skill / 'LICENSE').read_bytes() != license_text:
    raise ValueError('Check root and skill MIT licenses')
with TemporaryDirectory(dir=out) as tmp:
    for base, name in [(skill,'silk-web-skill.zip'),(root,'silk-web.zip')]:
        dest = Path(tmp)/name
        with ZipFile(dest,'w',ZIP_DEFLATED) as z:
            for p in sorted(base.rglob('*')):
                rel = p.relative_to(base)
                if not p.is_file() or p.is_symlink() or any(x.startswith('.') or x in ('node_modules','__pycache__') for x in rel.parts):
                    continue
                if base == skill and rel.parts[0] not in ('LICENSE','SKILL.md','references','agents','scripts','assets'):
                    raise ValueError(rel)
                if base == skill and rel.parts[0]=='assets' and rel.name not in ('surfaces.css','surface-light.js','studio.js','controls.css'):
                    raise ValueError('Review asset before shipping: '+str(rel))
                z.write(p,Path('silk-web')/rel)
        with ZipFile(dest) as z:
            if z.testzip(): raise ValueError('CRC failed')
            folder = Path(tmp)/name.replace('.zip','')
            z.extractall(folder)
            pkg = folder/'silk-web'
            src = pkg if base==skill else pkg/'skills/silk-web'
            if (pkg/'LICENSE').read_bytes() != license_text or (src/'LICENSE').read_bytes() != license_text:
                raise ValueError('Missing or inconsistent MIT notice')
            for file in ('SKILL.md','assets/surface-light.js','assets/surfaces.css','assets/studio.js','assets/controls.css','scripts/inspect_pptx.py','scripts/capture.cjs','agents/openai.yaml'):
                if not (src/file).is_file(): raise ValueError(file)
            for md in src.rglob('*.md'):
                for link in re.findall(r'\]\(([^)]+)\)',md.read_text(encoding='utf-8')):
                    if link.startswith(('https:','http:','#')): continue
                    target=(md.parent/link.split('#')[0]).resolve()
                    if src.resolve() not in target.parents or not target.is_file(): raise ValueError((md,link))
            print(name,len(z.namelist()),'files')
    for z in Path(tmp).glob('*.zip'): z.replace(out/z.name)
