import json,math
from pathlib import Path
from PIL import Image,ImageDraw
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,KeepTogether
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
root=Path(__file__).resolve().parents[1];public=root/'frontend/public';(public/'icons').mkdir(exist_ok=True)
for name,size,pad in [('icon-192.png',192,.14),('icon-512.png',512,.14),('maskable-512.png',512,.24)]:
 im=Image.new('RGB',(size,size),'#123f3c');d=ImageDraw.Draw(im);x0=int(size*pad);x1=size-x0;baseline=int(size*.61);top=int(size*.28);points=[]
 for i in range(101):
  t=i/100;x=x0+(x1-x0)*t;y=baseline-4*(baseline-top)*t*(1-t);points.append((x,y))
 d.line(points,fill='#f7f5ef',width=max(3,int(size*.047)))
 for i in range(5):
  t=i/4;x=x0+(x1-x0)*t;y=baseline-4*(baseline-top)*t*(1-t);d.line([(x,y),(x,int(size*.75))],fill='#efac3c',width=max(3,int(size*.035)))
 im.save(public/'icons'/name)
c=json.loads((root/'shared/catalog.json').read_text(encoding='utf-8'))
styles={k:ParagraphStyle(k,fontName='Helvetica-Bold' if k in ['title','h'] else 'Helvetica',fontSize=s,leading=l,textColor=colors.HexColor('#123f3c'),spaceAfter=a) for k,s,l,a in [('title',25,31,15),('h',15,21,10),('body',11,17,10),('small',9,14,8)]}
story=[Paragraph('Chaka',styles['title']),Paragraph('Tu primera prueba de diseño',styles['h']),Paragraph('Siete conceptos para explorar una actividad nueva, a tu ritmo. Puedes trabajar en el celular, en otra herramienta o en papel. Una primera prueba no garantiza empleo ni sustituye una formación profesional.',styles['body']),Paragraph('Entregable: una pieza de marca para un negocio cercano, con nombre, símbolo, colores y una publicación. Este kit se puede consultar sin conexión después de descargarlo.',styles['body']),Spacer(1,12)]
for day in c['days']:
 items=[Paragraph(f"Día {day['day']}. {day['title']}",styles['h']),Paragraph(day['description'],styles['body'])]
 for i,t in enumerate(day['steps'],1):items.append(Paragraph(f'{i}. {t}',styles['body']))
 items.extend([Paragraph('Si hoy solo tienes cinco minutos: '+day['seed'],styles['small']),Paragraph('Para pensar: '+day['reflection'],styles['small']),Spacer(1,13)])
 story.append(KeepTogether(items))
SimpleDocTemplate(str(public/'kit-reto-diseno.pdf'),pagesize=A4,rightMargin=48,leftMargin=48,topMargin=46,bottomMargin=46,title='Chaka - Kit del reto de diseño',author='Chaka - Grupo 4').build(story)
print('Iconos y kit de diseño generados.')
