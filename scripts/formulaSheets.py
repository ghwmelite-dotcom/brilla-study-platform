"""Regenerate public sheets from the same definitions as the online calculators.
Run with Node and project dependencies, Python reportlab and the DejaVu Sans font family installed.
"""
from pathlib import Path
from subprocess import check_output
import json, os
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.graphics import renderPDF
from reportlab.lib.utils import simpleSplit

root = Path(__file__).resolve().parent.parent
out = root / 'public' / 'sheets'
out.mkdir(exist_ok=True)
data = json.loads(check_output(['node','--input-type=module','-e',"""
import {buildSync} from 'esbuild'
const {outputFiles}=buildSync({entryPoints:['shared/formulaBank.ts'],bundle:true,format:'esm',write:false})
const {subjects,formulas,example}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
console.log(JSON.stringify([subjects,formulas.map(f=>({...f,result:example(f)}))]))
"""],cwd=root))
for font,path in [('body','DejaVuSans'),('bold','DejaVuSans-Bold')]:
    pdfmetrics.registerFont(TTFont(font,os.path.join(os.getenv('BRILLA_FONTS','/usr/share/fonts/truetype/dejavu'),path+'.ttf')))
w,h=A4
ink='#10213b'
green='#006650'
def label(x,y,string,size,color=ink,font='body',limit=510):
    assert pdfmetrics.stringWidth(string,font,size)<limit, string
    c.setFillColor(HexColor(color))
    c.setFont(font,size)
    c.drawString(x,h-y,string)
def rect(x,y,width,height,color):
    c.setFillColor(HexColor(color))
    c.rect(x,h-y-height,width,height,stroke=0,fill=1)
for subject,title in data[0].items():
    url='https://brillaprep.org/formulas/'+subject+'/'
    c=Canvas(str(out/(subject+'.pdf')),pagesize=A4,invariant=True)
    c.setTitle(title+' formula sheet | Brilla Prep')
    c.setAuthor('Brilla Prep')
    rows=[f for f in data[1] if f['subject']==subject]
    pages=(len(rows)+11)//12
    step=(len(rows)+pages-1)//pages
    for page in range(pages):
        offset=page*step
        rect(0,0,w,6,green)
        label(31,36,'BRILLA PREP    /    FORMULA BANK',10,green,'bold')
        label(30,70,title+' formula sheet',23,ink,'bold')
        label(31,92,'Cover the result, substitute the example values and check your answer.',10)
        label(485,36,f'Page {page+1} of {pages}',10,green,'bold',95)
        for i,f in enumerate(rows[offset:offset+step]):
            x=31+(i%2)*272
            y=115+(i//2)*105
            rect(x,y,260,1,'#a4c6bf')
            label(x,y+16,'%02d'%(offset+i+1),9,green,'bold')
            label(x+23,y+16,f['name'],10,ink,'bold',235)
            equation=f['expression']
            size=min(14,255/pdfmetrics.stringWidth(equation,'bold',1))
            assert size>=10, equation
            label(x,y+38,equation,size,green,'bold',258)
            terms=', '.join(k+' = '+str(a) for k,a,b,*_ in f['fields'])
            lines=simpleSplit(terms,'body',9,253)
            assert len(lines)<=3
            for j,line in enumerate(lines):label(x,y+54+12*j,line,9)
            label(x,y+94,'Result   '+f['result'],9,ink,'bold',258)
        rect(30,753,534,1,green)
        label(31,774,'Try the calculators and recall cards',11,green,'bold')
        label(31,792,url,10)
        label(31,814,'Brilla Prep  /  Independent revision material  /  Answers rounded where needed',8)
        c.linkURL(url,(30,h-801,410,h-757))
        qr=QrCodeWidget(url,barWidth=72,barHeight=72)
        d=Drawing(72,72)
        d.add(qr)
        renderPDF.draw(d,c,495,11)
        c.showPage()
    c.save()
