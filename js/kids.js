// ملف JavaScript للتحكم في لوحة الرسم. أُضيفت التعليقات فقط دون تغيير الأوامر.
// إعداد مساحة الرسم والوصول إلى عناصر الصفحة
const canvas = document.getElementById('drawingCanvas');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);
let color = '#1768ed', tool = 'pencil', shape = 'free', size = 5;
let drawing = false, start = null, snapshot = null;
let history = [], redoStack = [];
const STORAGE_KEY = 'kidsMagicBoardGallery';
const translations = {
  en:{home:'Home',games:'Games',tools:'Tools',drawingArea:'Your Drawing Area',hint:'Let your imagination shine!',colors:'Colors',background:'Background',brushSize:'Brush Size',undo:'Undo',redo:'Redo',clear:'Clear',save:'Save',share:'Share',gallery:'Gallery',galleryHint:'Your saved drawings on this device',settings:'Settings',settingsHint:'Choose your favorite board style.',dayNight:'Day / Night',language:'Language'},
  ar:{home:'الرئيسية',games:'الألعاب',tools:'الأدوات',drawingArea:'مساحة الرسم',hint:'أطلق العنان لخيالك!',colors:'الألوان',background:'الخلفية',brushSize:'حجم الفرشاة',undo:'تراجع',redo:'إعادة',clear:'مسح',save:'حفظ',share:'مشاركة',gallery:'المعرض',galleryHint:'رسوماتك المحفوظة على هذا الجهاز',settings:'الإعدادات',settingsHint:'اختر شكل اللوحة المفضل.',dayNight:'ليلي / نهاري',language:'اللغة'},
  fr:{home:'Accueil',games:'Jeux',tools:'Outils',drawingArea:'Zone de dessin',hint:'Laisse briller ton imagination !',colors:'Couleurs',background:'Arrière-plan',brushSize:'Taille du pinceau',undo:'Annuler',redo:'Rétablir',clear:'Effacer',save:'Enregistrer',share:'Partager',gallery:'Galerie',galleryHint:'Tes dessins enregistrés sur cet appareil',settings:'Paramètres',settingsHint:'Choisis ton style préféré.',dayNight:'Jour / Nuit',language:'Langue'}
};

// إظهار رسالة قصيرة للمستخدم
function notify(message)
{const toast=$('toast');
  toast.textContent=message;
  toast.classList.add('show');
  clearTimeout(notify.timer);
  notify.timer=setTimeout(()=>toast.classList.remove('show'),2100)}

// تغيير لغة الواجهة وحفظ الاختيار
function setLanguage(lang)
{const dict=translations[lang]||translations.en;
  document.documentElement.lang=lang;
  document.body.dir=lang==='ar'?'rtl':'ltr';
  document.querySelectorAll('[data-i18n]').forEach(el=>{const key=el.dataset.i18n;
    if(dict[key])
      el.textContent=dict[key]});
    $('languageSelect').value=lang;
    $('modalLanguage').value=lang;
    localStorage.setItem('kidsBoardLanguage',lang)}

// تغيير مظهر اللوحة بين الوضعين
function setTheme(day)
{document.body.classList.toggle('day',day);
  localStorage.setItem('kidsBoardDay',day?'1':'0')}

