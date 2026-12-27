"""Exercise both input paths using disposable files and no third-party packages."""
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import json
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'skills/silk-web/scripts'))
from inspect_pptx import inspect

def shape(name,x):
    return f'''<sp><nvSpPr><cNvPr name="{name}"/></nvSpPr>
    <spPr><xfrm rot="0"><off x="{x*12700}" y="0"/><ext cx="1270000" cy="635000"/></xfrm></spPr>
    <txBody><p><r><rPr sz="1800"/><t>留</t></r></p></txBody></sp>'''

with TemporaryDirectory() as tmp:
    folder=Path(tmp)
    file=folder/'test.pptx'
    with ZipFile(file,'w') as z:
        z.writestr('ppt/presentation.xml','<presentation xmlns:r="urn:test"><sldSz cx="3810000" cy="2540000"/><sldIdLst><sldId r:id="b"/><sldId r:id="a"/></sldIdLst></presentation>')
        z.writestr('ppt/_rels/presentation.xml.rels','<rels><rel Id="a" Target="slides/slide1.xml"/><rel Id="b" Target="/ppt/slides/slide2.xml"/></rels>')
        for n,x in [(1,100),(2,70)]:
            z.writestr(f'ppt/slides/slide{n}.xml','<sld><spTree>'+shape('first',0)+shape('second',x)+'</spTree></sld>')
    first,second=inspect(file)
    assert first['overlaps']==[dict(objects=['first','second'],width_pt=30,height_pt=50)]
    assert second['review']==[] and second['font_pt']==[18]
    def item(i):
        return dict(kind='textbox',text='字',name=str(i),position=dict(left=110*i,top=0,width=100,height=70),
                    style=dict(fontSize=3.8+i*10,color='#%06x'%(i*25000)))
    data=dict(unit='px',slide=dict(index=0,position=dict(width=500,height=300)),elements=[item(i) for i in range(5)])
    dest=folder/'slide-1.layout.json'
    dest.write_text(json.dumps(data))
    page=inspect(folder)[0]
    assert len(page['review'])==4 and page['font_pt'][0]==2.85 and not page['overlaps']
    data['slide']['index']=1
    dest.write_text(json.dumps(data))
    try:
        inspect(folder)
    except ValueError:
        pass
    else:
        raise AssertionError('incomplete sequence accepted')
print('Slide checks passed')
