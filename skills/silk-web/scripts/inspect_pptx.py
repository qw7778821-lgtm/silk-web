"""Read-only checks of ordinary PowerPoint OOXML slides, in deck order."""
import argparse
import json
import posixpath
from xml.etree import ElementTree as ET
from zipfile import ZipFile

def inspect(path):
    with ZipFile(path) as z:
        def read(name):
            if z.getinfo(name).file_size > 16000000:
                raise ValueError("XML part too large for quick inspection")
            return ET.fromstring(z.read(name))
        doc = read('ppt/presentation.xml')
        rels = {r.get('Id'):r.get('Target') for r in read('ppt/_rels/presentation.xml.rels')}
        size = doc.find('{*}sldSz')
        w,h = [int(size.get(k)) for k in ('cx','cy')]
        pages = []
        for i, item in enumerate(doc.find('{*}sldIdLst'),1):
            key = next(v for k,v in item.items() if k.endswith('}id'))
            name = posixpath.normpath(posixpath.join('ppt',rels[key])).lstrip('/')
            tree = read(name).find('.//{*}spTree')
            texts = [s for s in tree.findall('.//{*}sp') if any((t.text or '').strip() for t in s.findall('.//{*}t'))]
            pics = len(tree.findall('.//{*}pic'))
            charts = len(tree.findall('.//{*}chart'))
            tables = len(tree.findall('.//{*}tbl'))
            warnings = []
            if pics and not (texts or charts or tables):
                warnings.append('image-only candidate, check intent')
            for shape in tree:
                frame = shape.find('./{*}spPr/{*}xfrm')
                if frame is None:
                    frame = shape.find('./{*}xfrm')
                if frame is None or frame.get('rot'): continue
                off, ext = frame.find('{*}off'), frame.find('{*}ext')
                if off is None or ext is None: continue
                x,y = int(off.get('x')),int(off.get('y'))
                if min(x,y)<-12700 or x+int(ext.get('cx'))>w+12700 or y+int(ext.get('cy'))>h+12700:
                    nv = shape.find('.//{*}cNvPr')
                    warnings.append('outside slide: '+(nv.get('name','?') if nv is not None else '?'))
            pages.append(dict(slide=i,text_shapes=len(texts),pictures=pics,charts=charts,tables=tables,review=warnings))
        return pages

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file')
    print(json.dumps(inspect(parser.parse_args().file),ensure_ascii=False,indent=2))
