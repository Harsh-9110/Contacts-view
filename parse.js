function parseCards(source){
  const result=[];
  let card, logical;
  const unescape=s=>s.replace(/\\([nN,;:\\])/g,(_,ch)=>/n/i.test(ch)?'\n':ch).trim();
  const labels={TEL:'Phone',EMAIL:'Email',ADR:'Address',NOTE:'Notes',URL:'Website',BDAY:'Birthday',NICKNAME:'Nickname',ANNIVERSARY:'Anniversary',IMPP:'Chat',ROLE:'Role','X-SOCIALPROFILE':'Social profile'};
  function property(line){
    const m=line.match(/^((?:[^":]|"[^"]*")*):(.*)$/);
    if(!m)return;
    const params=m[1].split(';'),key=params.shift().toUpperCase().split('.'),type=key.pop(),group=key.join('.');
    let value=m[2].trim();
    if(!value)return;
    if(type==='PHOTO'){
      const data=value.replace(/^data:image\/(?:jpeg|jpg|png|webp|gif);base64,/i,'').replace(/\s/g,'');
      const mime=data.startsWith('/9j/')?'jpeg':data.startsWith('iVBOR')?'png':data.startsWith('UklGR')?'webp':data.startsWith('R0lGOD')?'gif':'';
      if(mime && /^[a-zA-Z0-9+/]+=*$/.test(data))card.photo='data:image/'+mime+';base64,'+data;
      return;
    }
    if(/QUOTED-PRINTABLE/i.test(m[1])){
      const charset=m[1].match(/CHARSET="?([^;"]+)/i)?.[1]||'utf-8';
      let decoder;
      try{decoder=new TextDecoder(charset)}catch{decoder=new TextDecoder()}
      value=value.replace(/(?:=[\da-f]{2})+/ig,chunk=>decoder.decode(Uint8Array.from(chunk.split('=').slice(1),n=>parseInt(n,16))));
    }
    const parts=value.split(/(?<!\\);/).map(unescape);
    let v=unescape(value);
    if(type==='FN')card.name=v;
    else if(type==='N')card.fallback=[parts[3],parts[1],parts[2],parts[0],parts[4]].filter(Boolean).join(' ');
    else if(type==='ORG')card.org=parts.filter(Boolean).join(' · ');
    else if(type==='TITLE')card.job=v;
    else if(type==='X-ABLABEL' && group)card.labels[group]=v.replace(/^_\$!<|>!\$_$/g,'');
    else if(Object.hasOwn(labels,type)){
      const tags=params.flatMap(x=>x.replace(/^type=/i,'').replace(/"/g,'').toLowerCase().split(','));
      const tag=['fax','cell','mobile','work','home','main','pager','other'].find(x=>tags.includes(x));
      let label=labels[type];
      if(tag && ['TEL','EMAIL','ADR'].includes(type)){
        const location=tag==='cell'?'Mobile':tag[0].toUpperCase()+tag.slice(1);
        label=location+((type==='TEL'&&!['work','home','other'].includes(tag))?'':' '+label.toLowerCase());
      }
      if(type==='TEL')v=v.replace(/^tel:/i,'');
      if(type==='EMAIL')v=v.replace(/^mailto:/i,'');
      if(type==='ADR')v=parts.filter(Boolean).join(', ');
      if(v)card.fields.push({type,label,group,v});
    }
  }
  for(const line of source.replace(/^\uFEFF/,'').split(/\r\n?|\n/)){
    if(/^BEGIN:VCARD\s*$/i.test(line)){card={fields:[],labels:Object.create(null)};logical='';continue}
    if(!card)continue;
    const end=/^END:VCARD\s*$/i.test(line);
    if(!end && logical){
      if(logical.endsWith('=') && /^[^:]*QUOTED-PRINTABLE/i.test(logical)){
        logical=logical.slice(0,-1)+line.replace(/^[ \t]/,'');continue;
      }
      if(/^[ \t]/.test(line)){logical+=line.slice(1);continue}
      if(/^(?:\w+\.)?PHOTO[;:]/i.test(logical)&&/^[a-zA-Z0-9+/=]+$/.test(line)){logical+=line;continue}
    }
    if(logical)property(logical);
    logical=line;
    if(!end)continue;
    if(card.name||card.fallback||card.org||card.job||card.fields.length||card.photo){
      const rank={TEL:1,EMAIL:2,ADR:3};
      card.fields.sort((a,b)=>(rank[a.type]||4)-(rank[b.type]||4));
      for(const f of card.fields)f.label=card.labels[f.group]||f.label;
      card.name=card.name||card.fallback||card.org||card.fields.find(f=>['TEL','EMAIL'].includes(f.type))?.v||'Unnamed contact';
      result.push(card);
    }
    card=null;
  }
  return result;
}
