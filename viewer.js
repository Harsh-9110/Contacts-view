'use strict';
const $=id=>document.getElementById(id), main=document.querySelector('main'), book=$('book'), list=$('list'), query=$('query');
let all=[],filtered=[],selected,shown=0,serial=0,timer;
function el(tag,cls='',value=''){
  const n=document.createElement(tag);n.className=cls;n.textContent=value;return n;
}
function icon(type){
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),use=document.createElementNS(svg.namespaceURI,'use');
  svg.setAttribute('class','icon');use.setAttribute('href','#'+type);svg.append(use);return svg;
}
function avatar(c){
  const words=c.name.split(/\s+/),initials=[...words[0]][0]+(words.length>1?[...words.at(-1)][0]:'');
  const fallback=el('span','avatar c'+(c.id%4),initials.toUpperCase());
  fallback.setAttribute('aria-hidden','true');
  if(!c.photo)return fallback;
  const img=el('img','avatar');img.alt='';img.onerror=()=>img.replaceWith(fallback);img.src=c.photo;return img;
}
function toast(msg){
  clearTimeout(timer);$('toast').textContent=msg;$('toast').hidden=false;
  timer=setTimeout(()=>$('toast').hidden=true,1900);
}
function report(msg=''){$('message').textContent=msg;$('message').hidden=!msg}
function select(c,show=false){
  selected=c;
  list.querySelector('[aria-current=true]')?.removeAttribute('aria-current');
  const info=$('info');info.replaceChildren();
  $('details').scrollTop=0;
  if(!c){info.append(el('p','empty','No matching contacts'));return}
  $('person-'+c.id)?.setAttribute('aria-current','true');
  const head=el('div','profile');head.append(avatar(c),el('h2','',c.name));
  const sub=[c.job,c.org!==c.name?c.org:null].filter(Boolean).join(' · ');
  if(sub)head.append(el('p','',sub));
  info.append(head);
  for(const {label,v,type} of c.fields){
    const row=el('div','field'),box=el('div'),value=el('span','',v);
    box.append(el('small','',label),value);
    const b=el('button','quiet');b.title='Copy '+label;b.setAttribute('aria-label',b.title);b.append(icon('copy'));
    b.onclick=async()=>{
      try{await navigator.clipboard.writeText(v);toast('Copied')}
      catch{const range=document.createRange();range.selectNodeContents(value);const s=getSelection();s.removeAllRanges();s.addRange(range);toast('Text selected. Use Copy.')}
    };
    row.append(icon(({TEL:'phone',EMAIL:'mail',ADR:'pin'})[type]||'note'),box,b);info.append(row);
  }
  if(!c.fields.length)info.append(el('p','empty','No other details in this vCard.'));
  if(show){book.classList.add('view');if($('back').offsetWidth)$('back').focus()}
}
function more(){
  const fragment=document.createDocumentFragment();
  for(const c of filtered.slice(shown,shown+75)){
    const btn=el('button','person'),box=el('span','trim');
    btn.id='person-'+c.id;
    box.append(el('span','trim',c.name));
    const desc=c.fields.find(f=>['TEL','EMAIL'].includes(f.type)&&f.v!==c.name)?.v||c.org||c.job;
    if(desc&&desc!==c.name)box.append(el('span','sub trim',desc));
    btn.append(avatar(c),box);btn.onclick=()=>select(c,true);fragment.append(btn);shown++;
  }
  list.append(fragment);
}
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function search(){
  const q=norm(query.value.trim()),digits=/^[\d +().-]+$/.test(q)?q.replace(/\D/g,''):'';
  filtered=q?all.filter(c=>c.text.includes(q)||(digits&&c.phones.some(n=>n.includes(digits)))):all;
  $('count').textContent=(q?filtered.length+' of ':'')+all.length+(all.length===1?' contact':' contacts');
  shown=0;list.replaceChildren();list.scrollTop=0;more();
  if(!filtered.length)list.append(el('p','empty','No results. Try another search.'));
  select(filtered[0]);
}
function display(cards,name){
  all=cards.sort((a,b)=>a.name.localeCompare(b.name));
  all.forEach((c,id)=>{
    c.id=id;c.text=norm([c.name,c.job,c.org,...c.fields.map(f=>f.v)].join(' '));
    c.phones=c.fields.filter(f=>f.type==='TEL').map(f=>f.v.replace(/\D/g,''));
  });
  const loaded=!!all.length;
  $('source').textContent=name;$('source').title=name;query.value='';
  main.classList.toggle('loaded',loaded);$('start').hidden=$('help').hidden=loaded;book.hidden=$('tools').hidden=!loaded;
  book.classList.remove('view');report();search();
  if(all.length===1)book.classList.add('view');
}
async function openFiles(files){
  if(!files.length)return;
  const ticket=++serial,cards=[];
  let bad=0;
  for(const file of files){
    if(ticket!==serial)return;
    try{
      const bytes=new Uint8Array(await file.arrayBuffer());
      const enc=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8';
      const entries=parseCards(new TextDecoder(enc).decode(bytes));
      if(!entries.length)bad++;
      for(const c of entries)cards.push(c);
    }catch{bad++}
  }
  if(ticket!==serial)return;
  if(!cards.length)return report('No readable contacts found. Choose a vCard (.vcf) file.');
  display(cards,files.length===1?files[0].name:files.length+' files');
  if(bad)report('Some files contained no readable contacts.');
}
$('file').onchange=e=>{openFiles([...e.target.files]);e.target.value=''};
$('drop').onclick=$('open').onclick=()=>$('file').click();
$('clear').onclick=()=>{serial++;display([],'');$('drop').focus()};
$('help').onclick=()=>document.querySelector('dialog').showModal();
$('dismiss').onclick=()=>document.querySelector('dialog').close();
$('back').onclick=()=>{book.classList.remove('view');list.querySelector('[aria-current=true]')?.focus()};
query.oninput=search;
list.onscroll=()=>{if(shown<filtered.length&&list.scrollTop+list.clientHeight>=list.scrollHeight-250)more()};
document.ondragover=e=>{e.preventDefault();$('drop').classList.add('active')};
document.ondragleave=e=>{if(!e.relatedTarget)$('drop').classList.remove('active')};
document.ondrop=e=>{e.preventDefault();$('drop').classList.remove('active');openFiles([...e.dataTransfer.files])};
$('sample').onclick=()=>{
  serial++;
  display(parseCards([
    ['Anika Rao','+1 202 555 0148','anika@example.com','Orchid Studio','Designer','Portland'],
    ['Ben Park','+1 202 555 0156','ben@example.com','Northwind','Engineer','Seattle'],
    ['Elena García','+1 202 555 0167','elena@example.com','Maple Press','Editor','Chicago'],
    ['Kabir Singh','+1 202 555 0182','kabir@example.com','Orchid Studio','Photographer','Austin'],
    ['Maya Lee','+1 202 555 0188','maya@example.com','Maple Press','Writer','Boston']
  ].map(([name,phone,email,org,role,city])=>['BEGIN:VCARD','VERSION:3.0','FN:'+name,'TEL;TYPE=CELL:'+phone,'EMAIL;TYPE=WORK:'+email,'ORG:'+org,'TITLE:'+role,'ADR;TYPE=WORK:;;;'+city+';;;United States','END:VCARD'].join('\n')).join('\n')),'Sample contacts')
};
