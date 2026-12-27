"""Read-only checks of PowerPoint slides or a folder of slide-*.layout.json files in deck order."""
import argparse
from pathlib import Path
import json
import posixpath
from xml.etree import ElementTree as ET
from zipfile import ZipFile

def review(boxes, sizes, colors, warnings):
    """Coordinates are in points. Intersections refer to frames, not glyphs."""
    if sizes and min(sizes)<6:
        warnings.append('verify size below 6 pt against render and source units')
    if sizes and not boxes:
        warnings.append('no text frames measured: check inherited or grouped positions')
    if len(sizes) >= 5:
        warnings.append('review type hierarchy: five or more explicit sizes')
    if len(colors) >= 5:
        warnings.append('review palette: five or more explicit text colors')
    overlaps = []
    active = []
    for x,y,w,h,label in sorted(boxes):
        active = [b for b in active if b[0]+b[2] > x+1]
        for a,b,c,d,other in active:
            dx = min(a+c,x+w)-x
            dy = min(b+d,y+h)-max(b,y)
            if dx>1 and dy>1 and dx*dy >= .1*min(w*h,c*d):
                overlaps.append(dict(objects=[other,label],width_pt=round(dx,1),height_pt=round(dy,1)))
                if len(overlaps)>=20:
                    break
        if len(overlaps)>=20:
            break
        active.append((x,y,w,h,label))
    if overlaps:
        warnings.append('inspect overlapping text frames in render (first 20 pairs)')
    return dict(font_pt=sorted(sizes),text_colors=sorted(colors),measured_text_frames=len(boxes),
                overlaps=overlaps,review=warnings)


def layouts(folder):
    pages=[]
    for file in folder.glob('*.layout.json'):
        data=json.loads(file.read_text(encoding='utf-8'))
        if data.get('unit')!='px':
            raise ValueError('Expected layout coordinates in px')
        slide=data['slide']
        page=slide['index']+1
        frame=slide['position']
        boxes, sizes, colors, warnings=[],set(),set(),[]
        texts=pictures=charts=tables=0
        for item in data['elements']:
            kind=item.get('kind')
            pictures+=kind in ('image','picture')
            charts+=kind=='chart'
            tables+=kind=='table'
            if not str(item.get('text') or '').strip():
                continue
            texts+=1
            style=item.get('style') or {}
            if isinstance(style.get('fontSize'),(int,float)):
                sizes.add(round(style['fontSize']*.75,2))
            if isinstance(style.get('color'),str):
                colors.add(style['color'].upper())
            p=item.get('position')
            if not p or p.get('rotation') or item.get('rotation'):
                continue
            label=item.get('name') or item.get('id') or str(texts)
            x,y,w,h=[p[k]*.75 for k in ('left','top','width','height')]
            if min(x,y)<-1 or x+w>frame['width']*.75+1 or y+h>frame['height']*.75+1:
                warnings.append('outside slide: '+label)
            boxes.append((x,y,w,h,label))
        if pictures and not (texts or charts or tables):
            warnings.append('image-only candidate, check intent')
        pages.append(dict(slide=page,text_shapes=texts,pictures=pictures,charts=charts,tables=tables,
                          **review(boxes,sizes,colors,warnings)))
    pages.sort(key=lambda p:p['slide'])
    if not pages or [p['slide'] for p in pages]!=list(range(1,len(pages)+1)):
        raise ValueError('Expected complete layout series starting at slide 1')
    return pages


def inspect(path):
    if Path(path).is_dir():
        return layouts(Path(path))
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
            sizes,colors,boxes=set(),set(),[]
            for shape in texts:
                for prop in shape.findall('.//{*}rPr') + shape.findall('.//{*}defRPr'):
                    if prop.get('sz'):
                        sizes.add(int(prop.get('sz'))/100)
                    color=prop.find('./{*}solidFill/{*}srgbClr')
                    if color is not None and color.get('val'):
                        colors.add('#'+color.get('val').upper())
            text_ids=set(texts)
            for shape in tree:
                frame = shape.find('./{*}spPr/{*}xfrm')
                if frame is None:
                    frame = shape.find('./{*}xfrm')
                if frame is None or int(frame.get('rot','0')): continue
                off, ext = frame.find('{*}off'), frame.find('{*}ext')
                if off is None or ext is None: continue
                x,y = int(off.get('x')),int(off.get('y'))
                if shape in text_ids:
                    nv=shape.find('.//{*}cNvPr')
                    label=nv.get('name','?') if nv is not None else '?'
                    boxes.append((x/12700,y/12700,int(ext.get('cx'))/12700,int(ext.get('cy'))/12700,label))
                if min(x,y)<-12700 or x+int(ext.get('cx'))>w+12700 or y+int(ext.get('cy'))>h+12700:
                    nv = shape.find('.//{*}cNvPr')
                    warnings.append('outside slide: '+(nv.get('name','?') if nv is not None else '?'))
            pages.append(dict(slide=i,text_shapes=len(texts),pictures=pics,charts=charts,tables=tables,**review(boxes,sizes,colors,warnings)))
        return pages

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('file')
    print(json.dumps(inspect(parser.parse_args().file),ensure_ascii=False,indent=2))
