// Hoja de revisión: node tools/gente/ver.mjs carpeta salida.png columnas id:yaw:t[:dist[:alturaMira[:elev]]] ...
import { chromium } from 'playwright-core'; import { createServer } from 'node:http'; import { readFile, writeFile } from 'node:fs/promises'; import { execFileSync } from 'node:child_process';
const [dir,out,col,...V]=process.argv.slice(2),root=new URL('../../',import.meta.url).pathname,W=+(process.env.W||460),H=+(process.env.H||430);
const srv=createServer(async(q,r)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);try{const b=await readFile(u.startsWith('/glb/')?dir+u.slice(4):root+u);r.writeHead(200,{'content-type':/js$/.test(u)?'text/javascript':/html$/.test(u)?'text/html':/webp$/.test(u)?'image/webp':/jpg$/.test(u)?'image/jpeg':'application/octet-stream'});r.end(b)}catch{r.writeHead(404);r.end()}}).listen(0);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']}),p=await b.newPage({viewport:{width:W,height:H}});p.on('pageerror',e=>console.log('PE',e.message));p.on('console',m=>m.type()==='error'&&!/404/.test(m.text())&&console.log(m.text().slice(0,200)));
await p.goto(`http://localhost:${srv.address().port}/tools/gente/ver.html`);await p.waitForFunction(()=>window.listo);const F=JSON.parse(await readFile(dir+'/ficha.json'));let last='',fs=[];
for(const [i,v] of V.entries()){const [id,yaw,t,d,y,el]=v.split(':');if(id!==last)await p.evaluate(a=>abrir(...a),['/glb/'+id+'.glb',F[id].heightM,F[id].personas?'people':'decorations']);last=id;const g=F[id].personas>1||/mesa/.test(id);await p.evaluate(a=>foto(...a),[+yaw,+(el??12),+(d||(g?6:3.6)),+(y||(g?.65:.62)),+(t||0)]);await p.waitForTimeout(350);const f=`/tmp/_gente_${i}.png`;await writeFile(f,await p.screenshot());fs.push(f)}
await b.close();srv.close();execFileSync('python3',['-c',`import sys
from PIL import Image
f=sys.argv[3:];c=int(sys.argv[2]);a=[Image.open(x).convert('RGB') for x in f];w,h=a[0].size;o=Image.new('RGB',(w*c,h*-(-len(a)//c)))
[o.paste(x,(w*(i%c),h*(i//c))) for i,x in enumerate(a)];o.save(sys.argv[1])`,out,col,...fs]);