// رسم الخلفية المختارة داخل مساحة الرسم
function paintBackground()
{ctx.save();ctx.fillStyle='#ffffff';
  ctx.fillRect(0,0,canvas.width,canvas.height);
  const bg=document.querySelector('.bg-choice.selected')?.dataset.bg||'white';
  if(bg==='sky')
    {let g=ctx.createLinearGradient(0,0,0,canvas.height);
      g.addColorStop(0,'#69caff');
      g.addColorStop(1,'#e4f8ff');
      ctx.fillStyle=g;
      ctx.fillRect(0,0,canvas.width,canvas.height);
      drawClouds()}
      else 
        if(bg==='hearts')
          {ctx.fillStyle='#ffe2f1';
            ctx.fillRect(0,0,canvas.width,canvas.height);
            pattern('♡','#f5a4cf')}
            else 
              if(bg==='night')
                {ctx.fillStyle='#101d68';
                  ctx.fillRect(0,0,canvas.width,canvas.height);
                  pattern('✦','#fbe18b')}
                  else 
                    if(bg==='nature')
                      {ctx.fillStyle='#c9f1ff';
                        ctx.fillRect(0,0,canvas.width,canvas.height);
                        ctx.fillStyle='#8bd47d';
                        ctx.fillRect(0,canvas.height*.72,canvas.width,canvas.height*.28);
                        pattern('✿','#ff8ac8')}
                        else 
                          if(bg==='stars'){ctx.fillStyle='#fff3c9';
                            ctx.fillRect(0,0,canvas.width,canvas.height);
                            pattern('★','#eebc4b')}ctx.restore()}
function pattern(symbol,fill)
{ctx.save();
  ctx.fillStyle=fill;
  ctx.font='34px serif';
  for(let y=55;y<canvas.height;y+=125)
    for(let x=55;x<canvas.width;x+=145)
  ctx.fillText(symbol,x,y);ctx.restore()}

function drawClouds()
{ctx.save();
  ctx.fillStyle='#ffffffbb';
  for(let x=100; x<canvas.width; x+=380)
    {ctx.beginPath();
      ctx.arc(x,130,42,0,Math.PI*2);
      ctx.arc(x+42,112,55,0,Math.PI*2);
      ctx.arc(x+90,135,40,0,Math.PI*2);
      ctx.fill()}ctx.restore()}

// إعادة رسم محتوى اللوحة
function redraw()
{paintBackground();
  const img=new Image();
  img.onload=()=>ctx.drawImage(img,0,0);
  img.src=window._artSnapshot||''}

// حفظ الحالة الحالية لدعم التراجع والإعادة
function saveState(){history.push(canvas.toDataURL('image/png'));if(history.length>35)history.shift();redoStack=[]}
function restore(data){const img=new Image();img.onload=()=>{paintBackground();ctx.drawImage(img,0,0)};img.src=data}

// تحويل إحداثيات مؤشر الفأرة أو اللمس إلى إحداثيات اللوحة
function coords(e)
{const r=canvas.getBoundingClientRect();
  return{x:(e.clientX-r.left)*canvas.width/r.width,y:(e.clientY-r.top)*canvas.height/r.height}}

// إعداد خصائص القلم قبل الرسم
function configureStroke()
{ctx.lineWidth=size;
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.strokeStyle=tool==='eraser'?'#ffffff':color;
  ctx.globalAlpha=tool==='marker'?.42:1}

