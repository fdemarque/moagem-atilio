// EMERGÊNCIA (01/12/2026): link único para o Atílio.
// https://moagem-atilio.vercel.app/api/abrir
// Fica em /api/ para o service worker não interceptar. Em cada etapa copia o
// que o navegador guarda NESTE endereço, envia para /api/resgate e segue:
//   1) principal, no navegador que abriu o link (ex.: navegador Mi)
//   2) endereço antigo, no Chrome (força a abertura no Chrome)
//   3) principal, no Chrome
const PRINCIPAL = 'moagem-atilio.vercel.app';
const ANTIGO = 'fdemarque-moagem-atilio.vercel.app';

const page = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Moagem Atílio</title>
<style>
body{font-family:system-ui,sans-serif;margin:0;padding:24px;background:#fff;color:#111;font-size:26px;line-height:1.35;text-align:center}
h1{font-size:34px;margin:24px 0}
#msg{font-size:28px;margin:24px 0}
a.botao{display:block;margin:32px auto;padding:36px 16px;font-size:34px;font-weight:700;background:#0a6b2d;color:#fff;border-radius:16px;text-decoration:none}
.ok{color:#0a6b2d;font-weight:700}
small{display:block;color:#555;font-size:18px;margin-top:32px}
</style></head><body>
<h1>Moagem Atílio</h1>
<p id="msg">Aguarde… copiando seus registros.</p>
<div id="acao"></div>
<small id="det"></small>
<script>
(function(){
var PRINCIPAL=${JSON.stringify(PRINCIPAL)}, ANTIGO=${JSON.stringify(ANTIGO)};
var etapa=+(new URLSearchParams(location.search).get('n')||1);
var ua=navigator.userAgent;
var chrome=/Chrome\\//.test(ua) && !/MiuiBrowser|XiaoMi|SamsungBrowser|EdgA|OPR\\/|Firefox|; wv\\)|FBAN|FBAV|Instagram|YaBrowser|UCBrowser|HeyTap|Vivo|OppoBrowser/.test(ua);
var msg=document.getElementById('msg'), acao=document.getElementById('acao'), det=document.getElementById('det');
function texto(t){msg.innerHTML=t;}
function serial(v){
  return new Promise(function(res){
    if(v instanceof Blob){var r=new FileReader();r.onload=function(){res({__blob:v.type,data:r.result})};r.onerror=function(){res(null)};r.readAsDataURL(v);return;}
    if(v instanceof ArrayBuffer||ArrayBuffer.isView(v)){serial(new Blob([v])).then(res);return;}
    if(v instanceof Date){res({__date:v.toISOString()});return;}
    if(Array.isArray(v)){Promise.all(v.map(serial)).then(res);return;}
    if(v&&typeof v==='object'){var ks=Object.keys(v);Promise.all(ks.map(function(k){return serial(v[k])})).then(function(vs){var o={};ks.forEach(function(k,i){o[k]=vs[i]});res(o)});return;}
    res(v);
  });
}
function dumpDb(name){
  return new Promise(function(resolve){
    var rq; try{rq=indexedDB.open(name);}catch(e){resolve({name:name,erro:String(e)});return;}
    rq.onupgradeneeded=function(){try{rq.transaction.abort()}catch(e){}};
    rq.onerror=function(){resolve({name:name,erro:String(rq.error)})};
    rq.onblocked=function(){resolve({name:name,erro:'blocked'})};
    rq.onsuccess=function(){
      var db=rq.result, stores=[].slice.call(db.objectStoreNames), out={name:name,version:db.version,stores:{}};
      if(!stores.length){db.close();resolve(out);return;}
      var tx; try{tx=db.transaction(stores)}catch(e){db.close();resolve(out);return;}
      stores.forEach(function(s){var k=tx.objectStore(s).getAllKeys(),v=tx.objectStore(s).getAll();v.onsuccess=function(){out.stores[s]={keys:k.result,values:v.result}}});
      tx.oncomplete=function(){db.close();resolve(out)};
      tx.onerror=tx.onabort=function(){db.close();resolve(out)};
    };
  });
}
function post(id,parte,body,tent){
  tent=tent||0;
  return fetch('/api/resgate?id='+encodeURIComponent(id)+'&parte='+encodeURIComponent(parte),{method:'POST',headers:{'Content-Type':'text/plain'},body:body,cache:'no-store'})
    .then(function(r){if(!r.ok)throw new Error('http '+r.status)})
    .catch(function(e){if(tent>=5)throw e;return new Promise(function(r){setTimeout(r,2000*(tent+1))}).then(function(){return post(id,parte,body,tent+1)})});
}
function resgatar(){
  var local={}; try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);local[k]=localStorage.getItem(k)}}catch(e){}
  var nomes=(indexedDB.databases?indexedDB.databases().then(function(l){return l.map(function(d){return d.name}).filter(Boolean)}).catch(function(){return[]}):Promise.resolve([]));
  return nomes.then(function(ns){
    if(ns.indexOf('moagem-atilio-local')<0)ns.push('moagem-atilio-local');
    return Promise.all(ns.map(function(n){return dumpDb(n).then(serial)}));
  }).then(function(bancos){
    var db=bancos.filter(function(b){return b.name==='moagem-atilio-local'})[0], st=null;
    try{var d=db.stores.documents;st=d.values[d.keys.indexOf('state')]}catch(e){}
    var movs=(st&&st.payload&&st.payload.movimentacoes)||[], ult='';
    movs.forEach(function(r){if(r.data_movimentacao>ult)ult=r.data_movimentacao});
    var resumo={registros:movs.length,ultimaData:ult,copias:(db&&db.stores&&db.stores.backups)?db.stores.backups.keys.length:0,etapa:etapa,chrome:chrome};
    det.textContent=location.host+' · '+movs.length+' registros'+(ult?' · último '+ult.split('-').reverse().join('/'):'');
    var tudo=JSON.stringify({origem:location.origin,quando:new Date().toISOString(),ua:ua,via:'link-abrir',resumo:resumo,localStorage:local,bancos:bancos});
    var id=new Date().toISOString().replace(/[:.]/g,'-')+'-e'+etapa+'-'+Math.random().toString(36).slice(2,6);
    var P=2500000, total=Math.ceil(tudo.length/P), cadeia=Promise.resolve();
    for(var j=0;j<total;j++)(function(j){cadeia=cadeia.then(function(){return post(id,'completo-'+String(j+1).padStart(3,'0')+'-de-'+String(total).padStart(3,'0'),tudo.slice(j*P,(j+1)*P))})})(j);
    return cadeia;
  });
}
function irChrome(host,n){
  var path='/api/abrir?n='+n;
  var intent='intent://'+host+path+'#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url='+encodeURIComponent('https://'+host+path)+';end';
  texto('Toque no botão verde.');
  acao.innerHTML='<a class="botao" href="'+intent+'">TOQUE AQUI</a>';
  setTimeout(function(){location.href=intent},600);
}
function seguir(){
  if(etapa===1){ if(chrome) location.href='https://'+ANTIGO+'/api/abrir?n=2'; else irChrome(ANTIGO,2); return; }
  if(etapa===2){ if(chrome) location.href='https://'+PRINCIPAL+'/api/abrir?n=3'; else irChrome(ANTIGO,2); return; }
  if(etapa===3 && chrome){
    // 4) principal, no navegador Mi (Xiaomi): última combinação.
    var path='/api/abrir?n=4', fim=encodeURIComponent('https://'+PRINCIPAL+'/api/abrir?n=9');
    var mi='intent://'+PRINCIPAL+path+'#Intent;scheme=https;package=com.mi.globalbrowser;S.browser_fallback_url='+fim+';end';
    texto('Falta só mais um passo. Toque no botão verde.');
    acao.innerHTML='<a class="botao" href="'+mi+'">TOQUE AQUI</a>';
    setTimeout(function(){location.href=mi},600);
    return;
  }
  texto('<span class="ok">Pronto! Seus registros foram enviados.</span><br>Pode fechar.');
}
resgatar().then(seguir).catch(function(e){
  texto('Não consegui enviar. Ligue a internet e toque no botão.');
  acao.innerHTML='<a class="botao" href="'+location.href+'">TENTAR DE NOVO</a>';
  det.textContent=String(e&&e.message||e);
});
})();
</script></body></html>`;

export default function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(page);
}
