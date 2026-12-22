/* GL - 独立咕噜4K JS Spider
 * Port of the 4K CMS layer from 4K专区_默影视版.py.
 * Runtime adapters: global req(url, options), request(url, options), or fetch().
 */
'use strict';
const CMS_HOSTS=['http://fkcms.lyyytv.cn','http://cms.lyyytv.cn'];
const PARSE_HOSTS=['4kzj.lyyytv.cn','yjy.lyyytv.cn','fys.lyyytv.cn'];
const COMBOS=[[0,10],[1,12],[0,9],[1,9],[2,16],[0,8]];
const PREFIX='k4:', DROP_WORDS=['无损音乐','音乐','专辑','MV'];
const API_HEADERS={'User-Agent':'okhttp/4.12.0','Accept-Encoding':'identity'};
const PLAY_HEADERS={'User-Agent':'Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36','Accept':'*/*'};
let classCache={at:0,value:[]}, playCache=new Map(), detailCache=new Map();
const enc=v=>encodeURIComponent(String(v==null?'':v));
const txt=v=>String(v==null?'':v).trim();
const parseJson=v=>{try{return typeof v==='string'?JSON.parse(v):v}catch(_){return null}};
const unwrap=o=>{let x=o;for(let i=0;i<4&&x&&typeof x==='object'&&!Array.isArray(x);i++){if(x.data&&typeof x.data==='object')x=x.data;else if(x.result&&typeof x.result==='object')x=x.result;else if(x.response&&typeof x.response==='object')x=x.response;else break;}return x;};
const getList=o=>{const roots=[o,unwrap(o),o&&o.data,o&&o.result,o&&o.response];for(const x of roots){if(Array.isArray(x))return x;if(x&&typeof x==='object'){for(const k of ['list','vod_list','videos','items','rows'])if(Array.isArray(x[k]))return x[k];}}return [];};
const pageMeta=(d,page,limit,fallback)=>{const roots=[d,unwrap(d),d&&d.data,d&&d.pagination,d&&d.page];let x={};for(const r of roots)if(r&&typeof r==='object'&&!Array.isArray(r))x=Object.assign(x,r);const total=parseInt(x.total||x.total_count||x.count,10)||0,pages=parseInt(x.pagecount||x.page_count||x.last_page||x.total_pages,10)||0;return {page,pagecount:pages||(total?Math.max(1,Math.ceil(total/limit)):(fallback||1)),limit:parseInt(x.limit||x.page_size||x.per_page,10)||limit,total};};
const uniqueEpisodes=eps=>{const seen=new Set();return eps.filter(e=>{const k=txt(e).toLowerCase();if(!k||seen.has(k))return false;seen.add(k);return true})};
const uniqueGroups=groups=>{const seen=new Set();return groups.filter(g=>{if(!g||!Array.isArray(g.episodes))return false;g.episodes=uniqueEpisodes(g.episodes);const k=txt(g.name).toLowerCase()+'|'+g.episodes.join('|');if(!g.episodes.length||seen.has(k))return false;seen.add(k);return true})};
async function http(url,options){
 options=options||{}; const headers=Object.assign({},options.headers||{}), timeout=options.timeout||12000;
 if(typeof globalThis.req==='function'){
  const r=await globalThis.req(url,{method:options.method||'GET',headers,body:options.body,timeout});
  const b=r&&(r.content!=null?r.content:r.body!=null?r.body:r.data);
  return {status:Number(r&&(r.statusCode||r.status)||200),text:typeof b==='string'?b:JSON.stringify(b==null?'':b),json:()=>parseJson(b)};
 }
 if(typeof globalThis.request==='function'){
  const r=await globalThis.request(url,{method:options.method||'GET',headers,body:options.body,timeout});
  const b=r&&(r.content!=null?r.content:r.body!=null?r.body:r.data);
  return {status:Number(r&&(r.statusCode||r.status)||200),text:typeof b==='string'?b:JSON.stringify(b==null?'':b),json:()=>parseJson(b)};
 }
 if(typeof fetch==='function'){
  const ctl=typeof AbortController!=='undefined'?new AbortController():null;
  const timer=ctl?setTimeout(()=>ctl.abort(),timeout):null;
  try{const r=await fetch(url,{method:options.method||'GET',headers,body:options.body,signal:ctl?ctl.signal:undefined});const b=await r.text();return {status:r.status,text:b,json:()=>parseJson(b)}}
  finally{if(timer)clearTimeout(timer)}
 }
 throw new Error('当前JS运行环境没有 req/request/fetch 网络接口');
}
async function api(path,params){
 const q=Object.keys(params||{}).map(k=>enc(k)+'='+enc(params[k])).join('&');
 for(const host of CMS_HOSTS){try{
  const r=await http(host+'/api.php/app/'+path+(q?'?'+q:''),{headers:API_HEADERS,timeout:12000});
  if(r.status!==200)continue; const d=r.json();
  if(!d||typeof d!=='object'||Array.isArray(d))continue;
  if(d.code!=null&&!['1','200'].includes(String(d.code)))continue; return d;
 }catch(_){}}
 return {};
}
async function classes(){
 if(classCache.value.length&&Date.now()-classCache.at<21600000)return classCache.value;
 const d=await api('nav',{token:''}),out=[],seen=new Set();
 for(const it of getList(d)){const id=txt(it.type_id||it.typeId||it.id),name=txt(it.type_name||it.typeName||it.name);
  if(!id||!name||seen.has(id)||DROP_WORDS.some(w=>name.includes(w)))continue;
  seen.add(id);out.push({type_id:'k4_'+id,type_name:name});if(out.length>=30)break;
 }
 classCache={at:Date.now(),value:out.length?out:[{type_id:'k4_1',type_name:'最新电影'}]};return classCache.value;
}
function vodItem(it){const id=txt(it.vod_id||it.id||it.video_id);return Object.assign({},it,{vod_id:id.startsWith(PREFIX)?id:PREFIX+id,vod_name:txt(it.vod_name||it.name||it.title),vod_pic:txt(it.vod_pic||it.pic||it.cover),vod_remarks:txt(it.vod_remarks||it.remarks||it.year||it.state)})}
const pageNumber=v=>{const n=parseInt(v,10);return Number.isFinite(n)&&n>0?n:1};
function is4k(url){try{const h=new URL(url).hostname.toLowerCase();return /^(?:ym4kjx|hd4kjx|sd4kjx|mm4kjx|mv4kjx|vk4kjx)\.lyyyt(?:v|w)\.cn$/.test(h)||/(?:^|\.)(?:cmecloud\.cn|pan\.wo\.cn|telecomjs\.com|189\.cn|yuntong\.pan|wo\.cn)$/.test(h)}catch(_){return false}}
function b64(s){if(typeof atob==='function')return Uint8Array.from(atob(s),c=>c.charCodeAt(0));if(typeof Buffer!=='undefined')return new Uint8Array(Buffer.from(s,'base64'));throw Error('Base64 unsupported')}
async function decodeResolve(body){
 let s=txt(body);if(!s)return '';
 if(s[0]==='{'){const o=parseJson(s);s=txt(o&&(o.url||o.playUrl))}
 if(!/^https?:\/\//i.test(s))return '';
 const pre='https://baidu.con/';if(!s.startsWith(pre))return s;
 const rest=s.slice(pre.length);if(rest.length<=16||!globalThis.crypto||!crypto.subtle)return '';
 try{
  const key=new TextEncoder().encode(rest.slice(0,16));
  let encoded=rest.slice(16).replace(/\s/g,'').replace(/-/g,'+').replace(/_/g,'/');encoded+='='.repeat((4-encoded.length%4)%4);const cipher=b64(encoded);
  const k=await crypto.subtle.importKey('raw',key,{name:'AES-CBC'},false,['decrypt']);
  const plain=await crypto.subtle.decrypt({name:'AES-CBC',iv:key},k,cipher);
  // WebCrypto AES-CBC removes PKCS#7 padding automatically.
  const result=new TextDecoder().decode(new Uint8Array(plain)).trim();
  return /^https?:\/\//i.test(result)?result:'';
 }catch(_){return ''}
}
async function resolve4k(raw){
 raw=txt(raw).replace(/(lyyyt(?:v|w)\.cn\/d\/file\/)[0-9a-f]{0,32}([0-9a-f]{32})(?=\/|$|\?)/i,'$1$2');
 for(const [hi,pid] of COMBOS){const url='http://'+PARSE_HOSTS[hi]+'/api/index?appid=10001&videoUrl='+enc(raw)+'&parsesId='+pid;
  for(let n=0;n<2;n++){try{if(n)await new Promise(r=>setTimeout(r,300));const r=await http(url,{headers:API_HEADERS,timeout:25000});if(r.status!==200)continue;const got=await decodeResolve(r.text);if(got)return got}catch(_){}}
 }return '';
}
async function meta(vid){
 const d=await api('video_detail',{id:txt(vid)}),root=unwrap(d),item=d&&(root.vod||root.video||root.detail||root);
 if(!item||typeof item!=='object')return {vod:null,groups:[]};
 const vod=Object.assign({},item);delete vod.vod_url_with_player;let sources=[];
 if(Array.isArray(item.vod_url_with_player))sources=item.vod_url_with_player.filter(p=>p&&(p.url||p.play_url||p.value)).map(p=>[txt(p.name||p.code||p.from),String(p.url||p.play_url||p.value)]);
 if(!sources.length){const fs=txt(vod.vod_play_from).split('$$$'),gs=txt(vod.vod_play_url).split('$$$');sources=gs.map((g,i)=>[fs[i]||('线路'+(i+1)),g])}
 const groups=[];
 for(const [label,group] of sources){const pairs=txt(group).split(/[#\r\n]+/).map(txt).filter(p=>p.includes('$')),eps=[];
  for(const p of pairs){const i=p.indexOf('$'),name=p.slice(0,i).trim(),url=p.slice(i+1).trim();if(url&&is4k(url))eps.push(name+'$'+PREFIX+url)}
  if(!eps.length||(pairs.length>1&&eps.length===1))continue;
  let name=label.replace(/[$#]/g,' ').trim()||'高码云';if(!/4k/i.test(name))name='4K·'+name;
  groups.push({name,episodes:uniqueEpisodes(eps)});if(groups.length>=4)break;
 }
 return {vod,groups};
}
const panNameNorm=s=>txt(s).replace(/[\[（(【].*?[\]）)】]/g,'').replace(/[^\w\u4e00-\u9fa5]/g,'').toLowerCase();
function panNameLike(a,b){const x=panNameNorm(a),y=panNameNorm(b);if(!x||!y)return false;if(x===y||x.includes(y)||y.includes(x))return true;let prev=Array.from({length:y.length+1},(_,i)=>i);for(let i=1;i<=x.length;i++){const cur=[i];for(let j=1;j<=y.length;j++)cur[j]=Math.min(cur[j-1]+1,prev[j]+1,prev[j-1]+(x[i-1]===y[j-1]?0:1));prev=cur;}return 1-prev[y.length]/Math.max(x.length,y.length)>.62;}
function panEpisodes(value){if(Array.isArray(value))return value.map(e=>{if(typeof e==='string')return txt(e);if(e&&typeof e==='object'){const u=txt(e.url||e.play_url||e.link||e.vod_id),n=txt(e.name||e.title||e.episode||'播放');return u?n+'
 const raw=txt(id).replace(/^k4:/,''),hit=detailCache.get(raw);
 if(hit&&Date.now()-hit.at<300000)return {list:[Object.assign({},hit.vod)]};
 const m=await meta(raw);if(!m.vod)return {list:[]};
 const v=Object.assign({},m.vod);let groups=m.groups.slice();
 if(typeof globalThis.GL_PAN_SEARCH==='function'){
  try{const extra=await globalThis.GL_PAN_SEARCH(txt(v.vod_name),{limit:3,budget:4500});if(Array.isArray(extra))groups=groups.concat(extra.filter(g=>g&&g.name&&Array.isArray(g.episodes)).map(g=>({name:txt(g.name),episodes:g.episodes.map(txt).filter(e=>e.includes('$')&&!e.endsWith('$none'))})));}catch(_){}
 }
 groups=uniqueGroups(groups);
 v.vod_play_from=groups.map(g=>g.name).join('$$$');
 v.vod_play_url=groups.map(g=>g.episodes.join('#')).join('$$$');
 if(!groups.length)v.vod_content=(txt(v.vod_content)+'\\n⚠ 当前片源没有筛选出可用播放线路；分类结果不代表已有可播放地址。').trim();
 detailCache.set(raw,{at:Date.now(),vod:v});if(detailCache.size>80)detailCache.delete(detailCache.keys().next().value);
 return {list:[v]};
}
async function play(id){
 let raw=txt(id);if(raw.startsWith(PREFIX))raw=raw.slice(PREFIX.length);
 if(!/^https?:\/\//i.test(raw))return {parse:0,url:'',header:PLAY_HEADERS};
 const hit=playCache.get(raw);if(hit&&Date.now()-hit.at<300000)return {parse:0,url:hit.url,header:PLAY_HEADERS};
 let host='';try{host=new URL(raw).hostname}catch(_){}
 let url=/(?:^|\.)(?:cmecloud\.cn|pan\.wo\.cn|telecomjs\.com|189\.cn|yuntong\.pan|wo\.cn)$/i.test(host)?raw:await resolve4k(raw);
 if(url){playCache.set(raw,{at:Date.now(),url});if(playCache.size>200)playCache.delete(playCache.keys().next().value)}
 return {parse:0,url:url||'',header:PLAY_HEADERS};
}
async function homeContent(){return {class:await classes(),filters:{}}}
async function homeVideoContent(){const d=await api('video',{tid:'1',pg:'1',limit:'30'});return Object.assign({list:getList(d).filter(x=>x&&typeof x==='object').map(vodItem)},pageMeta(d,1,30,1))}
async function categoryContent(tid,pg){const id=txt(tid).replace(/^k4_/,'')||'1',page=pageNumber(pg),d=await api('video',{tid:id,pg:String(page),limit:'18'});return Object.assign({list:getList(d).filter(x=>x&&typeof x==='object').map(vodItem)},pageMeta(d,page,18,1))}
async function searchContent(wd,quick,pg){const page=pageNumber(pg),d=await api('search',{text:txt(wd),pg:String(page)}),list=getList(d).filter(x=>x&&typeof x==='object').map(vodItem);
 if(typeof globalThis.GL_PAN_SEARCH_LIST==='function'){try{const extra=await globalThis.GL_PAN_SEARCH_LIST(txt(wd),{page,limit:18}),rows=Array.isArray(extra)?extra:getList(extra);list.push(...rows.filter(x=>x&&(x.vod_id||x.id)).map(x=>({vod_id:'pan:'+txt(x.vod_id||x.id),vod_name:txt(x.vod_name||x.title||x.name),vod_pic:txt(x.vod_pic||x.pic||x.cover),vod_remarks:txt(x.vod_remarks||x.remarks||x.year)})));}catch(_){}}
 const seen=new Set(),merged=list.filter(x=>{const k=(x.vod_name+'|'+x.vod_id).toLowerCase();if(seen.has(k))return false;seen.add(k);return true});
 return Object.assign({list:merged},pageMeta(d,page,18,1))}
async function init(ext){classCache={at:0,value:[]};playCache.clear();detailCache.clear()}
async function home(filter){return homeContent(filter)}
async function category(tid,pg,filter,extend){return categoryContent(tid,pg)}
async function search(wd,quick,pg){return searchContent(wd,quick,pg)}
async function lazy(flag,id){return play(id)}
async function proxy(params){return [200,'text/plain','text/plain',{},'']}
const spider={init,home,homeContent,homeVideoContent,category,categoryContent,detail,search,searchContent,play,lazy,proxy,getName:()=> '4K专区',
 async diagnose(){const result={runtime:{req:typeof globalThis.req,request:typeof globalThis.request,fetch:typeof fetch},cms:[],classCount:0};for(const host of CMS_HOSTS){try{const q=await http(host+'/api.php/app/nav?token=',{headers:API_HEADERS,timeout:8000});result.cms.push({host,status:q.status,valid:!!q.json()});}catch(e){result.cms.push({host,error:String(e)})}}try{result.classCount=(await classes()).length}catch(e){result.classError=String(e)}return result;}
};
if(typeof module!=='undefined'&&module.exports)module.exports=spider;
if(typeof globalThis!=='undefined')globalThis.GL_GULU4K=spider;
+u:'';}return '';}).filter(Boolean);return txt(value).split(/[#\r\n]+/).map(txt).filter(Boolean);}
function normalizePanGroups(input){const rows=Array.isArray(input)?input:(input&&Array.isArray(input.groups)?input.groups:[]),out=[];for(const g of rows){if(!g)continue;const name=txt(g.name||g.label||g.source||g.vod_play_from||'网盘线路'),raw=g.episodes||g.eps||g.urls||g.vod_play_url||[],eps=uniqueEpisodes(panEpisodes(raw).map(e=>{const i=e.indexOf('
 const raw=txt(id).replace(/^k4:/,''),hit=detailCache.get(raw);
 if(hit&&Date.now()-hit.at<300000)return {list:[Object.assign({},hit.vod)]};
 const m=await meta(raw);if(!m.vod)return {list:[]};
 const v=Object.assign({},m.vod);let groups=m.groups.slice();
 if(typeof globalThis.GL_PAN_SEARCH==='function'){
  try{const extra=await globalThis.GL_PAN_SEARCH(txt(v.vod_name),{limit:3,budget:4500});if(Array.isArray(extra))groups=groups.concat(extra.filter(g=>g&&g.name&&Array.isArray(g.episodes)).map(g=>({name:txt(g.name),episodes:g.episodes.map(txt).filter(e=>e.includes('$')&&!e.endsWith('$none'))})));}catch(_){}
 }
 groups=uniqueGroups(groups);
 v.vod_play_from=groups.map(g=>g.name).join('$$$');
 v.vod_play_url=groups.map(g=>g.episodes.join('#')).join('$$$');
 if(!groups.length)v.vod_content=(txt(v.vod_content)+'\\n⚠ 当前片源没有筛选出可用播放线路；分类结果不代表已有可播放地址。').trim();
 detailCache.set(raw,{at:Date.now(),vod:v});if(detailCache.size>80)detailCache.delete(detailCache.keys().next().value);
 return {list:[v]};
}
async function play(id){
 let raw=txt(id);if(raw.startsWith(PREFIX))raw=raw.slice(PREFIX.length);
 if(!/^https?:\/\//i.test(raw))return {parse:0,url:'',header:PLAY_HEADERS};
 const hit=playCache.get(raw);if(hit&&Date.now()-hit.at<300000)return {parse:0,url:hit.url,header:PLAY_HEADERS};
 let host='';try{host=new URL(raw).hostname}catch(_){}
 let url=/(?:^|\.)(?:cmecloud\.cn|pan\.wo\.cn|telecomjs\.com|189\.cn|yuntong\.pan|wo\.cn)$/i.test(host)?raw:await resolve4k(raw);
 if(url){playCache.set(raw,{at:Date.now(),url});if(playCache.size>200)playCache.delete(playCache.keys().next().value)}
 return {parse:0,url:url||'',header:PLAY_HEADERS};
}
async function homeContent(){return {class:await classes(),filters:{}}}
async function homeVideoContent(){const d=await api('video',{tid:'1',pg:'1',limit:'30'});return Object.assign({list:getList(d).filter(x=>x&&typeof x==='object').map(vodItem)},pageMeta(d,1,30,1))}
async function categoryContent(tid,pg){const id=txt(tid).replace(/^k4_/,'')||'1',page=pageNumber(pg),d=await api('video',{tid:id,pg:String(page),limit:'18'});return Object.assign({list:getList(d).filter(x=>x&&typeof x==='object').map(vodItem)},pageMeta(d,page,18,1))}
async function searchContent(wd,quick,pg){const page=pageNumber(pg),d=await api('search',{text:txt(wd),pg:String(page)}),list=getList(d).filter(x=>x&&typeof x==='object').map(vodItem);
 if(typeof globalThis.GL_PAN_SEARCH_LIST==='function'){try{const extra=await globalThis.GL_PAN_SEARCH_LIST(txt(wd),{page,limit:18});if(Array.isArray(extra))list.push(...extra.filter(x=>x&&x.vod_id).map(x=>({vod_id:'pan:'+txt(x.vod_id),vod_name:txt(x.vod_name),vod_pic:txt(x.vod_pic),vod_remarks:txt(x.vod_remarks)})));}catch(_){}}
 const seen=new Set(),merged=list.filter(x=>{const k=(x.vod_name+'|'+x.vod_id).toLowerCase();if(seen.has(k))return false;seen.add(k);return true});
 return Object.assign({list:merged},pageMeta(d,page,18,1))}
async function init(ext){classCache={at:0,value:[]};playCache.clear();detailCache.clear()}
async function home(filter){return homeContent(filter)}
async function category(tid,pg,filter,extend){return categoryContent(tid,pg)}
async function search(wd,quick,pg){return searchContent(wd,quick,pg)}
async function lazy(flag,id){return play(id)}
async function proxy(params){return [200,'text/plain','text/plain',{},'']}
const spider={init,home,homeContent,homeVideoContent,category,categoryContent,detail,search,searchContent,play,lazy,proxy,getName:()=> '4K专区',
 async diagnose(){const result={runtime:{req:typeof globalThis.req,request:typeof globalThis.request,fetch:typeof fetch},cms:[],classCount:0};for(const host of CMS_HOSTS){try{const q=await http(host+'/api.php/app/nav?token=',{headers:API_HEADERS,timeout:8000});result.cms.push({host,status:q.status,valid:!!q.json()});}catch(e){result.cms.push({host,error:String(e)})}}try{result.classCount=(await classes()).length}catch(e){result.classError=String(e)}return result;}
};
if(typeof module!=='undefined'&&module.exports)module.exports=spider;
if(typeof globalThis!=='undefined')globalThis.GL_GULU4K=spider;
);if(i<0)return '';const n=e.slice(0,i).trim()||'播放',u=e.slice(i+1).trim();return /^https?:\/\//i.test(u)&&!/\$none$/i.test(u)?n+'
 const raw=txt(id).replace(/^k4:/,''),hit=detailCache.get(raw);
 if(hit&&Date.now()-hit.at<300000)return {list:[Object.assign({},hit.vod)]};
 const m=await meta(raw);if(!m.vod)return {list:[]};
 const v=Object.assign({},m.vod);let groups=m.groups.slice();
 if(typeof globalThis.GL_PAN_SEARCH==='function'){
  try{const extra=await globalThis.GL_PAN_SEARCH(txt(v.vod_name),{limit:3,budget:4500});if(Array.isArray(extra))groups=groups.concat(extra.filter(g=>g&&g.name&&Array.isArray(g.episodes)).map(g=>({name:txt(g.name),episodes:g.episodes.map(txt).filter(e=>e.includes('$')&&!e.endsWith('$none'))})));}catch(_){}
 }
 groups=uniqueGroups(groups);
 v.vod_play_from=groups.map(g=>g.name).join('$$$');
 v.vod_play_url=groups.map(g=>g.episodes.join('#')).join('$$$');
 if(!groups.length)v.vod_content=(txt(v.vod_content)+'\\n⚠ 当前片源没有筛选出可用播放线路；分类结果不代表已有可播放地址。').trim();
 detailCache.set(raw,{at:Date.now(),vod:v});if(detailCache.size>80)detailCache.delete(detailCache.keys().next().value);
 return {list:[v]};
}
async function play(id){
 let raw=txt(id);if(raw.startsWith(PREFIX))raw=raw.slice(PREFIX.length);
 if(!/^https?:\/\//i.test(raw))return {parse:0,url:'',header:PLAY_HEADERS};
 const hit=playCache.get(raw);if(hit&&Date.now()-hit.at<300000)return {parse:0,url:hit.url,header:PLAY_HEADERS};
 let host='';try{host=new URL(raw).hostname}catch(_){}
 let url=/(?:^|\.)(?:cmecloud\.cn|pan\.wo\.cn|telecomjs\.com|189\.cn|yuntong\.pan|wo\.cn)$/i.test(host)?raw:await resolve4k(raw);
 if(url){playCache.set(raw,{at:Date.now(),url});if(playCache.size>200)playCache.delete(playCache.keys().next().value)}
 return {parse:0,url:url||'',header:PLAY_HEADERS};
}
async function homeContent(){return {class:await classes(),filters:{}}}
async function homeVideoContent(){const d=await api('video',{tid:'1',pg:'1',limit:'30'});return Object.assign({list:getList(d).filter(x=>x&&typeof x==='object').map(vodItem)},pageMeta(d,1,30,1))}
async function categoryContent(tid,pg){const id=txt(tid).replace(/^k4_/,'')||'1',page=pageNumber(pg),d=await api('video',{tid:id,pg:String(page),limit:'18'});return Object.assign({list:getList(d).filter(x=>x&&typeof x==='object').map(vodItem)},pageMeta(d,page,18,1))}
async function searchContent(wd,quick,pg){const page=pageNumber(pg),d=await api('search',{text:txt(wd),pg:String(page)}),list=getList(d).filter(x=>x&&typeof x==='object').map(vodItem);
 if(typeof globalThis.GL_PAN_SEARCH_LIST==='function'){try{const extra=await globalThis.GL_PAN_SEARCH_LIST(txt(wd),{page,limit:18});if(Array.isArray(extra))list.push(...extra.filter(x=>x&&x.vod_id).map(x=>({vod_id:'pan:'+txt(x.vod_id),vod_name:txt(x.vod_name),vod_pic:txt(x.vod_pic),vod_remarks:txt(x.vod_remarks)})));}catch(_){}}
 const seen=new Set(),merged=list.filter(x=>{const k=(x.vod_name+'|'+x.vod_id).toLowerCase();if(seen.has(k))return false;seen.add(k);return true});
 return Object.assign({list:merged},pageMeta(d,page,18,1))}
async function init(ext){classCache={at:0,value:[]};playCache.clear();detailCache.clear()}
async function home(filter){return homeContent(filter)}
async function category(tid,pg,filter,extend){return categoryContent(tid,pg)}
async function search(wd,quick,pg){return searchContent(wd,quick,pg)}
async function lazy(flag,id){return play(id)}
async function proxy(params){return [200,'text/plain','text/plain',{},'']}
const spider={init,home,homeContent,homeVideoContent,category,categoryContent,detail,search,searchContent,play,lazy,proxy,getName:()=> '4K专区',
 async diagnose(){const result={runtime:{req:typeof globalThis.req,request:typeof globalThis.request,fetch:typeof fetch},cms:[],classCount:0};for(const host of CMS_HOSTS){try{const q=await http(host+'/api.php/app/nav?token=',{headers:API_HEADERS,timeout:8000});result.cms.push({host,status:q.status,valid:!!q.json()});}catch(e){result.cms.push({host,error:String(e)})}}try{result.classCount=(await classes()).length}catch(e){result.classError=String(e)}return result;}
};
if(typeof module!=='undefined'&&module.exports)module.exports=spider;
if(typeof globalThis!=='undefined')globalThis.GL_GULU4K=spider;
+u:'';}));if(eps.length)out.push({name,episodes:eps});}return uniqueGroups(out);}
async function panBridgeSearch(title,{limit=3,budget=4500}={}){const tasks=[];if(typeof globalThis.GL_PAN_SEARCH==='function')tasks.push(Promise.resolve().then(()=>globalThis.GL_PAN_SEARCH(title,{limit,budget})));const sites=Array.isArray(globalThis.GL_PAN_SITES)?globalThis.GL_PAN_SITES:[];for(const site of sites){if(!site||typeof site.search!=='function')continue;tasks.push((async()=>{const found=await site.search(title,{page:1,limit:12}),candidates=Array.isArray(found)?found:getList(found),matched=candidates.filter(v=>v&&panNameLike(title,v.vod_name||v.name||v.title)),results=[];for(const v of matched.slice(0,limit)){if(typeof site.detail!=='function')continue;try{const d=await site.detail(v,{title}),root=unwrap(d),item=root&&(root.vod||root.detail||root);let groups=normalizePanGroups(d&&d.groups);if(!groups.length&&item){const from=txt(item.vod_play_from).split('$
 const raw=txt(id).replace(/^k4:/,''),hit=detailCache.get(raw);
 if(hit&&Date.now()-hit.at<300000)return {list:[Object.assign({},hit.vod)]};
 const m=await meta(raw);if(!m.vod)return {list:[]};
 const v=Object.assign({},m.vod);let groups=m.groups.slice();
 if(typeof globalThis.GL_PAN_SEARCH==='function'){
  try{const extra=await globalThis.GL_PAN_SEARCH(txt(v.vod_name),{limit:3,budget:4500});if(Array.isArray(extra))groups=groups.concat(extra.filter(g=>g&&g.name&&Array.isArray(g.episodes)).map(g=>({name:txt(g.name),episodes:g.episodes.map(txt).filter(e=>e.includes('$')&&!e.endsWith('$none'))})));}catch(_){}
 }
 groups=uniqueGroups(groups);
 v.vod_play_from=groups.map(g=>g.name).join('$$$');
 v.vod_play_url=groups.map(g=>g.episodes.join('#')).join('$$$');
 if(!groups.length)v.vod_content=(txt(v.vod_content)+'\\n⚠ 当前片源没有筛选出可用播放线路；分类结果不代表已有可播放地址。').trim();
 detailCache.set(raw,{at:Date.now(),vod:v});if(detailCache.size>80)detailCache.delete(detailCache.keys().next().value);
 return {list:[v]};
}
async function play(id){
 let raw=txt(id);if(raw.startsWith(PREFIX))raw=raw.slice(PREFIX.length);
 if(!/^https?:\/\//i.test(raw))return {parse:0,url:'',header:PLAY_HEADERS};
 const hit=playCache.get(raw);if(hit&&Date.now()-hit.at<300000)return {parse:0,url:hit.url,header:PLAY_HEADERS};
 let host='';try{host=new URL(raw).hostname}catch(_){}
 let url=/(?:^|\.)(?:cmecloud\.cn|pan\.wo\.cn|telecomjs\.com|189\.cn|yuntong\.pan|wo\.cn)$/i.test(host)?raw:await resolve4k(raw);
 if(url){playCache.set(raw,{at:Date.now(),url});if(playCache.size>200)playCache.delete(playCache.keys().next().value)}
 return {parse:0,url:url||'',header:PLAY_HEADERS};
}
async function homeContent(){return {class:await classes(),filters:{}}}
async function homeVideoContent(){const d=await api('video',{tid:'1',pg:'1',limit:'30'});return Object.assign({list:getList(d).filter(x=>x&&typeof x==='object').map(vodItem)},pageMeta(d,1,30,1))}
async function categoryContent(tid,pg){const id=txt(tid).replace(/^k4_/,'')||'1',page=pageNumber(pg),d=await api('video',{tid:id,pg:String(page),limit:'18'});return Object.assign({list:getList(d).filter(x=>x&&typeof x==='object').map(vodItem)},pageMeta(d,page,18,1))}
async function searchContent(wd,quick,pg){const page=pageNumber(pg),d=await api('search',{text:txt(wd),pg:String(page)}),list=getList(d).filter(x=>x&&typeof x==='object').map(vodItem);
 if(typeof globalThis.GL_PAN_SEARCH_LIST==='function'){try{const extra=await globalThis.GL_PAN_SEARCH_LIST(txt(wd),{page,limit:18});if(Array.isArray(extra))list.push(...extra.filter(x=>x&&x.vod_id).map(x=>({vod_id:'pan:'+txt(x.vod_id),vod_name:txt(x.vod_name),vod_pic:txt(x.vod_pic),vod_remarks:txt(x.vod_remarks)})));}catch(_){}}
 const seen=new Set(),merged=list.filter(x=>{const k=(x.vod_name+'|'+x.vod_id).toLowerCase();if(seen.has(k))return false;seen.add(k);return true});
 return Object.assign({list:merged},pageMeta(d,page,18,1))}
async function init(ext){classCache={at:0,value:[]};playCache.clear();detailCache.clear()}
async function home(filter){return homeContent(filter)}
async function category(tid,pg,filter,extend){return categoryContent(tid,pg)}
async function search(wd,quick,pg){return searchContent(wd,quick,pg)}
async function lazy(flag,id){return play(id)}
async function proxy(params){return [200,'text/plain','text/plain',{},'']}
const spider={init,home,homeContent,homeVideoContent,category,categoryContent,detail,search,searchContent,play,lazy,proxy,getName:()=> '4K专区',
 async diagnose(){const result={runtime:{req:typeof globalThis.req,request:typeof globalThis.request,fetch:typeof fetch},cms:[],classCount:0};for(const host of CMS_HOSTS){try{const q=await http(host+'/api.php/app/nav?token=',{headers:API_HEADERS,timeout:8000});result.cms.push({host,status:q.status,valid:!!q.json()});}catch(e){result.cms.push({host,error:String(e)})}}try{result.classCount=(await classes()).length}catch(e){result.classError=String(e)}return result;}
};
if(typeof module!=='undefined'&&module.exports)module.exports=spider;
if(typeof globalThis!=='undefined')globalThis.GL_GULU4K=spider;
),urls=txt(item.vod_play_url).split('$
 const raw=txt(id).replace(/^k4:/,''),hit=detailCache.get(raw);
 if(hit&&Date.now()-hit.at<300000)return {list:[Object.assign({},hit.vod)]};
 const m=await meta(raw);if(!m.vod)return {list:[]};
 const v=Object.assign({},m.vod);let groups=m.groups.slice();
 if(typeof globalThis.GL_PAN_SEARCH==='function'){
  try{const extra=await globalThis.GL_PAN_SEARCH(txt(v.vod_name),{limit:3,budget:4500});if(Array.isArray(extra))groups=groups.concat(extra.filter(g=>g&&g.name&&Array.isArray(g.episodes)).map(g=>({name:txt(g.name),episodes:g.episodes.map(txt).filter(e=>e.includes('$')&&!e.endsWith('$none'))})));}catch(_){}
 }
 groups=uniqueGroups(groups);
 v.vod_play_from=groups.map(g=>g.name).join('$$$');
 v.vod_play_url=groups.map(g=>g.episodes.join('#')).join('$$$');
 if(!groups.length)v.vod_content=(txt(v.vod_content)+'\\n⚠ 当前片源没有筛选出可用播放线路；分类结果不代表已有可播放地址。').trim();
 detailCache.set(raw,{at:Date.now(),vod:v});if(detailCache.size>80)detailCache.delete(detailCache.keys().next().value);
 return {list:[v]};
}
async function play(id){
 let raw=txt(id);if(raw.startsWith(PREFIX))raw=raw.slice(PREFIX.length);
 if(!/^https?:\/\//i.test(raw))return {parse:0,url:'',header:PLAY_HEADERS};
 const hit=playCache.get(raw);if(hit&&Date.now()-hit.at<300000)return {parse:0,url:hit.url,header:PLAY_HEADERS};
 let host='';try{host=new URL(raw).hostname}catch(_){}
 let url=/(?:^|\.)(?:cmecloud\.cn|pan\.wo\.cn|telecomjs\.com|189\.cn|yuntong\.pan|wo\.cn)$/i.test(host)?raw:await resolve4k(raw);
 if(url){playCache.set(raw,{at:Date.now(),url});if(playCache.size>200)playCache.delete(playCache.keys().next().value)}
 return {parse:0,url:url||'',header:PLAY_HEADERS};
}
async function homeContent(){return {class:await classes(),filters:{}}}
async function homeVideoContent(){const d=await api('video',{tid:'1',pg:'1',limit:'30'});return Object.assign({list:getList(d).filter(x=>x&&typeof x==='object').map(vodItem)},pageMeta(d,1,30,1))}
async function categoryContent(tid,pg){const id=txt(tid).replace(/^k4_/,'')||'1',page=pageNumber(pg),d=await api('video',{tid:id,pg:String(page),limit:'18'});return Object.assign({list:getList(d).filter(x=>x&&typeof x==='object').map(vodItem)},pageMeta(d,page,18,1))}
async function searchContent(wd,quick,pg){const page=pageNumber(pg),d=await api('search',{text:txt(wd),pg:String(page)}),list=getList(d).filter(x=>x&&typeof x==='object').map(vodItem);
 if(typeof globalThis.GL_PAN_SEARCH_LIST==='function'){try{const extra=await globalThis.GL_PAN_SEARCH_LIST(txt(wd),{page,limit:18});if(Array.isArray(extra))list.push(...extra.filter(x=>x&&x.vod_id).map(x=>({vod_id:'pan:'+txt(x.vod_id),vod_name:txt(x.vod_name),vod_pic:txt(x.vod_pic),vod_remarks:txt(x.vod_remarks)})));}catch(_){}}
 const seen=new Set(),merged=list.filter(x=>{const k=(x.vod_name+'|'+x.vod_id).toLowerCase();if(seen.has(k))return false;seen.add(k);return true});
 return Object.assign({list:merged},pageMeta(d,page,18,1))}
async function init(ext){classCache={at:0,value:[]};playCache.clear();detailCache.clear()}
async function home(filter){return homeContent(filter)}
async function category(tid,pg,filter,extend){return categoryContent(tid,pg)}
async function search(wd,quick,pg){return searchContent(wd,quick,pg)}
async function lazy(flag,id){return play(id)}
async function proxy(params){return [200,'text/plain','text/plain',{},'']}
const spider={init,home,homeContent,homeVideoContent,category,categoryContent,detail,search,searchContent,play,lazy,proxy,getName:()=> '4K专区',
 async diagnose(){const result={runtime:{req:typeof globalThis.req,request:typeof globalThis.request,fetch:typeof fetch},cms:[],classCount:0};for(const host of CMS_HOSTS){try{const q=await http(host+'/api.php/app/nav?token=',{headers:API_HEADERS,timeout:8000});result.cms.push({host,status:q.status,valid:!!q.json()});}catch(e){result.cms.push({host,error:String(e)})}}try{result.classCount=(await classes()).length}catch(e){result.classError=String(e)}return result;}
};
if(typeof module!=='undefined'&&module.exports)module.exports=spider;
if(typeof globalThis!=='undefined')globalThis.GL_GULU4K=spider;
);groups=normalizePanGroups(urls.map((u,i)=>({name:from[i]||site.name||'网盘',episodes:u})));}results.push(...groups);}catch(_){}}return results;})());}if(!tasks.length)return [];const settled=await Promise.race([Promise.allSettled(tasks),new Promise(resolve=>setTimeout(()=>resolve([]),Math.max(500,budget)))]),groups=[];for(const r of settled||[])if(r&&r.status==='fulfilled')groups.push(...normalizePanGroups(r.value));return uniqueGroups(groups).slice(0,limit);}
async function detail(id){
 const raw=txt(id).replace(/^k4:/,''),hit=detailCache.get(raw);
 if(hit&&Date.now()-hit.at<300000)return {list:[Object.assign({},hit.vod)]};
 const m=await meta(raw);if(!m.vod)return {list:[]};
 const v=Object.assign({},m.vod);let groups=m.groups.slice();
 try{groups=groups.concat(await panBridgeSearch(txt(v.vod_name),{limit:3,budget:4500}));}catch(_){}
 groups=uniqueGroups(groups);
 v.vod_play_from=groups.map(g=>g.name).join('$$$');
 v.vod_play_url=groups.map(g=>g.episodes.join('#')).join('$$$');
 if(!groups.length)v.vod_content=(txt(v.vod_content)+'\\n⚠ 当前片源没有筛选出可用播放线路；分类结果不代表已有可播放地址。').trim();
 detailCache.set(raw,{at:Date.now(),vod:v});if(detailCache.size>80)detailCache.delete(detailCache.keys().next().value);
 return {list:[v]};
}
async function play(id){
 let raw=txt(id);if(raw.startsWith(PREFIX))raw=raw.slice(PREFIX.length);
 if(!/^https?:\/\//i.test(raw))return {parse:0,url:'',header:PLAY_HEADERS};
 const hit=playCache.get(raw);if(hit&&Date.now()-hit.at<300000)return {parse:0,url:hit.url,header:PLAY_HEADERS};
 let host='';try{host=new URL(raw).hostname}catch(_){}
 let url=/(?:^|\.)(?:cmecloud\.cn|pan\.wo\.cn|telecomjs\.com|189\.cn|yuntong\.pan|wo\.cn)$/i.test(host)?raw:await resolve4k(raw);
 if(url){playCache.set(raw,{at:Date.now(),url});if(playCache.size>200)playCache.delete(playCache.keys().next().value)}
 return {parse:0,url:url||'',header:PLAY_HEADERS};
}
async function homeContent(){return {class:await classes(),filters:{}}}
async function homeVideoContent(){const d=await api('video',{tid:'1',pg:'1',limit:'30'});return Object.assign({list:getList(d).filter(x=>x&&typeof x==='object').map(vodItem)},pageMeta(d,1,30,1))}
async function categoryContent(tid,pg){const id=txt(tid).replace(/^k4_/,'')||'1',page=pageNumber(pg),d=await api('video',{tid:id,pg:String(page),limit:'18'});return Object.assign({list:getList(d).filter(x=>x&&typeof x==='object').map(vodItem)},pageMeta(d,page,18,1))}
async function searchContent(wd,quick,pg){const page=pageNumber(pg),d=await api('search',{text:txt(wd),pg:String(page)}),list=getList(d).filter(x=>x&&typeof x==='object').map(vodItem);
 if(typeof globalThis.GL_PAN_SEARCH_LIST==='function'){try{const extra=await globalThis.GL_PAN_SEARCH_LIST(txt(wd),{page,limit:18});if(Array.isArray(extra))list.push(...extra.filter(x=>x&&x.vod_id).map(x=>({vod_id:'pan:'+txt(x.vod_id),vod_name:txt(x.vod_name),vod_pic:txt(x.vod_pic),vod_remarks:txt(x.vod_remarks)})));}catch(_){}}
 const seen=new Set(),merged=list.filter(x=>{const k=(x.vod_name+'|'+x.vod_id).toLowerCase();if(seen.has(k))return false;seen.add(k);return true});
 return Object.assign({list:merged},pageMeta(d,page,18,1))}
async function init(ext){classCache={at:0,value:[]};playCache.clear();detailCache.clear()}
async function home(filter){return homeContent(filter)}
async function category(tid,pg,filter,extend){return categoryContent(tid,pg)}
async function search(wd,quick,pg){return searchContent(wd,quick,pg)}
async function lazy(flag,id){return play(id)}
async function proxy(params){return [200,'text/plain','text/plain',{},'']}
const spider={init,home,homeContent,homeVideoContent,category,categoryContent,detail,search,searchContent,play,lazy,proxy,getName:()=> '4K专区',
 async diagnose(){const result={runtime:{req:typeof globalThis.req,request:typeof globalThis.request,fetch:typeof fetch},cms:[],classCount:0};for(const host of CMS_HOSTS){try{const q=await http(host+'/api.php/app/nav?token=',{headers:API_HEADERS,timeout:8000});result.cms.push({host,status:q.status,valid:!!q.json()});}catch(e){result.cms.push({host,error:String(e)})}}try{result.classCount=(await classes()).length}catch(e){result.classError=String(e)}return result;}
};
if(typeof module!=='undefined'&&module.exports)module.exports=spider;
if(typeof globalThis!=='undefined')globalThis.GL_GULU4K=spider;