// رسم الأشكال حسب الأداة المختارة
function drawShape(x1,y1,x2,y2,kind)
{const x=Math.min(x1,x2),y=Math.min(y1,y2),w=Math.abs(x2-x1),h=Math.abs(y2-y1),cx=(x1+x2)/2,cy=(y1+y2)/2;ctx.beginPath();switch(kind){case'line':ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);break;case'circle':ctx.ellipse(cx,cy,Math.max(w/2,1),Math.max(h/2,1),0,0,Math.PI*2);break;case'square':{const side=Math.min(w,h);ctx.rect(x,y,side,side);break}case'rectangle':ctx.rect(x,y,w,h);break;case'triangle':ctx.moveTo(cx,y);ctx.lineTo(x+w,y+h);ctx.lineTo(x,y+h);ctx.closePath();break;case'heart':ctx.moveTo(cx,y+h*.9);ctx.bezierCurveTo(x-w*.15,y+h*.45,x,y-h*.05,cx,y+h*.28);ctx.bezierCurveTo(x+w,y-h*.05,x+w*1.15,y+h*.45,cx,y+h*.9);break;case'star':{const outer=Math.max(w,h)/2,inner=outer*.45;for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?inner:outer,px=cx+Math.cos(a)*r,py=cy+Math.sin(a)*r;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.closePath();break}case'cloud':ctx.arc(cx-w*.22,cy,Math.min(w,h)*.22,Math.PI*.5,Math.PI*1.5);ctx.arc(cx,cy-h*.12,Math.min(w,h)*.3,Math.PI,Math.PI*2);ctx.arc(cx+w*.24,cy,Math.min(w,h)*.22,Math.PI*1.5,Math.PI*.5);ctx.closePath();break;case'diamond':ctx.moveTo(cx,y);ctx.lineTo(x+w,y+h/2);ctx.lineTo(cx,y+h);ctx.lineTo(x,y+h/2);ctx.closePath();break;case'pentagon':for(let i=0;i<5;i++){const a=-Math.PI/2+i*2*Math.PI/5,px=cx+Math.cos(a)*w/2,py=cy+Math.sin(a)*h/2;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.closePath();break;case'flower':for(let i=0;i<6;i++){const a=i*Math.PI/3;ctx.moveTo(cx,cy);ctx.arc(cx+Math.cos(a)*w*.22,cy+Math.sin(a)*h*.22,Math.max(2,Math.min(w,h)*.16),0,Math.PI*2)}break;case'crescent':ctx.arc(cx,cy,Math.max(2,Math.min(w,h)/2),-.9,Math.PI*1.2);ctx.arc(cx+w*.22,cy-h*.08,Math.max(2,Math.min(w,h)*.43),Math.PI*1.15,-.9,true);break;case'smile':ctx.arc(cx,cy,Math.max(2,Math.min(w,h)/2),0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(cx,cy+h*.08,w*.22,.15*Math.PI,.85*Math.PI);break;}ctx.stroke()}

// بداية عملية الرسم
function pointerDown(e){e.preventDefault();canvas.setPointerCapture(e.pointerId);drawing=true;start=coords(e);snapshot=canvas.toDataURL('image/png');saveState();configureStroke();if(shape==='free'){ctx.beginPath();ctx.moveTo(start.x,start.y);ctx.lineTo(start.x+.1,start.y+.1);ctx.stroke()}}

// متابعة حركة الرسم أثناء الضغط
function pointerMove(e){if(!drawing)return;e.preventDefault();const p=coords(e);if(shape==='free'){configureStroke();ctx.lineTo(p.x,p.y);ctx.stroke()}else{const temp=new Image();temp.onload=()=>{paintBackground();ctx.drawImage(temp,0,0);configureStroke();drawShape(start.x,start.y,p.x,p.y,shape)};temp.src=snapshot}}

// إنهاء عملية الرسم
function pointerUp(){if(!drawing)return;drawing=false;ctx.globalAlpha=1;ctx.closePath();redoStack=[]}
canvas.addEventListener('pointerdown',pointerDown);canvas.addEventListener('pointermove',pointerMove);canvas.addEventListener('pointerup',pointerUp);canvas.addEventListener('pointercancel',pointerUp);
document.querySelectorAll('.tool').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('.tool').forEach(b=>b.classList.remove('active'));btn.classList.add('active');tool=btn.dataset.tool;shape='free';document.querySelectorAll('.shape').forEach(b=>b.classList.remove('active'));document.querySelector('.shape[data-shape="free"]').classList.add('active');notify(btn.title)}));
document.querySelectorAll('.shape').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('.shape').forEach(b=>b.classList.remove('active'));btn.classList.add('active');shape=btn.dataset.shape;if(shape!=='free')tool='pencil';notify(btn.title)}));
document.querySelectorAll('[data-color]').forEach(btn=>btn.addEventListener('click',()=>{color=btn.dataset.color;document.querySelectorAll('[data-color]').forEach(b=>b.classList.remove('selected'));btn.classList.add('selected')}));
$('customColor').addEventListener('input',e=>{color=e.target.value;document.querySelectorAll('[data-color]').forEach(b=>b.classList.remove('selected'))});
$('brushSize').addEventListener('input',e=>{size=Number(e.target.value);$('sizeValue').textContent=size+' px'});
document.querySelectorAll('.bg-choice').forEach(btn=>btn.addEventListener('click',()=>{document.querySelectorAll('.bg-choice').forEach(b=>b.classList.remove('selected'));btn.classList.add('selected');const old=canvas.toDataURL();paintBackground();const img=new Image();img.onload=()=>ctx.drawImage(img,0,0);img.src=old}));
$('undoBtn').addEventListener('click',()=>{if(!history.length){notify('Nothing to undo');return}redoStack.push(canvas.toDataURL());restore(history.pop())});
$('redoBtn').addEventListener('click',()=>{if(!redoStack.length){notify('Nothing to redo');return}history.push(canvas.toDataURL());restore(redoStack.pop())});
$('clearBtn').addEventListener('click',()=>{if(confirm('Clear your drawing?')){saveState();paintBackground();notify('Canvas cleared')}});


// تنزيل الرسم كصورة
function downloadCanvas(){const a=document.createElement('a');a.download='my-magic-drawing.png';a.href=canvas.toDataURL('image/png');a.click()}
function galleryItems(){try{return JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]')}catch{return []}}
function saveGallery(data){const items=galleryItems();items.unshift({id:Date.now(),data});localStorage.setItem(STORAGE_KEY,JSON.stringify(items.slice(0,24)))}
$('saveBtn').addEventListener('click',()=>{const data=canvas.toDataURL('image/png');downloadCanvas();saveGallery(data);notify('Drawing saved!')});
$('shareBtn').addEventListener('click',async()=>{canvas.toBlob(async blob=>{const file=new File([blob],'my-magic-drawing.png',{type:'image/png'});try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'My Magic Drawing'});notify('Ready to share!')}else{downloadCanvas();notify('Image downloaded — share it from your files')}}catch(err){if(err.name!=='AbortError')notify('Sharing was cancelled or unavailable')}},'image/png')});

// عرض الرسومات المحفوظة في المعرض
function renderGallery(){const grid=$('galleryGrid');grid.innerHTML='';galleryItems().forEach(item=>{const card=document.createElement('div');card.className='gallery-item';const img=document.createElement('img');img.src=item.data;img.alt='Saved drawing';const dl=document.createElement('button');dl.textContent='Download';dl.onclick=()=>{const a=document.createElement('a');a.href=item.data;a.download='magic-drawing.png';a.click()};card.append(img,dl);grid.append(card)});if(!grid.children.length)grid.textContent='No saved drawings yet.'}
$('galleryBtn').addEventListener('click',()=>{$('galleryModal').classList.remove('hidden');renderGallery()});$('closeGallery').addEventListener('click',()=>$('galleryModal').classList.add('hidden'));
$('clearGallery').addEventListener('click',()=>{if(confirm('Delete all saved drawings?')){localStorage.removeItem(STORAGE_KEY);renderGallery()}});
$('themeToggle').addEventListener('click',()=>setTheme(!document.body.classList.contains('day')));$('modalThemeToggle').addEventListener('click',()=>setTheme(!document.body.classList.contains('day')));
$('languageSelect').addEventListener('change',e=>setLanguage(e.target.value));$('modalLanguage').addEventListener('change',e=>setLanguage(e.target.value));
$('settingsBtn').addEventListener('click',()=>$('settingsModal').classList.remove('hidden'));$('closeSettings').addEventListener('click',()=>$('settingsModal').classList.add('hidden'));
window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z')$('undoBtn').click();if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y')$('redoBtn').click()});
paintBackground();history=[];setLanguage(localStorage.getItem('kidsBoardLanguage')||'en');setTheme(localStorage.getItem('kidsBoardDay')==='1');
