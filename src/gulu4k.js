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
const parseJson=v=>{try{if(typeof v!=='string')return v;const t=v.replace(/^\uFEFF/,'').trim().replace(/^\s*\)\]\}',?\s*/,'');return JSON.parse(t)}catch(_){return null}};
const asObject=o=>{if(typeof o==='string'){const p=parseJson(o);return p&&typeof p==='object'?p:null;}return o&&typeof o==='object'&&!Array.isArray(o)?o:null;};
const unwrap=o=>{let x=asObject(o);for(let i=0;i<12&&x;i++){const n=asObject(x.data)||asObject(x.result)||asObject(x.response)||asObject(x.payload);if(!n||n===x)break;x=n;}return x;};
const getList=o=>{const roots=[o,unwrap(o),o&&o.data,o&&o.result,o&&o.response,o&&o.data&&o.data.data,o&&o.result&&o.result.data];for(const x of roots){const v=typeof x==='string'?parseJson(x):x;if(Array.isArray(v))return v;if(v&&typeof v==='object'){for(const k of ['list','vod_list','videos','items','rows','data_list','vodList','result_list','type_list','class','category_list','types','vods','records','category','video_list']){const a=typeof v[k]==='string'?parseJson(v[k]):v[k];if(Array.isArray(a))return a;}}}return [];}
const pageMeta=(d,page,limit,fallback)=>{const roots=[asObject(d),unwrap(d),asObject(d&&d.data),asObject(d&&d.pagination),asObject(d&&d.page),asObject(d&&d.data&&d.data.pagination),asObject(d&&d.data&&d.data.page_info),asObject(d&&d.data&&d.data.page),asObject(d&&d.data&&d.data.data),asObject(d&&d.data&&d.data.pageInfo),asObject(d&&d.data&&d.data.pagination_info)];let x={};for(const r of roots)if(r&&typeof r==='object'&&!Array.isArray(r))x=Object.assign(x,r);const total=parseInt(x.total??x.total_count??x.count??x.totalHits??x.total_hits??x.recordcount??x.totalNum,10)||0,pages=parseInt(x.pagecount??x.page_count??x.last_page??x.total_pages??x.totalPages??x.totalPage??x.total_page??x.totalpage??x.page_total??x.pageCount??x.page_count_total,10)||0;return {page:parseInt(x.page||x.current_page,10)||page,pagecount:pages||(total?Math.max(1,Math.ceil(total/limit)):(fallback||1)),limit:parseInt(x.limit||x.page_size||x.per_page||x.pageSize,10)||limit,total};};
const uniqueEpisodes=eps=>{const seen=new Set();return eps.filter(e=>{const k=txt(e).toLowerCase();if(!k||seen.has(k))return false;seen.add(k);return true})};
const uniqueGroups=groups=>{const seen=new Set();return groups.filter(g=>{if(!g||!Array.isArray(g.episodes))return false;g.episodes=uniqueEpisodes(g.episodes);const k=txt(g.name).toLowerCase()+'|'+g.episodes.join('|');if(!g.episodes.length||seen.has(k))return false;seen.add(k);return true})};
async function http(url,options){
 options=options||{}; const headers=Object.assign({},options.headers||{}), timeout=Math.max(1000,Math.min(60000,Number(options.timeout)||12000)), method=txt(options.method||'GET').toUpperCase();
 if(typeof globalThis.req==='function'){
  const r=await globalThis.req(url,{method,headers,body:options.body,timeout,redirect:options.redirect||'follow'});
  const b=typeof r==='string'?r:(r&&(r.content!=null?r.content:r.body!=null?r.body:r.responseText!=null?r.responseText:r.data));
  const st=r&&typeof r==='object'?(r.statusCode??r.status_code??r.status??r.code??200):200;
  const rh=r&&typeof r==='object'?(r.headers||r.header||r.responseHeaders||{}):{};
  return {status:Number(st),headers:rh,text:typeof b==='string'?b:JSON.stringify(b==null?'':b),json:()=>parseJson(b)};
 }
 if(typeof globalThis.request==='function'){
  const r=await globalThis.request(url,{method,headers,body:options.body,timeout,redirect:options.redirect||'follow'});
  const b=typeof r==='string'?r:(r&&(r.content!=null?r.content:r.body!=null?r.body:r.responseText!=null?r.responseText:r.data));
  const st=r&&typeof r==='object'?(r.statusCode??r.status_code??r.status??r.code??200):200;
  const rh=r&&typeof r==='object'?(r.headers||r.header||r.responseHeaders||{}):{};
  return {status:Number(st),headers:rh,text:typeof b==='string'?b:JSON.stringify(b==null?'':b),json:()=>parseJson(b)};
 }
 if(typeof fetch==='function'){
  const ctl=typeof AbortController!=='undefined'?new AbortController():null;
  const timer=ctl?setTimeout(()=>ctl.abort(),timeout):null;
  try{const r=await fetch(url,{method,headers,body:options.body,signal:ctl?ctl.signal:undefined,redirect:options.redirect||'follow',credentials:'include'});const b=await r.text();return {status:r.status,headers:r.headers,text:b,json:()=>parseJson(b)}}
  finally{if(timer)clearTimeout(timer)}
 }
 throw new Error('当前JS运行环境没有 req/request/fetch 网络接口');
}
async function api(path,params){
 const q=Object.keys(params||{}).filter(k=>params[k]!=null&&txt(params[k])!=='').map(k=>enc(k)+'='+enc(params[k])).join('&');
 for(const host of CMS_HOSTS){try{
  const r=await http(host+'/api.php/app/'+path+(q?'?'+q:''),{headers:API_HEADERS,timeout:12000});
  if(r.status<200||r.status>=300)continue; const d=r.json();
  if(typeof d==='string')d=parseJson(d);if(!d||typeof d!=='object'||Array.isArray(d))continue;
  const root=asObject(d.data)||asObject(d.result)||d;const code=d.code??d.errcode??root.code??root.errcode;if(code!=null&&!['1','200','0','0000'].includes(String(code)))continue;if(d.success===false||d.status===false||root.success===false||root.status===false||d.error)continue;return d;
 }catch(_){}}
 return {};
}
async function classes(){
 if(classCache.value.length&&Date.now()-classCache.at<21600000)return classCache.value;
 const d=await api('nav',{token:''}),out=[],seen=new Set();
 for(const it of getList(d)){const id=txt(it.type_id||it.typeId||it.typeid||it.class_id||it.id),name=txt(it.type_name||it.typeName||it.typeNameCn||it.class_name||it.name||it.title);
  if(!id||!name||seen.has(id)||DROP_WORDS.some(w=>name.includes(w))||(/^[\u2460-\u2473\s]+$/.test(name)&&name.length<=2))continue;
  seen.add(id);out.push({type_id:'k4_'+id,type_name:name});if(out.length>=30)break;
 }
 classCache={at:Date.now(),value:out};return classCache.value;
}
function vodItem(it){it=asObject(it.vod)||asObject(it.video)||asObject(it.info)||asObject(it.data)||it;const id=txt(it.vod_id||it.vodId||it.id||it.video_id||it.videoId||it.content_id||it.media_id);return Object.assign({},it,{vod_id:id.startsWith(PREFIX)?id:PREFIX+id,vod_name:txt(it.vod_name||it.vodName||it.name||it.title||it.video_name),vod_pic:txt(it.vod_pic||it.vodPic||it.pic||it.cover||it.poster||it.image||it.thumb),vod_remarks:txt(it.vod_remarks||it.vodRemarks||it.remarks||it.year||it.state||it.update_time||it.actor)})}
const validVodItems=d=>getList(d).filter(x=>x&&typeof x==='object'&&!Array.isArray(x)).map(vodItem).filter(x=>txt(x.vod_id).replace(/^k4:/,''));
const pageNumber=v=>{const n=parseInt(v,10);return Number.isFinite(n)&&n>0?n:1};
function hostOf(url){const m=txt(url).match(/^https?:\/\/([^/?#]+)/i);return m?m[1].replace(/:\d+$/,'').replace(/^.*@/,'').toLowerCase():''}
function is4k(url){const h=hostOf(url);return /^(?:ym4kjx|hd4kjx|sd4kjx|mm4kjx|mv4kjx|vk4kjx)\.lyyyt(?:v|w)\.cn$/.test(h)||/(?:^|\.)(?:cmecloud\.cn|pan\.wo\.cn|telecomjs\.com|189\.cn|yuntong\.pan|wo\.cn)$/.test(h)}
function b64(s){if(typeof atob==='function')return Uint8Array.from(atob(s),c=>c.charCodeAt(0));if(typeof Buffer!=='undefined')return new Uint8Array(Buffer.from(s,'base64'));const abc='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',v=String(s).replace(/[^A-Za-z0-9+/]/g,''),out=[];let bits=0,buf=0;for(const c of v){const n=abc.indexOf(c);if(n<0)continue;buf=(buf<<6)|n;bits+=6;if(bits>=8){bits-=8;out.push((buf>>bits)&255)}}return Uint8Array.from(out)}
function extractPlayUrl(value,depth){if(depth>6||value==null)return '';if(typeof value==='string'){const p=parseJson(value);if(p!==null&&p!==value)return extractPlayUrl(p,depth+1);const t=txt(value);return t.indexOf('http://')===0||t.indexOf('https://')===0?t:'';}if(Array.isArray(value)){for(const x of value){const u=extractPlayUrl(x,depth+1);if(u)return u;}return '';}if(typeof value==='object'){for(const k of ['url','playUrl','play_url','fileUrl','file_url','urlWithPlayer','url_with_player','data','result','response','payload']){const u=extractPlayUrl(value[k],depth+1);if(u)return u;}}return '';}
async function decodeResolve(body){
 let s=extractPlayUrl(body,0);if(!s)return '';
 if(!/^https?:\/\//i.test(s))return '';
 const pre='https://baidu.con/';if(!s.startsWith(pre))return s;
 const rest=s.slice(pre.length);if(rest.length<=16)return '';if(typeof globalThis.GL_AES_CBC_DECRYPT==='function'){try{const decoded=txt(await globalThis.GL_AES_CBC_DECRYPT(rest.slice(0,16),rest.slice(16)));return /^https?:\/\//i.test(decoded)?decoded:''}catch(_){return ''}}if(!globalThis.crypto||!globalThis.crypto.subtle)return '';
 try{
  const key=typeof TextEncoder!=='undefined'?new TextEncoder().encode(rest.slice(0,16)):Uint8Array.from(unescape(encodeURIComponent(rest.slice(0,16))),c=>c.charCodeAt(0));
  let encoded=rest.slice(16).replace(/\s/g,'').replace(/-/g,'+').replace(/_/g,'/');encoded+='='.repeat((4-encoded.length%4)%4);const cipher=b64(encoded);
  const k=await globalThis.crypto.subtle.importKey('raw',key,{name:'AES-CBC'},false,['decrypt']);
  const plain=await globalThis.crypto.subtle.decrypt({name:'AES-CBC',iv:key},k,cipher);
  // WebCrypto AES-CBC removes PKCS#7 padding automatically.
  const bytes=new Uint8Array(plain);let result='';if(typeof TextDecoder!=='undefined')result=new TextDecoder().decode(bytes).trim();else{let bin='';for(const b of bytes)bin+='%'+('0'+b.toString(16)).slice(-2);try{result=decodeURIComponent(bin).trim()}catch(_){}}
  return /^https?:\/\//i.test(result)?result:'';
 }catch(_){return ''}
}
async function resolve4k(raw){
 raw=txt(raw).replace(/(lyyyt(?:v|w)\.cn\/d\/file\/)[0-9a-f]{0,32}([0-9a-f]{32})(?=\/|$|\?)/i,'$1$2');
 for(const [hi,pid] of COMBOS){const url='http://'+PARSE_HOSTS[hi]+'/api/index?appid=10001&videoUrl='+enc(raw)+'&parsesId='+pid;
  for(let n=0;n<2;n++){try{if(n)await new Promise(r=>setTimeout(r,300));const r=await http(url,{headers:API_HEADERS,timeout:25000});if(r.status<200||r.status>=300)continue;const got=await decodeResolve(r.text);if(got)return got}catch(_){}}
 }return '';
}
function episodePairs(group){let g=typeof group==='string'?(parseJson(group)||group):group;if(Array.isArray(g))return g.map(x=>typeof x==='string'?x:txt(x&&(x.name||x.title||x.episode||x.file_name||'播放')+'$'+(x.url||x.play_url||x.playUrl||x.fileUrl||x.file_url||x.link||x.value||x.url_with_player||x.urlWithPlayer||''))).map(txt).filter(x=>x.includes('$'));if(g&&typeof g==='object')return Object.entries(g).map(([n,u])=>txt(n)+'$'+txt(typeof u==='string'?u:u&&(u.url||u.play_url||u.playUrl||u.fileUrl||u.file_url||u.link||u.value||u.url_with_player||u.urlWithPlayer||''))).filter(x=>x.includes('$'));return txt(g).split(/[#\\r\\n]+/).map(txt).filter(x=>x.includes('$'));}
async function meta(vid){
 const d=await api('video_detail',{id:txt(vid)}),root=unwrap(d),item=root&&(asObject(root.vod)||asObject(root.video)||asObject(root.detail)||asObject(root.vod_info)||asObject(root.videoInfo)||asObject(root.item)||asObject(root.info)||root);
 if(!item||typeof item!=='object'||Array.isArray(item))return {vod:null,groups:[]};
 const vod=Object.assign({},item);delete vod.vod_url_with_player;let sources=[];const playerData=typeof item.vod_url_with_player==='string'?parseJson(item.vod_url_with_player):item.vod_url_with_player;
 if(Array.isArray(playerData))sources=playerData.filter(p=>p&&(p.url||p.play_url||p.playUrl||p.fileUrl||p.file_url||p.url_with_player||p.urlWithPlayer||p.value||p.list||p.urls||p.episodes)).map(p=>[txt(p.name||p.code||p.from||p.flag||p.player||p.source_name),p.url||p.play_url||p.playUrl||p.value||p.list||p.urls||p.episodes]);else if(playerData&&typeof playerData==='object')sources=Object.entries(playerData).map(([k,v])=>[k,typeof v==='string'||Array.isArray(v)?v:(v&&(v.url||v.play_url||v.playUrl||v.fileUrl||v.file_url||v.url_with_player||v.urlWithPlayer||v.value||v.list||v.urls||v.episodes)||'')]);
 if(!sources.length){const fs=txt(vod.vod_play_from||vod.play_from||vod.from).split('$$$'),raw=vod.vod_play_url||vod.play_url||vod.urls||'',gs=Array.isArray(raw)?raw.map(x=>typeof x==='string'?x:txt(x&&(x.url||x.play_url||x.value))):txt(raw).split('$$$');sources=gs.map((g,i)=>[fs[i]||('线路'+(i+1)),g])}
 const groups=[];
 for(const [label,group] of sources){const pairs=episodePairs(group),eps=[];
  for(const p of pairs){const i=p.indexOf('$'),name=p.slice(0,i).trim(),url=p.slice(i+1).trim();if(url&&is4k(url))eps.push(name+'$'+PREFIX+url)}
  if(!eps.length||(pairs.length>1&&eps.length===1))continue;
  let name=label.replace(/[$#]/g,' ').trim()||'高码云';if(!/4k/i.test(name))name='4K·'+name;
  groups.push({name,episodes:uniqueEpisodes(eps)});if(groups.length>=4)break;
 }
 return {vod,groups};
}
function normalizePanGroup(g){
 if(!g)return null;
 const tuple=Array.isArray(g),name=txt(tuple?g[0]:(g.name||g.label||g.source||'网盘线路'));
 const source=tuple?g[1]:(Array.isArray(g.episodes)?g.episodes:Array.isArray(g.eps)?g.eps:(g.url||g.play_url||g.playUrl||g.link||g.value||''));
 const episodes=episodePairs(source).map(pair=>{const at=pair.indexOf('
 const raw=txt(id).replace(/^k4:/,''),hit=detailCache.get(raw);
 if(hit&&Date.now()-hit.at<(hit.ttl||300000))return {list:[Object.assign({},hit.vod)]};
 const m=await meta(raw);if(!m.vod)return {list:[]};
 const v=Object.assign({},m.vod);let groups=m.groups.slice();
 if(typeof globalThis.GL_PAN_SEARCH==='function'){
  try{const extra=await globalThis.GL_PAN_SEARCH(txt(v.vod_name),{limit:3,budget:4500}),rows=Array.isArray(extra)?extra:(extra&&Array.isArray(extra.groups)?extra.groups:(extra&&Array.isArray(extra.list)?extra.list:(extra&&Array.isArray(extra.results)?extra.results:[])));groups=groups.concat(rows.map(normalizePanGroup).filter(Boolean));}catch(_){}
 }
 groups=uniqueGroups(groups);
 v.vod_play_from=groups.map(g=>g.name).join('$$$');
 v.vod_play_url=groups.map(g=>g.episodes.join('#')).join('$$$');
 if(!groups.length)v.vod_content=(txt(v.vod_content)+'\\n⚠ 当前片源没有筛选出可用播放线路；分类结果不代表已有可播放地址。').trim();
 detailCache.set(raw,{at:Date.now(),ttl:groups.length?300000:20000,vod:v});if(detailCache.size>80)detailCache.delete(detailCache.keys().next().value);
 return {list:[v]};
}

const PAN_UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';
const PAN_VIDEO=/\.(?:mp4|mkv|avi|mov|m4v|ts|m3u8|mpd|flv|wmv)(?:$|[?#])/i;
function panShare(raw){
 let m=txt(raw).match(/^https?:\/\/drive\.uc\.cn\/s\/([A-Za-z0-9]+)(?:\?.*?(?:pwd|passcode)=([\w-]+))?/i);
 if(m)return {kind:'uc',id:m[1],pwd:m[2]||''};
 m=txt(raw).match(/^https?:\/\/pan\.quark\.cn\/s\/([A-Za-z0-9]+)(?:\?.*?(?:pwd|passcode)=([\w-]+))?/i);
 if(m)return {kind:'quark',id:m[1],pwd:m[2]||''};
 return null;
}
async function panJson(url,body,headers){
 const r=await http(url,{method:body?'POST':'GET',headers:Object.assign({'User-Agent':PAN_UA,'Accept':'application/json','Content-Type':'application/json; charset=utf-8'},headers||{}),body:body?JSON.stringify(body):undefined,timeout:18000});
 if(r.status<200||r.status>=300)throw new Error('HTTP '+r.status);
 const d=asObject(r.json());if(!d)throw new Error('网盘返回非JSON');
 const root=asObject(d.data)||{},code=d.code??d.status??d.errno??root.code;
 if(code!=null&&!['0','1','200','0000','success'].includes(String(code).toLowerCase()))throw new Error(txt(d.message||d.msg||d.error||root.message||'网盘接口拒绝请求'));
 return d;
}
async function panSharePlay(share){
 const base=share.kind==='uc'?'https://pc-api.uc.cn/1/clouddrive':'https://drive-pc.quark.cn/1/clouddrive';
 const origin=share.kind==='uc'?'https://drive.uc.cn':'https://pan.quark.cn',headers={Referer:origin,Origin:origin};
 const token=await panJson(base+'/share/sharepage/token?__t='+Date.now(),{pwd_id:share.id,passcode:share.pwd},headers);
 const stoken=txt((asObject(token.data)||{}).stoken);
 if(!stoken)throw new Error('分享口令错误、分享失效或未返回 stoken');
 const found=[];
 async function walk(parent,depth){
  if(depth>8||found.length>=30)return;
  const url=base+'/share/sharepage/detail?'+(share.kind==='uc'?'pr=UCBrowser&fr=pc':'pr=ucpro&fr=pc')+'&pwd_id='+enc(share.id)+'&stoken='+enc(stoken)+'&pdir_fid='+enc(parent)+'&force=0&_page=1&_size=50&_sort=file_type%3Aasc%2Cfile_name%3Aasc';
  const page=await panJson(url,null,headers),items=(asObject(page.data)||{}).list;
  if(!Array.isArray(items))return;
  for(const it of items){
   if(it&&it.dir){await walk(txt(it.fid||'0'),depth+1);if(found.length>=30)return;}
   else if(it&&it.file&&(it.category===1||it.category===2||PAN_VIDEO.test(txt(it.file_name))))found.push(it);
  }
 }
 await walk('0',0);
 if(!found.length)throw new Error('分享目录中没有识别到视频文件');
 const f=found.find(x=>/\.(?:mp4|mkv|m4v|mov|ts)$/i.test(txt(x.file_name)))||found[0];
 const dl=await panJson(base+'/file/download?pr='+(share.kind==='uc'?'UCBrowser':'pc')+'&fr=wechat',{fids:[f.fid],fids_token:[f.share_fid_token],pwd_id:share.id,stoken,speedup_session:''},headers);
 const arr=Array.isArray(dl.data)?dl.data:[],url=txt(arr[0]&&arr[0].download_url);
 if(!/^https?:\/\//i.test(url))throw new Error('未返回可播放直链（可能需登录或分享权限不足）');
 const h={'User-Agent':PAN_UA,'Accept-Encoding':'identity',Referer:share.kind==='uc'?url+'\\\\':origin};
 return {parse:0,url,header:h};
}

const YD_BASE='https://share-kd-njs.yun.139.com/yun-share';
const YD_KEY=new TextEncoder().encode('PVGDwmcvfs1uV3d1');
const YD_HEADERS={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0','Accept':'application/json, text/plain, */*','Content-Type':'application/json;charset=UTF-8','X-Deviceinfo':'||9|12.27.0|firefox|140.0|12b780037221ab547c682223327dc9cd||linux unknow|1920X526|zh-CN|||','hcy-cool-flag':'1','CMS-DEVICE':'default','x-m4c-caller':'PC','X-Yun-Api-Version':'v1','Origin':'https://yun.139.com','Referer':'https://yun.139.com/'};
function yidongShare(raw){const m=txt(raw).match(/yun\.139\.com\/shareweb\/#?\/?w?\/?i\/([A-Za-z0-9]+)/i);return m?{kind:'139',id:m[1],pwd:(txt(raw).match(/[?&]pwd=([A-Za-z0-9]+)/i)||[])[1]||''}:null;}
function b64bytes(bytes){let bin='';for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);return btoa(bin);}
function unb64bytes(v){const bin=atob(v),out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out;}
async function ydCrypt(data,encrypt){
 if(!globalThis.crypto||!crypto.subtle)throw new Error('当前播放器JS环境不支持WebCrypto AES-CBC');
 const iv=encrypt?crypto.getRandomValues(new Uint8Array(16)):data.slice(0,16);
 const input=encrypt?new TextEncoder().encode(JSON.stringify(data)):data.slice(16);
 const key=await crypto.subtle.importKey('raw',YD_KEY,{name:'AES-CBC'},false,[encrypt?'encrypt':'decrypt']);
 const out=await crypto.subtle[encrypt?'encrypt':'decrypt']({name:'AES-CBC',iv},key,input);
 if(encrypt){const all=new Uint8Array(16+out.byteLength);all.set(iv);all.set(new Uint8Array(out),16);return b64bytes(all);}
 return JSON.parse(new TextDecoder().decode(out));
}
async function ydPost(path,payload){
 const body=await ydCrypt(payload,true);
 const r=await http(YD_BASE+path,{method:'POST',headers:YD_HEADERS,body,timeout:25000});
 if(r.status<200||r.status>=300)throw new Error('139接口HTTP '+r.status);
 let result;try{result=await ydCrypt(unb64bytes(txt(r.text)),false)}catch(e){throw new Error('139接口响应解密失败：'+txt(e&&e.message||e))}
 if(!result||typeof result!=='object')throw new Error('139接口返回格式异常');
 return result;
}
async function ydPlay(share){
 const listPath='/richlifeApp/devapp/IOutLink/getOutLinkInfoV6',contentPath='/richlifeApp/devapp/IOutLink/getContentInfoFromOutLink';
 const queue=[''],seen=new Set(),files=[];
 for(let depth=0;depth<4&&queue.length&&files.length<30;depth++){
  const next=[];
  for(const parent of queue.slice(0,8)){
   if(seen.has(parent))continue;seen.add(parent);
   const req={account:'',linkID:share.id,pCaID:parent||'root'};if(share.pwd)req.passwd=share.pwd;
   const page=await ydPost(listPath,{getOutLinkInfoReq:req}),data=page.data||{};
   for(const f of (data.coLst||[]))files.push(f);
   for(const d of (data.caLst||[]))if(d.caID)next.push(d.caID);
   if(files.length>=30)break;
  }
  queue.splice(0,queue.length,...next);
 }
 if(!files.length)throw new Error('139分享目录为空、提取码错误或分享已失效');
 const f=files.find(x=>/\.(?:mp4|m3u8|mkv|mov|ts|m4v|avi|mpd)$/i.test(txt(x.coName))||/^(?:mp4|m3u8|mkv|mov|ts|m4v|avi|mpd)$/i.test(txt(x.coSuffix)))||files[0];
 const info=await ydPost(contentPath,{getContentInfoFromOutLinkReq:{account:'',linkID:share.id,contentId:f.coID}});
 if(String(info.resultCode)!=='0')throw new Error(txt(info.resultDesc||info.message||'139文件详情请求失败'));
 const ci=(info.data||{}).contentInfo||{},url=txt(ci.presentHURL||ci.presentURL||ci.presentLURL);
 if(!/^https?:\/\//i.test(url))throw new Error('139未返回视频播放地址');
 let best=url;
 if(/\.m3u8(?:$|\?)/i.test(url)){
  try{const m=await http(url,{headers:{'User-Agent':YD_HEADERS['User-Agent'],Referer:YD_HEADERS.Referer},timeout:12000});
   const lines=m.text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);let area=-1;
   for(let n=0;n<lines.length;n++)if(lines[n].startsWith('#EXT-X-STREAM-INF')){const z=lines[n].match(/RESOLUTION=(\d+)x(\d+)/),a=z?Number(z[1])*Number(z[2]):0;if(lines[n+1]&&!lines[n+1].startsWith('#')&&a>area){area=a;best=new URL(lines[n+1],url).href;if(!lines[n+1].includes('?')&&url.includes('?'))best+='?'+url.split('?')[1];}}
  }catch(_){}
 }
 return {parse:0,url:best,header:{'User-Agent':YD_HEADERS['User-Agent'],Referer:YD_HEADERS.Referer}};
}

const FJ_API='https://api.feijipan.com/';
const FJ_KEY=new TextEncoder().encode('dingHao-disk-app');
const FJ_UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const FJ_HEADERS={'User-Agent':FJ_UA,'Accept':'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8','Accept-Language':'zh-CN,zh;q=0.9','sec-ch-ua':'"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"','sec-ch-ua-mobile':'?0','sec-ch-ua-platform':'"Windows"','Sec-Fetch-Dest':'document','Sec-Fetch-Mode':'navigate','Sec-Fetch-Site':'same-site','Sec-Fetch-User':'?1','Upgrade-Insecure-Requests':'1'};
function feijiShare(raw){const m=txt(raw).match(/^https?:\/\/share\.feijipan\.com\/s\/([A-Za-z0-9]+)/i);return m?{kind:'feiji',id:m[1]}:null;}
function randomFjId(){const a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';let out='';for(let i=0;i<20;i++)out+=a[Math.floor(Math.random()*a.length)];return out;}
function hexBytes(v){return Array.from(v,x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();}
async function fjEcbHex(value){
 if(!globalThis.crypto||!crypto.subtle)throw new Error('当前播放器环境不支持WebCrypto AES');
 const raw=new TextEncoder().encode(String(value)),pad=16-raw.length%16,input=new Uint8Array(raw.length+pad);input.set(raw);input.fill(pad,raw.length);
 const key=await crypto.subtle.importKey('raw',FJ_KEY,{name:'AES-CBC'},false,['encrypt']),iv=new Uint8Array(16),out=[];
 for(let i=0;i<input.length;i+=16){const block=input.slice(i,i+16),encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-CBC',iv},key,block));out.push(...encrypted.slice(0,16));}
 return hexBytes(out);
}
function fjQuery(params){return Object.keys(params).map(k=>enc(k)+'='+enc(params[k])).join('&');}
async function fjList(share){
 const uuid=randomFjId(),p={devType:6,devModel:'Chrome',uuid,extra:2,timestamp:await fjEcbHex(String(Date.now())),shareId:share.id,type:0,offset:1,limit:110,referer:''};
 const h=Object.assign({},FJ_HEADERS,{Referer:'https://share.feijipan.com/',Origin:'https://share.feijipan.com',appToken:''});
 const r=await http(FJ_API+'ws/recommend/list?'+fjQuery(p),{method:'POST',headers:h,timeout:20000});
 if(r.status<200||r.status>=300)throw new Error('小飞机列表接口HTTP '+r.status);
 const d=asObject(r.json());if(!d||!['0','None'].includes(String(d.status)))throw new Error(txt(d&&(d.message||d.msg||d.info))||'小飞机分享无效或接口拒绝请求');
 const files=[];for(const group of Array.isArray(d.list)?d.list:[])for(const f of Array.isArray(group.fileList)?group.fileList:[])files.push({fid:txt(f.fileId),name:txt(f.fileName),uuid});
 if(!files.length)throw new Error('小飞机分享目录没有文件');
 return files;
}
async function fjPlay(share,file){
 const uuid=file.uuid||randomFjId(),ms=String(Date.now()),p={downloadId:await fjEcbHex(file.fid+'|'),enable:1,devType:6,uuid,timestamp:await fjEcbHex(ms),auth:await fjEcbHex(file.fid+'|'+ms),shareId:share.id};
 const h=Object.assign({},FJ_HEADERS,{Referer:'https://share.feijipan.com/s/'+share.id,appToken:''});
 const r=await http(FJ_API+'ws/file/redirect?'+fjQuery(p),{headers:h,timeout:20000,redirect:'manual'});
 const location=lzHeaderValue(r.headers,'location');
 if([301,302,303,307,308].includes(r.status)&&/^https?:\/\//i.test(location))return {parse:0,url:location,header:{'User-Agent':FJ_UA}};
 throw new Error('小飞机没有返回302播放直链（可能分享失效、接口风控或运行环境不支持手动重定向）');
}

const LZ_BOX=[6,28,34,31,33,18,30,23,9,8,19,38,17,24,0,5,32,21,10,22,25,14,15,3,16,27,13,35,2,29,11,26,4,36,1,39,37,7,20,12],LZ_MASK='3000176000856006061501533003690027800375';
const LZ_UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.39 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.39';
const lzCookies=new Map();
function lanzouShare(raw){const m=txt(raw).match(/^(https?:\/\/([a-z0-9.-]*lanzou[a-z]*\.(?:com|net|org|cn)))\/([^/?#\s]+)/i);return m?{kind:'lanzou',host:m[1],id:m[3],pwd:(txt(raw).match(/[?&]pwd=([A-Za-z0-9]+)/i)||[])[1]||''}:null;}
function lzCookie(host){return lzCookies.get(hostOf(host))||'';}
function lzSetCookie(host,value){if(value)lzCookies.set(hostOf(host),'acw_sc__v2='+value);}
function lzAcw(arg){const box=new Array(arg.length).fill('\0');for(let i=0;i<LZ_BOX.length;i++){const j=LZ_BOX[i];if(j<box.length)box[j]=arg.charCodeAt(i)||0;}let out='';for(let i=0;i<Math.min(box.length,LZ_MASK.length)-1;i+=2){const a=parseInt(String.fromCharCode(box[i],box[i+1]),16),b=parseInt(LZ_MASK.slice(i,i+2),16);if(!Number.isFinite(a)||!Number.isFinite(b))break;out+=((a^b).toString(16).padStart(2,'0'));}return out;}
function lzHeaderValue(headers,name){if(!headers)return '';if(typeof headers.get==='function')return headers.get(name)||headers.get(name.toLowerCase())||'';const want=String(name).toLowerCase();for(const k of Object.keys(headers))if(k.toLowerCase()===want)return headers[k];return '';}
async function lzRequest(url,options){
 const opt=options||{},host=hostOf(url),headers=Object.assign({'User-Agent':LZ_UA,'Accept':'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8','Accept-Language':'zh-CN,zh;q=0.9,en;q=0.8','Sec-Fetch-Dest':'document','Sec-Fetch-Mode':'navigate','Sec-Fetch-Site':'same-origin','Upgrade-Insecure-Requests':'1'},opt.headers||{});
 const ck=lzCookie(url);if(ck&&!headers.Cookie&&!headers.cookie)headers.Cookie=ck;
 const r=await http(url,{method:opt.method||'GET',headers,body:opt.body,timeout:20000,redirect:opt.redirect||'follow'});
 const set=lzHeaderValue(r.headers,'set-cookie');if(set){const m=set.match(/acw_sc__v2=([^;]+)/);if(m)lzSetCookie(url,m[1]);}
 return r;
}
async function lzGetHtml(url,referer){
 let r=await lzRequest(url,{headers:referer?{Referer:referer}:{}}),t=r.text;
 for(let i=0;i<8;i++){const m=t.match(/arg1='([0-9A-Z]+)'/);if(!m)break;lzSetCookie(url,lzAcw(m[1]));r=await lzRequest(url,{headers:referer?{Referer:referer}:{}});t=r.text;}
 return {status:r.status,text:t,headers:r.headers};
}
function lzFirst(text,pattern){const m=text.match(pattern);return m?m[1]:'';}
async function lzList(share){
 const page=await lzGetHtml(share.host+'/'+share.id,share.host+'/'),t=page.text;
 if(/取消分享|来晚啦/.test(t))throw new Error('蓝奏分享已失效');
 if(/filemoreajax\.php|pwdload|passwddiv/.test(t)){
  const vars={};for(const m of t.matchAll(/var\s+(\w+)\s*=\s*'([^']*)'/g))vars[m[1]]=m[2];
  const fid=lzFirst(t,/file=(\d+)/),uid=lzFirst(t,/'uid'\s*:\s*'([^']*)'/),puid=lzFirst(t,/'puid'\s*:\s*'([^']*)'/),tv=lzFirst(t,/'t'\s*:\s*(\w+)/),kv=lzFirst(t,/'k'\s*:\s*(\w+)/);
  if(!fid)throw new Error('蓝奏提取码页面结构无法识别');
  if(!share.pwd)throw new Error('蓝奏分享需要提取码，请在分享链接中附带 ?pwd=提取码');
  const data={lx:2,fid,uid,puid,pg:1,rep:0,t:vars[tv]||'',k:vars[kv]||'',up:1,ls:1,pwd:share.pwd};
  const body=Object.keys(data).map(k=>enc(k)+'='+enc(data[k])).join('&');
  const q=await lzRequest(share.host+'/filemoreajax.php?file='+enc(fid),{method:'POST',body,headers:{'Referer':share.host+'/'+share.id,'Origin':share.host,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded','Accept':'application/json, text/javascript, */*; q=0.01'}});
  const j=q.json();if(!j||!['1','6'].includes(String(j.zt)))throw new Error(String(j&&j.zt)==='3'?'蓝奏提取码错误':'蓝奏文件列表获取失败：'+txt(j&&j.info));
  const f=(j.text||[]).find(x=>/\.(mp4|mkv|m4v|mov|ts|m3u8)$/i.test(txt(x.name_all)))||(j.text||[])[0];if(!f)throw new Error('蓝奏分享目录没有文件');return {fid:txt(f.id),name:txt(f.name_all)};
 }
 const iframe=lzFirst(t,/<iframe[^>]*src="([^"]+)"/i);if(iframe)return {fid:share.id,name:lzFirst(t,/<title>(.*?)<\/title>/i)||share.id};
 throw new Error('蓝奏分享页面结构无法识别');
}
async function lzPlay(share,file){
 const filePage=await lzGetHtml(share.host+'/'+file.fid,share.host+'/'+share.id),src=lzFirst(filePage.text,/<iframe[^>]*src="([^"]+)"/i);
 if(!src)throw new Error('蓝奏文件页没有iframe');
 const iframeUrl=/^https?:\/\//i.test(src)?src:share.host+(src.startsWith('/')?'':'/')+src;
 const iframe=await lzGetHtml(iframeUrl,share.host+'/'+file.fid),t=iframe.text;
 const ajaxdata=lzFirst(t,/var\s+ajaxdata\s*=\s*'([^']*)'/),sign=lzFirst(t,/var\s+wp_sign\s*=\s*'([^']*)'/),kd=lzFirst(t,/var\s+kdns\s*=\s*(\d+)/)||'0';
 let domains=[lzFirst(t,/var\s+domain1\s*=\s*'([^']*)'/),lzFirst(t,/var\s+domain2\s*=\s*'([^']*)'/)].filter(Boolean);
 if(!domains.length){const p=lzFirst(t,/url\s*:\s*'(\/ajaxfiles\.php\?file=\d+)'/);if(p)domains=[share.host+p];}
 if(!ajaxdata||!sign||!domains.length)throw new Error('蓝奏iframe缺少下载签名参数');
 for(const endpoint of domains){
  const data={action:'downprocess',websignkey:ajaxdata,signs:ajaxdata,sign,websign:'',kd,ves:1},body=Object.keys(data).map(k=>enc(k)+'='+enc(data[k])).join('&');
  const resp=await lzRequest(endpoint,{method:'POST',body,headers:{'Referer':share.host+'/'+file.fid,'Origin':share.host,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded','Accept':'application/json, text/javascript, */*; q=0.01'}});
  const j=resp.json();if(!j||String(j.zt)!=='1'||!j.dom||!j.url)continue;
  const dl=String(j.dom).replace(/\/$/,'')+'/file/'+String(j.url).replace(/^\//,'');
  let d=await lzRequest(dl,{headers:{'Referer':share.host+'/'+file.fid,'Accept-Language':'zh-CN,zh;q=0.9,en;q=0.8'},redirect:'manual'});
  for(let n=0;n<8;n++){const challenge=d.text.match(/arg1='([0-9A-Z]+)'/);if(!challenge)break;lzSetCookie(dl,lzAcw(challenge[1]));d=await lzRequest(dl,{headers:{'Referer':share.host+'/'+file.fid},redirect:'manual'});}
  const location=lzHeaderValue(d.headers,'location');if([301,302,303,307,308].includes(d.status)&&/^https?:\/\//i.test(location))return {parse:0,url:location,header:{'User-Agent':LZ_UA}};
  if(/down_r/.test(d.text)&&/ajax\.php/.test(d.text)){
   const f=lzFirst(d.text,/'file'\s*:\s*'([^']+)'/),sg=lzFirst(d.text,/'sign'\s*:\s*'([^']+)'/),el=lzFirst(d.text,/down_r\((\d+)\)/)||'2';
   if(f&&sg){const au=dl.split('?')[0].replace(/\/$/,'')+'/ajax.php',bd={file:f,el,sign:sg},bb=Object.keys(bd).map(k=>enc(k)+'='+enc(bd[k])).join('&'),v=await lzRequest(au,{method:'POST',body:bb,headers:{'Referer':dl,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded'}}),x=v.json();if(x&&String(x.zt)==='1'&&x.url)return {parse:0,url:x.url,header:{'User-Agent':LZ_UA}};}
  }
  if(d.json()&&d.json().url)return {parse:0,url:d.json().url,header:{'User-Agent':LZ_UA}};
 }
 throw new Error('蓝奏直链获取失败：挑战验证未通过或运行环境不支持读取重定向响应头');
}

async function play(id){
 let raw=txt(id);if(raw.startsWith(PREFIX))raw=raw.slice(PREFIX.length);
 if(!/^https?:\/\//i.test(raw))return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'播放地址为空或格式不正确'};
 const hit=playCache.get(raw);if(hit&&Date.now()-hit.at<300000)return {parse:0,url:hit.url,header:Object.assign({},hit.header||PLAY_HEADERS)};
 const lz=lanzouShare(raw);if(lz){try{const file=await lzList(lz),result=await lzPlay(lz,file);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'蓝奏云解析失败：'+txt(e&&e.message||e)}}}
 const fj=feijiShare(raw);if(fj){try{const files=await fjList(fj),file=files.find(x=>/\.(?:mp4|mkv|m4v|mov|ts|m3u8)$/i.test(x.name))||files[0],result=await fjPlay(fj,file);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'小飞机解析失败：'+txt(e&&e.message||e)}}}
 const yd=yidongShare(raw);if(yd){try{const result=await ydPlay(yd);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'移动云盘解析失败：'+txt(e&&e.message||e)}}}
 const share=panShare(raw);
 if(share){try{const result=await panSharePlay(share);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:(share.kind==='uc'?'UC':'夸克')+'解析失败：'+txt(e&&e.message||e)}}}
 const host=hostOf(raw);
 let url=/(?:^|\.)(?:cmecloud\.cn|pan\.wo\.cn|telecomjs\.com|189\.cn|yuntong\.pan|wo\.cn)$/i.test(host)?raw:await resolve4k(raw);
 if(url){playCache.set(raw,{at:Date.now(),url,header:Object.assign({},PLAY_HEADERS)});if(playCache.size>200)playCache.delete(playCache.keys().next().value)}
 return {parse:0,url:url||'',header:Object.assign({},PLAY_HEADERS),msg:url?'':'4K解析线路均未返回播放地址'};
}
async function homeContent(){return {class:await classes(),filters:{}}}
async function homeVideoContent(){const cs=await classes();if(!cs.length)return {list:[],page:1,pagecount:1,limit:30,total:0};const tid=txt(cs[0].type_id).replace(/^k4_/,'')||'1',d=await api('video',{tid,pg:'1',limit:'30'});return Object.assign({list:validVodItems(d)},pageMeta(d,1,30,1))}
async function categoryContent(tid,pg){const id=txt(tid&&typeof tid==='object'?(tid.type_id||tid.typeId||tid.id||tid.value):tid).replace(/^k4_/,'');if(!id)return {list:[],page:pageNumber(pg),pagecount:1,limit:18,total:0};const page=pageNumber(pg),d=await api('video',{tid:id,pg:String(page),limit:'18'});return Object.assign({list:validVodItems(d)},pageMeta(d,page,18,1))}
async function searchContent(wd,quick,pg){const page=pageNumber(pg),keyword=txt(wd).slice(0,120),d=await api('search',{text:keyword,wd:keyword,pg:String(page),page:String(page)}),list=validVodItems(d);
 if(typeof globalThis.GL_PAN_SEARCH_LIST==='function'){try{const extra=await globalThis.GL_PAN_SEARCH_LIST(txt(wd),{page,limit:18}),rows=Array.isArray(extra)?extra:(extra&&Array.isArray(extra.list)?extra.list:(extra&&Array.isArray(extra.results)?extra.results:[]));list.push(...rows.filter(x=>x&&(x.vod_id||x.id)).map(x=>({vod_id:'pan:'+txt(x.vod_id||x.id),vod_name:txt(x.vod_name||x.name||x.title),vod_pic:txt(x.vod_pic||x.pic||x.cover),vod_remarks:txt(x.vod_remarks||x.remarks||x.year)})));}catch(_){}}
 const seen=new Set(),merged=list.filter(x=>{const k=(x.vod_name+'|'+x.vod_id).toLowerCase();if(seen.has(k))return false;seen.add(k);return true});
 return Object.assign({list:merged},pageMeta(d,page,18,1))}
async function init(ext){classCache={at:0,value:[]};playCache.clear();detailCache.clear()}
async function home(filter){return homeContent(filter)}
async function category(tid,pg,filter,extend){return categoryContent(tid,pg)}
async function search(wd,quick,pg){return searchContent(wd,quick,pg)}
async function lazy(flag,id){return play(id)}
async function proxy(params){return [200,'text/plain','text/plain',{},'']}
const spider={init,home,homeContent,homeVideoContent,category,categoryContent,detail,search,searchContent,play,lazy,proxy,getName:()=> '4K专区',
 async diagnose(){const result={runtime:{req:typeof globalThis.req,request:typeof globalThis.request,fetch:typeof fetch,crypto:!!(globalThis.crypto&&globalThis.crypto.subtle),textEncoder:typeof TextEncoder,manualRedirectHeaders:typeof globalThis.req==='function'||typeof globalThis.request==='function'},panSearch:{detail:typeof globalThis.GL_PAN_SEARCH,list:typeof globalThis.GL_PAN_SEARCH_LIST},cms:[],classCount:0};for(const host of CMS_HOSTS){try{const q=await http(host+'/api.php/app/nav?token=',{headers:API_HEADERS,timeout:8000});result.cms.push({host,status:q.status,valid:!!q.json()});}catch(e){result.cms.push({host,error:String(e)})}}try{result.classCount=(await classes()).length}catch(e){result.classError=String(e)}return result;}
};
if(typeof module!=='undefined'&&module.exports)module.exports=spider;
if(typeof globalThis!=='undefined')globalThis.GL_GULU4K=spider;
);if(at<0)return '';const label=pair.slice(0,at).trim()||'播放',raw=pair.slice(at+1).trim();if(!raw)return '';return label+'
 const raw=txt(id).replace(/^k4:/,''),hit=detailCache.get(raw);
 if(hit&&Date.now()-hit.at<(hit.ttl||300000))return {list:[Object.assign({},hit.vod)]};
 const m=await meta(raw);if(!m.vod)return {list:[]};
 const v=Object.assign({},m.vod);let groups=m.groups.slice();
 if(typeof globalThis.GL_PAN_SEARCH==='function'){
  try{const extra=await globalThis.GL_PAN_SEARCH(txt(v.vod_name),{limit:3,budget:4500}),rows=Array.isArray(extra)?extra:(extra&&Array.isArray(extra.groups)?extra.groups:(extra&&Array.isArray(extra.list)?extra.list:(extra&&Array.isArray(extra.results)?extra.results:[])));groups=groups.concat(rows.filter(g=>g).map(g=>({name:txt(g.name||g.label||g.source||'网盘线路'),episodes:(Array.isArray(g.episodes)?g.episodes:Array.isArray(g.eps)?g.eps:[]).map(e=>typeof e==='string'?txt(e):txt(e&&e.name||'播放')+'$'+txt(e&&(e.url||e.play_url||e.playUrl||e.link||e.value))).filter(e=>e.includes('$')&&!e.endsWith('$none'))})));}catch(_){}
 }
 groups=uniqueGroups(groups);
 v.vod_play_from=groups.map(g=>g.name).join('$$$');
 v.vod_play_url=groups.map(g=>g.episodes.join('#')).join('$$$');
 if(!groups.length)v.vod_content=(txt(v.vod_content)+'\\n⚠ 当前片源没有筛选出可用播放线路；分类结果不代表已有可播放地址。').trim();
 detailCache.set(raw,{at:Date.now(),ttl:groups.length?300000:20000,vod:v});if(detailCache.size>80)detailCache.delete(detailCache.keys().next().value);
 return {list:[v]};
}

const PAN_UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';
const PAN_VIDEO=/\.(?:mp4|mkv|avi|mov|m4v|ts|m3u8|mpd|flv|wmv)(?:$|[?#])/i;
function panShare(raw){
 let m=txt(raw).match(/^https?:\/\/drive\.uc\.cn\/s\/([A-Za-z0-9]+)(?:\?.*?(?:pwd|passcode)=([\w-]+))?/i);
 if(m)return {kind:'uc',id:m[1],pwd:m[2]||''};
 m=txt(raw).match(/^https?:\/\/pan\.quark\.cn\/s\/([A-Za-z0-9]+)(?:\?.*?(?:pwd|passcode)=([\w-]+))?/i);
 if(m)return {kind:'quark',id:m[1],pwd:m[2]||''};
 return null;
}
async function panJson(url,body,headers){
 const r=await http(url,{method:body?'POST':'GET',headers:Object.assign({'User-Agent':PAN_UA,'Accept':'application/json','Content-Type':'application/json; charset=utf-8'},headers||{}),body:body?JSON.stringify(body):undefined,timeout:18000});
 if(r.status<200||r.status>=300)throw new Error('HTTP '+r.status);
 const d=asObject(r.json());if(!d)throw new Error('网盘返回非JSON');
 const root=asObject(d.data)||{},code=d.code??d.status??d.errno??root.code;
 if(code!=null&&!['0','1','200','0000','success'].includes(String(code).toLowerCase()))throw new Error(txt(d.message||d.msg||d.error||root.message||'网盘接口拒绝请求'));
 return d;
}
async function panSharePlay(share){
 const base=share.kind==='uc'?'https://pc-api.uc.cn/1/clouddrive':'https://drive-pc.quark.cn/1/clouddrive';
 const origin=share.kind==='uc'?'https://drive.uc.cn':'https://pan.quark.cn',headers={Referer:origin,Origin:origin};
 const token=await panJson(base+'/share/sharepage/token?__t='+Date.now(),{pwd_id:share.id,passcode:share.pwd},headers);
 const stoken=txt((asObject(token.data)||{}).stoken);
 if(!stoken)throw new Error('分享口令错误、分享失效或未返回 stoken');
 const found=[];
 async function walk(parent,depth){
  if(depth>8||found.length>=30)return;
  const url=base+'/share/sharepage/detail?'+(share.kind==='uc'?'pr=UCBrowser&fr=pc':'pr=ucpro&fr=pc')+'&pwd_id='+enc(share.id)+'&stoken='+enc(stoken)+'&pdir_fid='+enc(parent)+'&force=0&_page=1&_size=50&_sort=file_type%3Aasc%2Cfile_name%3Aasc';
  const page=await panJson(url,null,headers),items=(asObject(page.data)||{}).list;
  if(!Array.isArray(items))return;
  for(const it of items){
   if(it&&it.dir){await walk(txt(it.fid||'0'),depth+1);if(found.length>=30)return;}
   else if(it&&it.file&&(it.category===1||it.category===2||PAN_VIDEO.test(txt(it.file_name))))found.push(it);
  }
 }
 await walk('0',0);
 if(!found.length)throw new Error('分享目录中没有识别到视频文件');
 const f=found.find(x=>/\.(?:mp4|mkv|m4v|mov|ts)$/i.test(txt(x.file_name)))||found[0];
 const dl=await panJson(base+'/file/download?pr='+(share.kind==='uc'?'UCBrowser':'pc')+'&fr=wechat',{fids:[f.fid],fids_token:[f.share_fid_token],pwd_id:share.id,stoken,speedup_session:''},headers);
 const arr=Array.isArray(dl.data)?dl.data:[],url=txt(arr[0]&&arr[0].download_url);
 if(!/^https?:\/\//i.test(url))throw new Error('未返回可播放直链（可能需登录或分享权限不足）');
 const h={'User-Agent':PAN_UA,'Accept-Encoding':'identity',Referer:share.kind==='uc'?url+'\\\\':origin};
 return {parse:0,url,header:h};
}

const YD_BASE='https://share-kd-njs.yun.139.com/yun-share';
const YD_KEY=new TextEncoder().encode('PVGDwmcvfs1uV3d1');
const YD_HEADERS={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0','Accept':'application/json, text/plain, */*','Content-Type':'application/json;charset=UTF-8','X-Deviceinfo':'||9|12.27.0|firefox|140.0|12b780037221ab547c682223327dc9cd||linux unknow|1920X526|zh-CN|||','hcy-cool-flag':'1','CMS-DEVICE':'default','x-m4c-caller':'PC','X-Yun-Api-Version':'v1','Origin':'https://yun.139.com','Referer':'https://yun.139.com/'};
function yidongShare(raw){const m=txt(raw).match(/yun\.139\.com\/shareweb\/#?\/?w?\/?i\/([A-Za-z0-9]+)/i);return m?{kind:'139',id:m[1],pwd:(txt(raw).match(/[?&]pwd=([A-Za-z0-9]+)/i)||[])[1]||''}:null;}
function b64bytes(bytes){let bin='';for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);return btoa(bin);}
function unb64bytes(v){const bin=atob(v),out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out;}
async function ydCrypt(data,encrypt){
 if(!globalThis.crypto||!crypto.subtle)throw new Error('当前播放器JS环境不支持WebCrypto AES-CBC');
 const iv=encrypt?crypto.getRandomValues(new Uint8Array(16)):data.slice(0,16);
 const input=encrypt?new TextEncoder().encode(JSON.stringify(data)):data.slice(16);
 const key=await crypto.subtle.importKey('raw',YD_KEY,{name:'AES-CBC'},false,[encrypt?'encrypt':'decrypt']);
 const out=await crypto.subtle[encrypt?'encrypt':'decrypt']({name:'AES-CBC',iv},key,input);
 if(encrypt){const all=new Uint8Array(16+out.byteLength);all.set(iv);all.set(new Uint8Array(out),16);return b64bytes(all);}
 return JSON.parse(new TextDecoder().decode(out));
}
async function ydPost(path,payload){
 const body=await ydCrypt(payload,true);
 const r=await http(YD_BASE+path,{method:'POST',headers:YD_HEADERS,body,timeout:25000});
 if(r.status<200||r.status>=300)throw new Error('139接口HTTP '+r.status);
 let result;try{result=await ydCrypt(unb64bytes(txt(r.text)),false)}catch(e){throw new Error('139接口响应解密失败：'+txt(e&&e.message||e))}
 if(!result||typeof result!=='object')throw new Error('139接口返回格式异常');
 return result;
}
async function ydPlay(share){
 const listPath='/richlifeApp/devapp/IOutLink/getOutLinkInfoV6',contentPath='/richlifeApp/devapp/IOutLink/getContentInfoFromOutLink';
 const queue=[''],seen=new Set(),files=[];
 for(let depth=0;depth<4&&queue.length&&files.length<30;depth++){
  const next=[];
  for(const parent of queue.slice(0,8)){
   if(seen.has(parent))continue;seen.add(parent);
   const req={account:'',linkID:share.id,pCaID:parent||'root'};if(share.pwd)req.passwd=share.pwd;
   const page=await ydPost(listPath,{getOutLinkInfoReq:req}),data=page.data||{};
   for(const f of (data.coLst||[]))files.push(f);
   for(const d of (data.caLst||[]))if(d.caID)next.push(d.caID);
   if(files.length>=30)break;
  }
  queue.splice(0,queue.length,...next);
 }
 if(!files.length)throw new Error('139分享目录为空、提取码错误或分享已失效');
 const f=files.find(x=>/\.(?:mp4|m3u8|mkv|mov|ts|m4v|avi|mpd)$/i.test(txt(x.coName))||/^(?:mp4|m3u8|mkv|mov|ts|m4v|avi|mpd)$/i.test(txt(x.coSuffix)))||files[0];
 const info=await ydPost(contentPath,{getContentInfoFromOutLinkReq:{account:'',linkID:share.id,contentId:f.coID}});
 if(String(info.resultCode)!=='0')throw new Error(txt(info.resultDesc||info.message||'139文件详情请求失败'));
 const ci=(info.data||{}).contentInfo||{},url=txt(ci.presentHURL||ci.presentURL||ci.presentLURL);
 if(!/^https?:\/\//i.test(url))throw new Error('139未返回视频播放地址');
 let best=url;
 if(/\.m3u8(?:$|\?)/i.test(url)){
  try{const m=await http(url,{headers:{'User-Agent':YD_HEADERS['User-Agent'],Referer:YD_HEADERS.Referer},timeout:12000});
   const lines=m.text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);let area=-1;
   for(let n=0;n<lines.length;n++)if(lines[n].startsWith('#EXT-X-STREAM-INF')){const z=lines[n].match(/RESOLUTION=(\d+)x(\d+)/),a=z?Number(z[1])*Number(z[2]):0;if(lines[n+1]&&!lines[n+1].startsWith('#')&&a>area){area=a;best=new URL(lines[n+1],url).href;if(!lines[n+1].includes('?')&&url.includes('?'))best+='?'+url.split('?')[1];}}
  }catch(_){}
 }
 return {parse:0,url:best,header:{'User-Agent':YD_HEADERS['User-Agent'],Referer:YD_HEADERS.Referer}};
}

const FJ_API='https://api.feijipan.com/';
const FJ_KEY=new TextEncoder().encode('dingHao-disk-app');
const FJ_UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const FJ_HEADERS={'User-Agent':FJ_UA,'Accept':'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8','Accept-Language':'zh-CN,zh;q=0.9','sec-ch-ua':'"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"','sec-ch-ua-mobile':'?0','sec-ch-ua-platform':'"Windows"','Sec-Fetch-Dest':'document','Sec-Fetch-Mode':'navigate','Sec-Fetch-Site':'same-site','Sec-Fetch-User':'?1','Upgrade-Insecure-Requests':'1'};
function feijiShare(raw){const m=txt(raw).match(/^https?:\/\/share\.feijipan\.com\/s\/([A-Za-z0-9]+)/i);return m?{kind:'feiji',id:m[1]}:null;}
function randomFjId(){const a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';let out='';for(let i=0;i<20;i++)out+=a[Math.floor(Math.random()*a.length)];return out;}
function hexBytes(v){return Array.from(v,x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();}
async function fjEcbHex(value){
 if(!globalThis.crypto||!crypto.subtle)throw new Error('当前播放器环境不支持WebCrypto AES');
 const raw=new TextEncoder().encode(String(value)),pad=16-raw.length%16,input=new Uint8Array(raw.length+pad);input.set(raw);input.fill(pad,raw.length);
 const key=await crypto.subtle.importKey('raw',FJ_KEY,{name:'AES-CBC'},false,['encrypt']),iv=new Uint8Array(16),out=[];
 for(let i=0;i<input.length;i+=16){const block=input.slice(i,i+16),encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-CBC',iv},key,block));out.push(...encrypted.slice(0,16));}
 return hexBytes(out);
}
function fjQuery(params){return Object.keys(params).map(k=>enc(k)+'='+enc(params[k])).join('&');}
async function fjList(share){
 const uuid=randomFjId(),p={devType:6,devModel:'Chrome',uuid,extra:2,timestamp:await fjEcbHex(String(Date.now())),shareId:share.id,type:0,offset:1,limit:110,referer:''};
 const h=Object.assign({},FJ_HEADERS,{Referer:'https://share.feijipan.com/',Origin:'https://share.feijipan.com',appToken:''});
 const r=await http(FJ_API+'ws/recommend/list?'+fjQuery(p),{method:'POST',headers:h,timeout:20000});
 if(r.status<200||r.status>=300)throw new Error('小飞机列表接口HTTP '+r.status);
 const d=asObject(r.json());if(!d||!['0','None'].includes(String(d.status)))throw new Error(txt(d&&(d.message||d.msg||d.info))||'小飞机分享无效或接口拒绝请求');
 const files=[];for(const group of Array.isArray(d.list)?d.list:[])for(const f of Array.isArray(group.fileList)?group.fileList:[])files.push({fid:txt(f.fileId),name:txt(f.fileName),uuid});
 if(!files.length)throw new Error('小飞机分享目录没有文件');
 return files;
}
async function fjPlay(share,file){
 const uuid=file.uuid||randomFjId(),ms=String(Date.now()),p={downloadId:await fjEcbHex(file.fid+'|'),enable:1,devType:6,uuid,timestamp:await fjEcbHex(ms),auth:await fjEcbHex(file.fid+'|'+ms),shareId:share.id};
 const h=Object.assign({},FJ_HEADERS,{Referer:'https://share.feijipan.com/s/'+share.id,appToken:''});
 const r=await http(FJ_API+'ws/file/redirect?'+fjQuery(p),{headers:h,timeout:20000,redirect:'manual'});
 const location=lzHeaderValue(r.headers,'location');
 if([301,302,303,307,308].includes(r.status)&&/^https?:\/\//i.test(location))return {parse:0,url:location,header:{'User-Agent':FJ_UA}};
 throw new Error('小飞机没有返回302播放直链（可能分享失效、接口风控或运行环境不支持手动重定向）');
}

const LZ_BOX=[6,28,34,31,33,18,30,23,9,8,19,38,17,24,0,5,32,21,10,22,25,14,15,3,16,27,13,35,2,29,11,26,4,36,1,39,37,7,20,12],LZ_MASK='3000176000856006061501533003690027800375';
const LZ_UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.39 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.39';
const lzCookies=new Map();
function lanzouShare(raw){const m=txt(raw).match(/^(https?:\/\/([a-z0-9.-]*lanzou[a-z]*\.(?:com|net|org|cn)))\/([^/?#\s]+)/i);return m?{kind:'lanzou',host:m[1],id:m[3],pwd:(txt(raw).match(/[?&]pwd=([A-Za-z0-9]+)/i)||[])[1]||''}:null;}
function lzCookie(host){return lzCookies.get(hostOf(host))||'';}
function lzSetCookie(host,value){if(value)lzCookies.set(hostOf(host),'acw_sc__v2='+value);}
function lzAcw(arg){const box=new Array(arg.length).fill('\0');for(let i=0;i<LZ_BOX.length;i++){const j=LZ_BOX[i];if(j<box.length)box[j]=arg.charCodeAt(i)||0;}let out='';for(let i=0;i<Math.min(box.length,LZ_MASK.length)-1;i+=2){const a=parseInt(String.fromCharCode(box[i],box[i+1]),16),b=parseInt(LZ_MASK.slice(i,i+2),16);if(!Number.isFinite(a)||!Number.isFinite(b))break;out+=((a^b).toString(16).padStart(2,'0'));}return out;}
function lzHeaderValue(headers,name){if(!headers)return '';if(typeof headers.get==='function')return headers.get(name)||headers.get(name.toLowerCase())||'';const want=String(name).toLowerCase();for(const k of Object.keys(headers))if(k.toLowerCase()===want)return headers[k];return '';}
async function lzRequest(url,options){
 const opt=options||{},host=hostOf(url),headers=Object.assign({'User-Agent':LZ_UA,'Accept':'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8','Accept-Language':'zh-CN,zh;q=0.9,en;q=0.8','Sec-Fetch-Dest':'document','Sec-Fetch-Mode':'navigate','Sec-Fetch-Site':'same-origin','Upgrade-Insecure-Requests':'1'},opt.headers||{});
 const ck=lzCookie(url);if(ck&&!headers.Cookie&&!headers.cookie)headers.Cookie=ck;
 const r=await http(url,{method:opt.method||'GET',headers,body:opt.body,timeout:20000,redirect:opt.redirect||'follow'});
 const set=lzHeaderValue(r.headers,'set-cookie');if(set){const m=set.match(/acw_sc__v2=([^;]+)/);if(m)lzSetCookie(url,m[1]);}
 return r;
}
async function lzGetHtml(url,referer){
 let r=await lzRequest(url,{headers:referer?{Referer:referer}:{}}),t=r.text;
 for(let i=0;i<8;i++){const m=t.match(/arg1='([0-9A-Z]+)'/);if(!m)break;lzSetCookie(url,lzAcw(m[1]));r=await lzRequest(url,{headers:referer?{Referer:referer}:{}});t=r.text;}
 return {status:r.status,text:t,headers:r.headers};
}
function lzFirst(text,pattern){const m=text.match(pattern);return m?m[1]:'';}
async function lzList(share){
 const page=await lzGetHtml(share.host+'/'+share.id,share.host+'/'),t=page.text;
 if(/取消分享|来晚啦/.test(t))throw new Error('蓝奏分享已失效');
 if(/filemoreajax\.php|pwdload|passwddiv/.test(t)){
  const vars={};for(const m of t.matchAll(/var\s+(\w+)\s*=\s*'([^']*)'/g))vars[m[1]]=m[2];
  const fid=lzFirst(t,/file=(\d+)/),uid=lzFirst(t,/'uid'\s*:\s*'([^']*)'/),puid=lzFirst(t,/'puid'\s*:\s*'([^']*)'/),tv=lzFirst(t,/'t'\s*:\s*(\w+)/),kv=lzFirst(t,/'k'\s*:\s*(\w+)/);
  if(!fid)throw new Error('蓝奏提取码页面结构无法识别');
  if(!share.pwd)throw new Error('蓝奏分享需要提取码，请在分享链接中附带 ?pwd=提取码');
  const data={lx:2,fid,uid,puid,pg:1,rep:0,t:vars[tv]||'',k:vars[kv]||'',up:1,ls:1,pwd:share.pwd};
  const body=Object.keys(data).map(k=>enc(k)+'='+enc(data[k])).join('&');
  const q=await lzRequest(share.host+'/filemoreajax.php?file='+enc(fid),{method:'POST',body,headers:{'Referer':share.host+'/'+share.id,'Origin':share.host,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded','Accept':'application/json, text/javascript, */*; q=0.01'}});
  const j=q.json();if(!j||!['1','6'].includes(String(j.zt)))throw new Error(String(j&&j.zt)==='3'?'蓝奏提取码错误':'蓝奏文件列表获取失败：'+txt(j&&j.info));
  const f=(j.text||[]).find(x=>/\.(mp4|mkv|m4v|mov|ts|m3u8)$/i.test(txt(x.name_all)))||(j.text||[])[0];if(!f)throw new Error('蓝奏分享目录没有文件');return {fid:txt(f.id),name:txt(f.name_all)};
 }
 const iframe=lzFirst(t,/<iframe[^>]*src="([^"]+)"/i);if(iframe)return {fid:share.id,name:lzFirst(t,/<title>(.*?)<\/title>/i)||share.id};
 throw new Error('蓝奏分享页面结构无法识别');
}
async function lzPlay(share,file){
 const filePage=await lzGetHtml(share.host+'/'+file.fid,share.host+'/'+share.id),src=lzFirst(filePage.text,/<iframe[^>]*src="([^"]+)"/i);
 if(!src)throw new Error('蓝奏文件页没有iframe');
 const iframeUrl=/^https?:\/\//i.test(src)?src:share.host+(src.startsWith('/')?'':'/')+src;
 const iframe=await lzGetHtml(iframeUrl,share.host+'/'+file.fid),t=iframe.text;
 const ajaxdata=lzFirst(t,/var\s+ajaxdata\s*=\s*'([^']*)'/),sign=lzFirst(t,/var\s+wp_sign\s*=\s*'([^']*)'/),kd=lzFirst(t,/var\s+kdns\s*=\s*(\d+)/)||'0';
 let domains=[lzFirst(t,/var\s+domain1\s*=\s*'([^']*)'/),lzFirst(t,/var\s+domain2\s*=\s*'([^']*)'/)].filter(Boolean);
 if(!domains.length){const p=lzFirst(t,/url\s*:\s*'(\/ajaxfiles\.php\?file=\d+)'/);if(p)domains=[share.host+p];}
 if(!ajaxdata||!sign||!domains.length)throw new Error('蓝奏iframe缺少下载签名参数');
 for(const endpoint of domains){
  const data={action:'downprocess',websignkey:ajaxdata,signs:ajaxdata,sign,websign:'',kd,ves:1},body=Object.keys(data).map(k=>enc(k)+'='+enc(data[k])).join('&');
  const resp=await lzRequest(endpoint,{method:'POST',body,headers:{'Referer':share.host+'/'+file.fid,'Origin':share.host,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded','Accept':'application/json, text/javascript, */*; q=0.01'}});
  const j=resp.json();if(!j||String(j.zt)!=='1'||!j.dom||!j.url)continue;
  const dl=String(j.dom).replace(/\/$/,'')+'/file/'+String(j.url).replace(/^\//,'');
  let d=await lzRequest(dl,{headers:{'Referer':share.host+'/'+file.fid,'Accept-Language':'zh-CN,zh;q=0.9,en;q=0.8'},redirect:'manual'});
  for(let n=0;n<8;n++){const challenge=d.text.match(/arg1='([0-9A-Z]+)'/);if(!challenge)break;lzSetCookie(dl,lzAcw(challenge[1]));d=await lzRequest(dl,{headers:{'Referer':share.host+'/'+file.fid},redirect:'manual'});}
  const location=lzHeaderValue(d.headers,'location');if([301,302,303,307,308].includes(d.status)&&/^https?:\/\//i.test(location))return {parse:0,url:location,header:{'User-Agent':LZ_UA}};
  if(/down_r/.test(d.text)&&/ajax\.php/.test(d.text)){
   const f=lzFirst(d.text,/'file'\s*:\s*'([^']+)'/),sg=lzFirst(d.text,/'sign'\s*:\s*'([^']+)'/),el=lzFirst(d.text,/down_r\((\d+)\)/)||'2';
   if(f&&sg){const au=dl.split('?')[0].replace(/\/$/,'')+'/ajax.php',bd={file:f,el,sign:sg},bb=Object.keys(bd).map(k=>enc(k)+'='+enc(bd[k])).join('&'),v=await lzRequest(au,{method:'POST',body:bb,headers:{'Referer':dl,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded'}}),x=v.json();if(x&&String(x.zt)==='1'&&x.url)return {parse:0,url:x.url,header:{'User-Agent':LZ_UA}};}
  }
  if(d.json()&&d.json().url)return {parse:0,url:d.json().url,header:{'User-Agent':LZ_UA}};
 }
 throw new Error('蓝奏直链获取失败：挑战验证未通过或运行环境不支持读取重定向响应头');
}

async function play(id){
 let raw=txt(id);if(raw.startsWith(PREFIX))raw=raw.slice(PREFIX.length);
 if(!/^https?:\/\//i.test(raw))return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'播放地址为空或格式不正确'};
 const hit=playCache.get(raw);if(hit&&Date.now()-hit.at<300000)return {parse:0,url:hit.url,header:Object.assign({},hit.header||PLAY_HEADERS)};
 const lz=lanzouShare(raw);if(lz){try{const file=await lzList(lz),result=await lzPlay(lz,file);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'蓝奏云解析失败：'+txt(e&&e.message||e)}}}
 const fj=feijiShare(raw);if(fj){try{const files=await fjList(fj),file=files.find(x=>/\.(?:mp4|mkv|m4v|mov|ts|m3u8)$/i.test(x.name))||files[0],result=await fjPlay(fj,file);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'小飞机解析失败：'+txt(e&&e.message||e)}}}
 const yd=yidongShare(raw);if(yd){try{const result=await ydPlay(yd);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'移动云盘解析失败：'+txt(e&&e.message||e)}}}
 const share=panShare(raw);
 if(share){try{const result=await panSharePlay(share);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:(share.kind==='uc'?'UC':'夸克')+'解析失败：'+txt(e&&e.message||e)}}}
 const host=hostOf(raw);
 let url=/(?:^|\.)(?:cmecloud\.cn|pan\.wo\.cn|telecomjs\.com|189\.cn|yuntong\.pan|wo\.cn)$/i.test(host)?raw:await resolve4k(raw);
 if(url){playCache.set(raw,{at:Date.now(),url,header:Object.assign({},PLAY_HEADERS)});if(playCache.size>200)playCache.delete(playCache.keys().next().value)}
 return {parse:0,url:url||'',header:Object.assign({},PLAY_HEADERS),msg:url?'':'4K解析线路均未返回播放地址'};
}
async function homeContent(){return {class:await classes(),filters:{}}}
async function homeVideoContent(){const cs=await classes();if(!cs.length)return {list:[],page:1,pagecount:1,limit:30,total:0};const tid=txt(cs[0].type_id).replace(/^k4_/,'')||'1',d=await api('video',{tid,pg:'1',limit:'30'});return Object.assign({list:validVodItems(d)},pageMeta(d,1,30,1))}
async function categoryContent(tid,pg){const id=txt(tid&&typeof tid==='object'?(tid.type_id||tid.typeId||tid.id||tid.value):tid).replace(/^k4_/,'');if(!id)return {list:[],page:pageNumber(pg),pagecount:1,limit:18,total:0};const page=pageNumber(pg),d=await api('video',{tid:id,pg:String(page),limit:'18'});return Object.assign({list:validVodItems(d)},pageMeta(d,page,18,1))}
async function searchContent(wd,quick,pg){const page=pageNumber(pg),keyword=txt(wd).slice(0,120),d=await api('search',{text:keyword,wd:keyword,pg:String(page),page:String(page)}),list=validVodItems(d);
 if(typeof globalThis.GL_PAN_SEARCH_LIST==='function'){try{const extra=await globalThis.GL_PAN_SEARCH_LIST(txt(wd),{page,limit:18}),rows=Array.isArray(extra)?extra:(extra&&Array.isArray(extra.list)?extra.list:(extra&&Array.isArray(extra.results)?extra.results:[]));list.push(...rows.filter(x=>x&&(x.vod_id||x.id)).map(x=>({vod_id:'pan:'+txt(x.vod_id||x.id),vod_name:txt(x.vod_name||x.name||x.title),vod_pic:txt(x.vod_pic||x.pic||x.cover),vod_remarks:txt(x.vod_remarks||x.remarks||x.year)})));}catch(_){}}
 const seen=new Set(),merged=list.filter(x=>{const k=(x.vod_name+'|'+x.vod_id).toLowerCase();if(seen.has(k))return false;seen.add(k);return true});
 return Object.assign({list:merged},pageMeta(d,page,18,1))}
async function init(ext){classCache={at:0,value:[]};playCache.clear();detailCache.clear()}
async function home(filter){return homeContent(filter)}
async function category(tid,pg,filter,extend){return categoryContent(tid,pg)}
async function search(wd,quick,pg){return searchContent(wd,quick,pg)}
async function lazy(flag,id){return play(id)}
async function proxy(params){return [200,'text/plain','text/plain',{},'']}
const spider={init,home,homeContent,homeVideoContent,category,categoryContent,detail,search,searchContent,play,lazy,proxy,getName:()=> '4K专区',
 async diagnose(){const result={runtime:{req:typeof globalThis.req,request:typeof globalThis.request,fetch:typeof fetch,crypto:!!(globalThis.crypto&&globalThis.crypto.subtle),textEncoder:typeof TextEncoder,manualRedirectHeaders:typeof globalThis.req==='function'||typeof globalThis.request==='function'},panSearch:{detail:typeof globalThis.GL_PAN_SEARCH,list:typeof globalThis.GL_PAN_SEARCH_LIST},cms:[],classCount:0};for(const host of CMS_HOSTS){try{const q=await http(host+'/api.php/app/nav?token=',{headers:API_HEADERS,timeout:8000});result.cms.push({host,status:q.status,valid:!!q.json()});}catch(e){result.cms.push({host,error:String(e)})}}try{result.classCount=(await classes()).length}catch(e){result.classError=String(e)}return result;}
};
if(typeof module!=='undefined'&&module.exports)module.exports=spider;
if(typeof globalThis!=='undefined')globalThis.GL_GULU4K=spider;
+(raw.startsWith(PREFIX)?raw:PREFIX+raw)}).filter(x=>x.includes('
 const raw=txt(id).replace(/^k4:/,''),hit=detailCache.get(raw);
 if(hit&&Date.now()-hit.at<(hit.ttl||300000))return {list:[Object.assign({},hit.vod)]};
 const m=await meta(raw);if(!m.vod)return {list:[]};
 const v=Object.assign({},m.vod);let groups=m.groups.slice();
 if(typeof globalThis.GL_PAN_SEARCH==='function'){
  try{const extra=await globalThis.GL_PAN_SEARCH(txt(v.vod_name),{limit:3,budget:4500}),rows=Array.isArray(extra)?extra:(extra&&Array.isArray(extra.groups)?extra.groups:(extra&&Array.isArray(extra.list)?extra.list:(extra&&Array.isArray(extra.results)?extra.results:[])));groups=groups.concat(rows.filter(g=>g).map(g=>({name:txt(g.name||g.label||g.source||'网盘线路'),episodes:(Array.isArray(g.episodes)?g.episodes:Array.isArray(g.eps)?g.eps:[]).map(e=>typeof e==='string'?txt(e):txt(e&&e.name||'播放')+'$'+txt(e&&(e.url||e.play_url||e.playUrl||e.link||e.value))).filter(e=>e.includes('$')&&!e.endsWith('$none'))})));}catch(_){}
 }
 groups=uniqueGroups(groups);
 v.vod_play_from=groups.map(g=>g.name).join('$$$');
 v.vod_play_url=groups.map(g=>g.episodes.join('#')).join('$$$');
 if(!groups.length)v.vod_content=(txt(v.vod_content)+'\\n⚠ 当前片源没有筛选出可用播放线路；分类结果不代表已有可播放地址。').trim();
 detailCache.set(raw,{at:Date.now(),ttl:groups.length?300000:20000,vod:v});if(detailCache.size>80)detailCache.delete(detailCache.keys().next().value);
 return {list:[v]};
}

const PAN_UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';
const PAN_VIDEO=/\.(?:mp4|mkv|avi|mov|m4v|ts|m3u8|mpd|flv|wmv)(?:$|[?#])/i;
function panShare(raw){
 let m=txt(raw).match(/^https?:\/\/drive\.uc\.cn\/s\/([A-Za-z0-9]+)(?:\?.*?(?:pwd|passcode)=([\w-]+))?/i);
 if(m)return {kind:'uc',id:m[1],pwd:m[2]||''};
 m=txt(raw).match(/^https?:\/\/pan\.quark\.cn\/s\/([A-Za-z0-9]+)(?:\?.*?(?:pwd|passcode)=([\w-]+))?/i);
 if(m)return {kind:'quark',id:m[1],pwd:m[2]||''};
 return null;
}
async function panJson(url,body,headers){
 const r=await http(url,{method:body?'POST':'GET',headers:Object.assign({'User-Agent':PAN_UA,'Accept':'application/json','Content-Type':'application/json; charset=utf-8'},headers||{}),body:body?JSON.stringify(body):undefined,timeout:18000});
 if(r.status<200||r.status>=300)throw new Error('HTTP '+r.status);
 const d=asObject(r.json());if(!d)throw new Error('网盘返回非JSON');
 const root=asObject(d.data)||{},code=d.code??d.status??d.errno??root.code;
 if(code!=null&&!['0','1','200','0000','success'].includes(String(code).toLowerCase()))throw new Error(txt(d.message||d.msg||d.error||root.message||'网盘接口拒绝请求'));
 return d;
}
async function panSharePlay(share){
 const base=share.kind==='uc'?'https://pc-api.uc.cn/1/clouddrive':'https://drive-pc.quark.cn/1/clouddrive';
 const origin=share.kind==='uc'?'https://drive.uc.cn':'https://pan.quark.cn',headers={Referer:origin,Origin:origin};
 const token=await panJson(base+'/share/sharepage/token?__t='+Date.now(),{pwd_id:share.id,passcode:share.pwd},headers);
 const stoken=txt((asObject(token.data)||{}).stoken);
 if(!stoken)throw new Error('分享口令错误、分享失效或未返回 stoken');
 const found=[];
 async function walk(parent,depth){
  if(depth>8||found.length>=30)return;
  const url=base+'/share/sharepage/detail?'+(share.kind==='uc'?'pr=UCBrowser&fr=pc':'pr=ucpro&fr=pc')+'&pwd_id='+enc(share.id)+'&stoken='+enc(stoken)+'&pdir_fid='+enc(parent)+'&force=0&_page=1&_size=50&_sort=file_type%3Aasc%2Cfile_name%3Aasc';
  const page=await panJson(url,null,headers),items=(asObject(page.data)||{}).list;
  if(!Array.isArray(items))return;
  for(const it of items){
   if(it&&it.dir){await walk(txt(it.fid||'0'),depth+1);if(found.length>=30)return;}
   else if(it&&it.file&&(it.category===1||it.category===2||PAN_VIDEO.test(txt(it.file_name))))found.push(it);
  }
 }
 await walk('0',0);
 if(!found.length)throw new Error('分享目录中没有识别到视频文件');
 const f=found.find(x=>/\.(?:mp4|mkv|m4v|mov|ts)$/i.test(txt(x.file_name)))||found[0];
 const dl=await panJson(base+'/file/download?pr='+(share.kind==='uc'?'UCBrowser':'pc')+'&fr=wechat',{fids:[f.fid],fids_token:[f.share_fid_token],pwd_id:share.id,stoken,speedup_session:''},headers);
 const arr=Array.isArray(dl.data)?dl.data:[],url=txt(arr[0]&&arr[0].download_url);
 if(!/^https?:\/\//i.test(url))throw new Error('未返回可播放直链（可能需登录或分享权限不足）');
 const h={'User-Agent':PAN_UA,'Accept-Encoding':'identity',Referer:share.kind==='uc'?url+'\\\\':origin};
 return {parse:0,url,header:h};
}

const YD_BASE='https://share-kd-njs.yun.139.com/yun-share';
const YD_KEY=new TextEncoder().encode('PVGDwmcvfs1uV3d1');
const YD_HEADERS={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0','Accept':'application/json, text/plain, */*','Content-Type':'application/json;charset=UTF-8','X-Deviceinfo':'||9|12.27.0|firefox|140.0|12b780037221ab547c682223327dc9cd||linux unknow|1920X526|zh-CN|||','hcy-cool-flag':'1','CMS-DEVICE':'default','x-m4c-caller':'PC','X-Yun-Api-Version':'v1','Origin':'https://yun.139.com','Referer':'https://yun.139.com/'};
function yidongShare(raw){const m=txt(raw).match(/yun\.139\.com\/shareweb\/#?\/?w?\/?i\/([A-Za-z0-9]+)/i);return m?{kind:'139',id:m[1],pwd:(txt(raw).match(/[?&]pwd=([A-Za-z0-9]+)/i)||[])[1]||''}:null;}
function b64bytes(bytes){let bin='';for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);return btoa(bin);}
function unb64bytes(v){const bin=atob(v),out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out;}
async function ydCrypt(data,encrypt){
 if(!globalThis.crypto||!crypto.subtle)throw new Error('当前播放器JS环境不支持WebCrypto AES-CBC');
 const iv=encrypt?crypto.getRandomValues(new Uint8Array(16)):data.slice(0,16);
 const input=encrypt?new TextEncoder().encode(JSON.stringify(data)):data.slice(16);
 const key=await crypto.subtle.importKey('raw',YD_KEY,{name:'AES-CBC'},false,[encrypt?'encrypt':'decrypt']);
 const out=await crypto.subtle[encrypt?'encrypt':'decrypt']({name:'AES-CBC',iv},key,input);
 if(encrypt){const all=new Uint8Array(16+out.byteLength);all.set(iv);all.set(new Uint8Array(out),16);return b64bytes(all);}
 return JSON.parse(new TextDecoder().decode(out));
}
async function ydPost(path,payload){
 const body=await ydCrypt(payload,true);
 const r=await http(YD_BASE+path,{method:'POST',headers:YD_HEADERS,body,timeout:25000});
 if(r.status<200||r.status>=300)throw new Error('139接口HTTP '+r.status);
 let result;try{result=await ydCrypt(unb64bytes(txt(r.text)),false)}catch(e){throw new Error('139接口响应解密失败：'+txt(e&&e.message||e))}
 if(!result||typeof result!=='object')throw new Error('139接口返回格式异常');
 return result;
}
async function ydPlay(share){
 const listPath='/richlifeApp/devapp/IOutLink/getOutLinkInfoV6',contentPath='/richlifeApp/devapp/IOutLink/getContentInfoFromOutLink';
 const queue=[''],seen=new Set(),files=[];
 for(let depth=0;depth<4&&queue.length&&files.length<30;depth++){
  const next=[];
  for(const parent of queue.slice(0,8)){
   if(seen.has(parent))continue;seen.add(parent);
   const req={account:'',linkID:share.id,pCaID:parent||'root'};if(share.pwd)req.passwd=share.pwd;
   const page=await ydPost(listPath,{getOutLinkInfoReq:req}),data=page.data||{};
   for(const f of (data.coLst||[]))files.push(f);
   for(const d of (data.caLst||[]))if(d.caID)next.push(d.caID);
   if(files.length>=30)break;
  }
  queue.splice(0,queue.length,...next);
 }
 if(!files.length)throw new Error('139分享目录为空、提取码错误或分享已失效');
 const f=files.find(x=>/\.(?:mp4|m3u8|mkv|mov|ts|m4v|avi|mpd)$/i.test(txt(x.coName))||/^(?:mp4|m3u8|mkv|mov|ts|m4v|avi|mpd)$/i.test(txt(x.coSuffix)))||files[0];
 const info=await ydPost(contentPath,{getContentInfoFromOutLinkReq:{account:'',linkID:share.id,contentId:f.coID}});
 if(String(info.resultCode)!=='0')throw new Error(txt(info.resultDesc||info.message||'139文件详情请求失败'));
 const ci=(info.data||{}).contentInfo||{},url=txt(ci.presentHURL||ci.presentURL||ci.presentLURL);
 if(!/^https?:\/\//i.test(url))throw new Error('139未返回视频播放地址');
 let best=url;
 if(/\.m3u8(?:$|\?)/i.test(url)){
  try{const m=await http(url,{headers:{'User-Agent':YD_HEADERS['User-Agent'],Referer:YD_HEADERS.Referer},timeout:12000});
   const lines=m.text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);let area=-1;
   for(let n=0;n<lines.length;n++)if(lines[n].startsWith('#EXT-X-STREAM-INF')){const z=lines[n].match(/RESOLUTION=(\d+)x(\d+)/),a=z?Number(z[1])*Number(z[2]):0;if(lines[n+1]&&!lines[n+1].startsWith('#')&&a>area){area=a;best=new URL(lines[n+1],url).href;if(!lines[n+1].includes('?')&&url.includes('?'))best+='?'+url.split('?')[1];}}
  }catch(_){}
 }
 return {parse:0,url:best,header:{'User-Agent':YD_HEADERS['User-Agent'],Referer:YD_HEADERS.Referer}};
}

const FJ_API='https://api.feijipan.com/';
const FJ_KEY=new TextEncoder().encode('dingHao-disk-app');
const FJ_UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const FJ_HEADERS={'User-Agent':FJ_UA,'Accept':'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8','Accept-Language':'zh-CN,zh;q=0.9','sec-ch-ua':'"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"','sec-ch-ua-mobile':'?0','sec-ch-ua-platform':'"Windows"','Sec-Fetch-Dest':'document','Sec-Fetch-Mode':'navigate','Sec-Fetch-Site':'same-site','Sec-Fetch-User':'?1','Upgrade-Insecure-Requests':'1'};
function feijiShare(raw){const m=txt(raw).match(/^https?:\/\/share\.feijipan\.com\/s\/([A-Za-z0-9]+)/i);return m?{kind:'feiji',id:m[1]}:null;}
function randomFjId(){const a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';let out='';for(let i=0;i<20;i++)out+=a[Math.floor(Math.random()*a.length)];return out;}
function hexBytes(v){return Array.from(v,x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();}
async function fjEcbHex(value){
 if(!globalThis.crypto||!crypto.subtle)throw new Error('当前播放器环境不支持WebCrypto AES');
 const raw=new TextEncoder().encode(String(value)),pad=16-raw.length%16,input=new Uint8Array(raw.length+pad);input.set(raw);input.fill(pad,raw.length);
 const key=await crypto.subtle.importKey('raw',FJ_KEY,{name:'AES-CBC'},false,['encrypt']),iv=new Uint8Array(16),out=[];
 for(let i=0;i<input.length;i+=16){const block=input.slice(i,i+16),encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-CBC',iv},key,block));out.push(...encrypted.slice(0,16));}
 return hexBytes(out);
}
function fjQuery(params){return Object.keys(params).map(k=>enc(k)+'='+enc(params[k])).join('&');}
async function fjList(share){
 const uuid=randomFjId(),p={devType:6,devModel:'Chrome',uuid,extra:2,timestamp:await fjEcbHex(String(Date.now())),shareId:share.id,type:0,offset:1,limit:110,referer:''};
 const h=Object.assign({},FJ_HEADERS,{Referer:'https://share.feijipan.com/',Origin:'https://share.feijipan.com',appToken:''});
 const r=await http(FJ_API+'ws/recommend/list?'+fjQuery(p),{method:'POST',headers:h,timeout:20000});
 if(r.status<200||r.status>=300)throw new Error('小飞机列表接口HTTP '+r.status);
 const d=asObject(r.json());if(!d||!['0','None'].includes(String(d.status)))throw new Error(txt(d&&(d.message||d.msg||d.info))||'小飞机分享无效或接口拒绝请求');
 const files=[];for(const group of Array.isArray(d.list)?d.list:[])for(const f of Array.isArray(group.fileList)?group.fileList:[])files.push({fid:txt(f.fileId),name:txt(f.fileName),uuid});
 if(!files.length)throw new Error('小飞机分享目录没有文件');
 return files;
}
async function fjPlay(share,file){
 const uuid=file.uuid||randomFjId(),ms=String(Date.now()),p={downloadId:await fjEcbHex(file.fid+'|'),enable:1,devType:6,uuid,timestamp:await fjEcbHex(ms),auth:await fjEcbHex(file.fid+'|'+ms),shareId:share.id};
 const h=Object.assign({},FJ_HEADERS,{Referer:'https://share.feijipan.com/s/'+share.id,appToken:''});
 const r=await http(FJ_API+'ws/file/redirect?'+fjQuery(p),{headers:h,timeout:20000,redirect:'manual'});
 const location=lzHeaderValue(r.headers,'location');
 if([301,302,303,307,308].includes(r.status)&&/^https?:\/\//i.test(location))return {parse:0,url:location,header:{'User-Agent':FJ_UA}};
 throw new Error('小飞机没有返回302播放直链（可能分享失效、接口风控或运行环境不支持手动重定向）');
}

const LZ_BOX=[6,28,34,31,33,18,30,23,9,8,19,38,17,24,0,5,32,21,10,22,25,14,15,3,16,27,13,35,2,29,11,26,4,36,1,39,37,7,20,12],LZ_MASK='3000176000856006061501533003690027800375';
const LZ_UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.39 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.39';
const lzCookies=new Map();
function lanzouShare(raw){const m=txt(raw).match(/^(https?:\/\/([a-z0-9.-]*lanzou[a-z]*\.(?:com|net|org|cn)))\/([^/?#\s]+)/i);return m?{kind:'lanzou',host:m[1],id:m[3],pwd:(txt(raw).match(/[?&]pwd=([A-Za-z0-9]+)/i)||[])[1]||''}:null;}
function lzCookie(host){return lzCookies.get(hostOf(host))||'';}
function lzSetCookie(host,value){if(value)lzCookies.set(hostOf(host),'acw_sc__v2='+value);}
function lzAcw(arg){const box=new Array(arg.length).fill('\0');for(let i=0;i<LZ_BOX.length;i++){const j=LZ_BOX[i];if(j<box.length)box[j]=arg.charCodeAt(i)||0;}let out='';for(let i=0;i<Math.min(box.length,LZ_MASK.length)-1;i+=2){const a=parseInt(String.fromCharCode(box[i],box[i+1]),16),b=parseInt(LZ_MASK.slice(i,i+2),16);if(!Number.isFinite(a)||!Number.isFinite(b))break;out+=((a^b).toString(16).padStart(2,'0'));}return out;}
function lzHeaderValue(headers,name){if(!headers)return '';if(typeof headers.get==='function')return headers.get(name)||headers.get(name.toLowerCase())||'';const want=String(name).toLowerCase();for(const k of Object.keys(headers))if(k.toLowerCase()===want)return headers[k];return '';}
async function lzRequest(url,options){
 const opt=options||{},host=hostOf(url),headers=Object.assign({'User-Agent':LZ_UA,'Accept':'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8','Accept-Language':'zh-CN,zh;q=0.9,en;q=0.8','Sec-Fetch-Dest':'document','Sec-Fetch-Mode':'navigate','Sec-Fetch-Site':'same-origin','Upgrade-Insecure-Requests':'1'},opt.headers||{});
 const ck=lzCookie(url);if(ck&&!headers.Cookie&&!headers.cookie)headers.Cookie=ck;
 const r=await http(url,{method:opt.method||'GET',headers,body:opt.body,timeout:20000,redirect:opt.redirect||'follow'});
 const set=lzHeaderValue(r.headers,'set-cookie');if(set){const m=set.match(/acw_sc__v2=([^;]+)/);if(m)lzSetCookie(url,m[1]);}
 return r;
}
async function lzGetHtml(url,referer){
 let r=await lzRequest(url,{headers:referer?{Referer:referer}:{}}),t=r.text;
 for(let i=0;i<8;i++){const m=t.match(/arg1='([0-9A-Z]+)'/);if(!m)break;lzSetCookie(url,lzAcw(m[1]));r=await lzRequest(url,{headers:referer?{Referer:referer}:{}});t=r.text;}
 return {status:r.status,text:t,headers:r.headers};
}
function lzFirst(text,pattern){const m=text.match(pattern);return m?m[1]:'';}
async function lzList(share){
 const page=await lzGetHtml(share.host+'/'+share.id,share.host+'/'),t=page.text;
 if(/取消分享|来晚啦/.test(t))throw new Error('蓝奏分享已失效');
 if(/filemoreajax\.php|pwdload|passwddiv/.test(t)){
  const vars={};for(const m of t.matchAll(/var\s+(\w+)\s*=\s*'([^']*)'/g))vars[m[1]]=m[2];
  const fid=lzFirst(t,/file=(\d+)/),uid=lzFirst(t,/'uid'\s*:\s*'([^']*)'/),puid=lzFirst(t,/'puid'\s*:\s*'([^']*)'/),tv=lzFirst(t,/'t'\s*:\s*(\w+)/),kv=lzFirst(t,/'k'\s*:\s*(\w+)/);
  if(!fid)throw new Error('蓝奏提取码页面结构无法识别');
  if(!share.pwd)throw new Error('蓝奏分享需要提取码，请在分享链接中附带 ?pwd=提取码');
  const data={lx:2,fid,uid,puid,pg:1,rep:0,t:vars[tv]||'',k:vars[kv]||'',up:1,ls:1,pwd:share.pwd};
  const body=Object.keys(data).map(k=>enc(k)+'='+enc(data[k])).join('&');
  const q=await lzRequest(share.host+'/filemoreajax.php?file='+enc(fid),{method:'POST',body,headers:{'Referer':share.host+'/'+share.id,'Origin':share.host,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded','Accept':'application/json, text/javascript, */*; q=0.01'}});
  const j=q.json();if(!j||!['1','6'].includes(String(j.zt)))throw new Error(String(j&&j.zt)==='3'?'蓝奏提取码错误':'蓝奏文件列表获取失败：'+txt(j&&j.info));
  const f=(j.text||[]).find(x=>/\.(mp4|mkv|m4v|mov|ts|m3u8)$/i.test(txt(x.name_all)))||(j.text||[])[0];if(!f)throw new Error('蓝奏分享目录没有文件');return {fid:txt(f.id),name:txt(f.name_all)};
 }
 const iframe=lzFirst(t,/<iframe[^>]*src="([^"]+)"/i);if(iframe)return {fid:share.id,name:lzFirst(t,/<title>(.*?)<\/title>/i)||share.id};
 throw new Error('蓝奏分享页面结构无法识别');
}
async function lzPlay(share,file){
 const filePage=await lzGetHtml(share.host+'/'+file.fid,share.host+'/'+share.id),src=lzFirst(filePage.text,/<iframe[^>]*src="([^"]+)"/i);
 if(!src)throw new Error('蓝奏文件页没有iframe');
 const iframeUrl=/^https?:\/\//i.test(src)?src:share.host+(src.startsWith('/')?'':'/')+src;
 const iframe=await lzGetHtml(iframeUrl,share.host+'/'+file.fid),t=iframe.text;
 const ajaxdata=lzFirst(t,/var\s+ajaxdata\s*=\s*'([^']*)'/),sign=lzFirst(t,/var\s+wp_sign\s*=\s*'([^']*)'/),kd=lzFirst(t,/var\s+kdns\s*=\s*(\d+)/)||'0';
 let domains=[lzFirst(t,/var\s+domain1\s*=\s*'([^']*)'/),lzFirst(t,/var\s+domain2\s*=\s*'([^']*)'/)].filter(Boolean);
 if(!domains.length){const p=lzFirst(t,/url\s*:\s*'(\/ajaxfiles\.php\?file=\d+)'/);if(p)domains=[share.host+p];}
 if(!ajaxdata||!sign||!domains.length)throw new Error('蓝奏iframe缺少下载签名参数');
 for(const endpoint of domains){
  const data={action:'downprocess',websignkey:ajaxdata,signs:ajaxdata,sign,websign:'',kd,ves:1},body=Object.keys(data).map(k=>enc(k)+'='+enc(data[k])).join('&');
  const resp=await lzRequest(endpoint,{method:'POST',body,headers:{'Referer':share.host+'/'+file.fid,'Origin':share.host,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded','Accept':'application/json, text/javascript, */*; q=0.01'}});
  const j=resp.json();if(!j||String(j.zt)!=='1'||!j.dom||!j.url)continue;
  const dl=String(j.dom).replace(/\/$/,'')+'/file/'+String(j.url).replace(/^\//,'');
  let d=await lzRequest(dl,{headers:{'Referer':share.host+'/'+file.fid,'Accept-Language':'zh-CN,zh;q=0.9,en;q=0.8'},redirect:'manual'});
  for(let n=0;n<8;n++){const challenge=d.text.match(/arg1='([0-9A-Z]+)'/);if(!challenge)break;lzSetCookie(dl,lzAcw(challenge[1]));d=await lzRequest(dl,{headers:{'Referer':share.host+'/'+file.fid},redirect:'manual'});}
  const location=lzHeaderValue(d.headers,'location');if([301,302,303,307,308].includes(d.status)&&/^https?:\/\//i.test(location))return {parse:0,url:location,header:{'User-Agent':LZ_UA}};
  if(/down_r/.test(d.text)&&/ajax\.php/.test(d.text)){
   const f=lzFirst(d.text,/'file'\s*:\s*'([^']+)'/),sg=lzFirst(d.text,/'sign'\s*:\s*'([^']+)'/),el=lzFirst(d.text,/down_r\((\d+)\)/)||'2';
   if(f&&sg){const au=dl.split('?')[0].replace(/\/$/,'')+'/ajax.php',bd={file:f,el,sign:sg},bb=Object.keys(bd).map(k=>enc(k)+'='+enc(bd[k])).join('&'),v=await lzRequest(au,{method:'POST',body:bb,headers:{'Referer':dl,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded'}}),x=v.json();if(x&&String(x.zt)==='1'&&x.url)return {parse:0,url:x.url,header:{'User-Agent':LZ_UA}};}
  }
  if(d.json()&&d.json().url)return {parse:0,url:d.json().url,header:{'User-Agent':LZ_UA}};
 }
 throw new Error('蓝奏直链获取失败：挑战验证未通过或运行环境不支持读取重定向响应头');
}

async function play(id){
 let raw=txt(id);if(raw.startsWith(PREFIX))raw=raw.slice(PREFIX.length);
 if(!/^https?:\/\//i.test(raw))return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'播放地址为空或格式不正确'};
 const hit=playCache.get(raw);if(hit&&Date.now()-hit.at<300000)return {parse:0,url:hit.url,header:Object.assign({},hit.header||PLAY_HEADERS)};
 const lz=lanzouShare(raw);if(lz){try{const file=await lzList(lz),result=await lzPlay(lz,file);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'蓝奏云解析失败：'+txt(e&&e.message||e)}}}
 const fj=feijiShare(raw);if(fj){try{const files=await fjList(fj),file=files.find(x=>/\.(?:mp4|mkv|m4v|mov|ts|m3u8)$/i.test(x.name))||files[0],result=await fjPlay(fj,file);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'小飞机解析失败：'+txt(e&&e.message||e)}}}
 const yd=yidongShare(raw);if(yd){try{const result=await ydPlay(yd);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'移动云盘解析失败：'+txt(e&&e.message||e)}}}
 const share=panShare(raw);
 if(share){try{const result=await panSharePlay(share);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:(share.kind==='uc'?'UC':'夸克')+'解析失败：'+txt(e&&e.message||e)}}}
 const host=hostOf(raw);
 let url=/(?:^|\.)(?:cmecloud\.cn|pan\.wo\.cn|telecomjs\.com|189\.cn|yuntong\.pan|wo\.cn)$/i.test(host)?raw:await resolve4k(raw);
 if(url){playCache.set(raw,{at:Date.now(),url,header:Object.assign({},PLAY_HEADERS)});if(playCache.size>200)playCache.delete(playCache.keys().next().value)}
 return {parse:0,url:url||'',header:Object.assign({},PLAY_HEADERS),msg:url?'':'4K解析线路均未返回播放地址'};
}
async function homeContent(){return {class:await classes(),filters:{}}}
async function homeVideoContent(){const cs=await classes();if(!cs.length)return {list:[],page:1,pagecount:1,limit:30,total:0};const tid=txt(cs[0].type_id).replace(/^k4_/,'')||'1',d=await api('video',{tid,pg:'1',limit:'30'});return Object.assign({list:validVodItems(d)},pageMeta(d,1,30,1))}
async function categoryContent(tid,pg){const id=txt(tid&&typeof tid==='object'?(tid.type_id||tid.typeId||tid.id||tid.value):tid).replace(/^k4_/,'');if(!id)return {list:[],page:pageNumber(pg),pagecount:1,limit:18,total:0};const page=pageNumber(pg),d=await api('video',{tid:id,pg:String(page),limit:'18'});return Object.assign({list:validVodItems(d)},pageMeta(d,page,18,1))}
async function searchContent(wd,quick,pg){const page=pageNumber(pg),keyword=txt(wd).slice(0,120),d=await api('search',{text:keyword,wd:keyword,pg:String(page),page:String(page)}),list=validVodItems(d);
 if(typeof globalThis.GL_PAN_SEARCH_LIST==='function'){try{const extra=await globalThis.GL_PAN_SEARCH_LIST(txt(wd),{page,limit:18}),rows=Array.isArray(extra)?extra:(extra&&Array.isArray(extra.list)?extra.list:(extra&&Array.isArray(extra.results)?extra.results:[]));list.push(...rows.filter(x=>x&&(x.vod_id||x.id)).map(x=>({vod_id:'pan:'+txt(x.vod_id||x.id),vod_name:txt(x.vod_name||x.name||x.title),vod_pic:txt(x.vod_pic||x.pic||x.cover),vod_remarks:txt(x.vod_remarks||x.remarks||x.year)})));}catch(_){}}
 const seen=new Set(),merged=list.filter(x=>{const k=(x.vod_name+'|'+x.vod_id).toLowerCase();if(seen.has(k))return false;seen.add(k);return true});
 return Object.assign({list:merged},pageMeta(d,page,18,1))}
async function init(ext){classCache={at:0,value:[]};playCache.clear();detailCache.clear()}
async function home(filter){return homeContent(filter)}
async function category(tid,pg,filter,extend){return categoryContent(tid,pg)}
async function search(wd,quick,pg){return searchContent(wd,quick,pg)}
async function lazy(flag,id){return play(id)}
async function proxy(params){return [200,'text/plain','text/plain',{},'']}
const spider={init,home,homeContent,homeVideoContent,category,categoryContent,detail,search,searchContent,play,lazy,proxy,getName:()=> '4K专区',
 async diagnose(){const result={runtime:{req:typeof globalThis.req,request:typeof globalThis.request,fetch:typeof fetch,crypto:!!(globalThis.crypto&&globalThis.crypto.subtle),textEncoder:typeof TextEncoder,manualRedirectHeaders:typeof globalThis.req==='function'||typeof globalThis.request==='function'},panSearch:{detail:typeof globalThis.GL_PAN_SEARCH,list:typeof globalThis.GL_PAN_SEARCH_LIST},cms:[],classCount:0};for(const host of CMS_HOSTS){try{const q=await http(host+'/api.php/app/nav?token=',{headers:API_HEADERS,timeout:8000});result.cms.push({host,status:q.status,valid:!!q.json()});}catch(e){result.cms.push({host,error:String(e)})}}try{result.classCount=(await classes()).length}catch(e){result.classError=String(e)}return result;}
};
if(typeof module!=='undefined'&&module.exports)module.exports=spider;
if(typeof globalThis!=='undefined')globalThis.GL_GULU4K=spider;
)&&!x.endsWith('
 const raw=txt(id).replace(/^k4:/,''),hit=detailCache.get(raw);
 if(hit&&Date.now()-hit.at<(hit.ttl||300000))return {list:[Object.assign({},hit.vod)]};
 const m=await meta(raw);if(!m.vod)return {list:[]};
 const v=Object.assign({},m.vod);let groups=m.groups.slice();
 if(typeof globalThis.GL_PAN_SEARCH==='function'){
  try{const extra=await globalThis.GL_PAN_SEARCH(txt(v.vod_name),{limit:3,budget:4500}),rows=Array.isArray(extra)?extra:(extra&&Array.isArray(extra.groups)?extra.groups:(extra&&Array.isArray(extra.list)?extra.list:(extra&&Array.isArray(extra.results)?extra.results:[])));groups=groups.concat(rows.filter(g=>g).map(g=>({name:txt(g.name||g.label||g.source||'网盘线路'),episodes:(Array.isArray(g.episodes)?g.episodes:Array.isArray(g.eps)?g.eps:[]).map(e=>typeof e==='string'?txt(e):txt(e&&e.name||'播放')+'$'+txt(e&&(e.url||e.play_url||e.playUrl||e.link||e.value))).filter(e=>e.includes('$')&&!e.endsWith('$none'))})));}catch(_){}
 }
 groups=uniqueGroups(groups);
 v.vod_play_from=groups.map(g=>g.name).join('$$$');
 v.vod_play_url=groups.map(g=>g.episodes.join('#')).join('$$$');
 if(!groups.length)v.vod_content=(txt(v.vod_content)+'\\n⚠ 当前片源没有筛选出可用播放线路；分类结果不代表已有可播放地址。').trim();
 detailCache.set(raw,{at:Date.now(),ttl:groups.length?300000:20000,vod:v});if(detailCache.size>80)detailCache.delete(detailCache.keys().next().value);
 return {list:[v]};
}

const PAN_UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';
const PAN_VIDEO=/\.(?:mp4|mkv|avi|mov|m4v|ts|m3u8|mpd|flv|wmv)(?:$|[?#])/i;
function panShare(raw){
 let m=txt(raw).match(/^https?:\/\/drive\.uc\.cn\/s\/([A-Za-z0-9]+)(?:\?.*?(?:pwd|passcode)=([\w-]+))?/i);
 if(m)return {kind:'uc',id:m[1],pwd:m[2]||''};
 m=txt(raw).match(/^https?:\/\/pan\.quark\.cn\/s\/([A-Za-z0-9]+)(?:\?.*?(?:pwd|passcode)=([\w-]+))?/i);
 if(m)return {kind:'quark',id:m[1],pwd:m[2]||''};
 return null;
}
async function panJson(url,body,headers){
 const r=await http(url,{method:body?'POST':'GET',headers:Object.assign({'User-Agent':PAN_UA,'Accept':'application/json','Content-Type':'application/json; charset=utf-8'},headers||{}),body:body?JSON.stringify(body):undefined,timeout:18000});
 if(r.status<200||r.status>=300)throw new Error('HTTP '+r.status);
 const d=asObject(r.json());if(!d)throw new Error('网盘返回非JSON');
 const root=asObject(d.data)||{},code=d.code??d.status??d.errno??root.code;
 if(code!=null&&!['0','1','200','0000','success'].includes(String(code).toLowerCase()))throw new Error(txt(d.message||d.msg||d.error||root.message||'网盘接口拒绝请求'));
 return d;
}
async function panSharePlay(share){
 const base=share.kind==='uc'?'https://pc-api.uc.cn/1/clouddrive':'https://drive-pc.quark.cn/1/clouddrive';
 const origin=share.kind==='uc'?'https://drive.uc.cn':'https://pan.quark.cn',headers={Referer:origin,Origin:origin};
 const token=await panJson(base+'/share/sharepage/token?__t='+Date.now(),{pwd_id:share.id,passcode:share.pwd},headers);
 const stoken=txt((asObject(token.data)||{}).stoken);
 if(!stoken)throw new Error('分享口令错误、分享失效或未返回 stoken');
 const found=[];
 async function walk(parent,depth){
  if(depth>8||found.length>=30)return;
  const url=base+'/share/sharepage/detail?'+(share.kind==='uc'?'pr=UCBrowser&fr=pc':'pr=ucpro&fr=pc')+'&pwd_id='+enc(share.id)+'&stoken='+enc(stoken)+'&pdir_fid='+enc(parent)+'&force=0&_page=1&_size=50&_sort=file_type%3Aasc%2Cfile_name%3Aasc';
  const page=await panJson(url,null,headers),items=(asObject(page.data)||{}).list;
  if(!Array.isArray(items))return;
  for(const it of items){
   if(it&&it.dir){await walk(txt(it.fid||'0'),depth+1);if(found.length>=30)return;}
   else if(it&&it.file&&(it.category===1||it.category===2||PAN_VIDEO.test(txt(it.file_name))))found.push(it);
  }
 }
 await walk('0',0);
 if(!found.length)throw new Error('分享目录中没有识别到视频文件');
 const f=found.find(x=>/\.(?:mp4|mkv|m4v|mov|ts)$/i.test(txt(x.file_name)))||found[0];
 const dl=await panJson(base+'/file/download?pr='+(share.kind==='uc'?'UCBrowser':'pc')+'&fr=wechat',{fids:[f.fid],fids_token:[f.share_fid_token],pwd_id:share.id,stoken,speedup_session:''},headers);
 const arr=Array.isArray(dl.data)?dl.data:[],url=txt(arr[0]&&arr[0].download_url);
 if(!/^https?:\/\//i.test(url))throw new Error('未返回可播放直链（可能需登录或分享权限不足）');
 const h={'User-Agent':PAN_UA,'Accept-Encoding':'identity',Referer:share.kind==='uc'?url+'\\\\':origin};
 return {parse:0,url,header:h};
}

const YD_BASE='https://share-kd-njs.yun.139.com/yun-share';
const YD_KEY=new TextEncoder().encode('PVGDwmcvfs1uV3d1');
const YD_HEADERS={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0','Accept':'application/json, text/plain, */*','Content-Type':'application/json;charset=UTF-8','X-Deviceinfo':'||9|12.27.0|firefox|140.0|12b780037221ab547c682223327dc9cd||linux unknow|1920X526|zh-CN|||','hcy-cool-flag':'1','CMS-DEVICE':'default','x-m4c-caller':'PC','X-Yun-Api-Version':'v1','Origin':'https://yun.139.com','Referer':'https://yun.139.com/'};
function yidongShare(raw){const m=txt(raw).match(/yun\.139\.com\/shareweb\/#?\/?w?\/?i\/([A-Za-z0-9]+)/i);return m?{kind:'139',id:m[1],pwd:(txt(raw).match(/[?&]pwd=([A-Za-z0-9]+)/i)||[])[1]||''}:null;}
function b64bytes(bytes){let bin='';for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);return btoa(bin);}
function unb64bytes(v){const bin=atob(v),out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out;}
async function ydCrypt(data,encrypt){
 if(!globalThis.crypto||!crypto.subtle)throw new Error('当前播放器JS环境不支持WebCrypto AES-CBC');
 const iv=encrypt?crypto.getRandomValues(new Uint8Array(16)):data.slice(0,16);
 const input=encrypt?new TextEncoder().encode(JSON.stringify(data)):data.slice(16);
 const key=await crypto.subtle.importKey('raw',YD_KEY,{name:'AES-CBC'},false,[encrypt?'encrypt':'decrypt']);
 const out=await crypto.subtle[encrypt?'encrypt':'decrypt']({name:'AES-CBC',iv},key,input);
 if(encrypt){const all=new Uint8Array(16+out.byteLength);all.set(iv);all.set(new Uint8Array(out),16);return b64bytes(all);}
 return JSON.parse(new TextDecoder().decode(out));
}
async function ydPost(path,payload){
 const body=await ydCrypt(payload,true);
 const r=await http(YD_BASE+path,{method:'POST',headers:YD_HEADERS,body,timeout:25000});
 if(r.status<200||r.status>=300)throw new Error('139接口HTTP '+r.status);
 let result;try{result=await ydCrypt(unb64bytes(txt(r.text)),false)}catch(e){throw new Error('139接口响应解密失败：'+txt(e&&e.message||e))}
 if(!result||typeof result!=='object')throw new Error('139接口返回格式异常');
 return result;
}
async function ydPlay(share){
 const listPath='/richlifeApp/devapp/IOutLink/getOutLinkInfoV6',contentPath='/richlifeApp/devapp/IOutLink/getContentInfoFromOutLink';
 const queue=[''],seen=new Set(),files=[];
 for(let depth=0;depth<4&&queue.length&&files.length<30;depth++){
  const next=[];
  for(const parent of queue.slice(0,8)){
   if(seen.has(parent))continue;seen.add(parent);
   const req={account:'',linkID:share.id,pCaID:parent||'root'};if(share.pwd)req.passwd=share.pwd;
   const page=await ydPost(listPath,{getOutLinkInfoReq:req}),data=page.data||{};
   for(const f of (data.coLst||[]))files.push(f);
   for(const d of (data.caLst||[]))if(d.caID)next.push(d.caID);
   if(files.length>=30)break;
  }
  queue.splice(0,queue.length,...next);
 }
 if(!files.length)throw new Error('139分享目录为空、提取码错误或分享已失效');
 const f=files.find(x=>/\.(?:mp4|m3u8|mkv|mov|ts|m4v|avi|mpd)$/i.test(txt(x.coName))||/^(?:mp4|m3u8|mkv|mov|ts|m4v|avi|mpd)$/i.test(txt(x.coSuffix)))||files[0];
 const info=await ydPost(contentPath,{getContentInfoFromOutLinkReq:{account:'',linkID:share.id,contentId:f.coID}});
 if(String(info.resultCode)!=='0')throw new Error(txt(info.resultDesc||info.message||'139文件详情请求失败'));
 const ci=(info.data||{}).contentInfo||{},url=txt(ci.presentHURL||ci.presentURL||ci.presentLURL);
 if(!/^https?:\/\//i.test(url))throw new Error('139未返回视频播放地址');
 let best=url;
 if(/\.m3u8(?:$|\?)/i.test(url)){
  try{const m=await http(url,{headers:{'User-Agent':YD_HEADERS['User-Agent'],Referer:YD_HEADERS.Referer},timeout:12000});
   const lines=m.text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);let area=-1;
   for(let n=0;n<lines.length;n++)if(lines[n].startsWith('#EXT-X-STREAM-INF')){const z=lines[n].match(/RESOLUTION=(\d+)x(\d+)/),a=z?Number(z[1])*Number(z[2]):0;if(lines[n+1]&&!lines[n+1].startsWith('#')&&a>area){area=a;best=new URL(lines[n+1],url).href;if(!lines[n+1].includes('?')&&url.includes('?'))best+='?'+url.split('?')[1];}}
  }catch(_){}
 }
 return {parse:0,url:best,header:{'User-Agent':YD_HEADERS['User-Agent'],Referer:YD_HEADERS.Referer}};
}

const FJ_API='https://api.feijipan.com/';
const FJ_KEY=new TextEncoder().encode('dingHao-disk-app');
const FJ_UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const FJ_HEADERS={'User-Agent':FJ_UA,'Accept':'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8','Accept-Language':'zh-CN,zh;q=0.9','sec-ch-ua':'"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"','sec-ch-ua-mobile':'?0','sec-ch-ua-platform':'"Windows"','Sec-Fetch-Dest':'document','Sec-Fetch-Mode':'navigate','Sec-Fetch-Site':'same-site','Sec-Fetch-User':'?1','Upgrade-Insecure-Requests':'1'};
function feijiShare(raw){const m=txt(raw).match(/^https?:\/\/share\.feijipan\.com\/s\/([A-Za-z0-9]+)/i);return m?{kind:'feiji',id:m[1]}:null;}
function randomFjId(){const a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';let out='';for(let i=0;i<20;i++)out+=a[Math.floor(Math.random()*a.length)];return out;}
function hexBytes(v){return Array.from(v,x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();}
async function fjEcbHex(value){
 if(!globalThis.crypto||!crypto.subtle)throw new Error('当前播放器环境不支持WebCrypto AES');
 const raw=new TextEncoder().encode(String(value)),pad=16-raw.length%16,input=new Uint8Array(raw.length+pad);input.set(raw);input.fill(pad,raw.length);
 const key=await crypto.subtle.importKey('raw',FJ_KEY,{name:'AES-CBC'},false,['encrypt']),iv=new Uint8Array(16),out=[];
 for(let i=0;i<input.length;i+=16){const block=input.slice(i,i+16),encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-CBC',iv},key,block));out.push(...encrypted.slice(0,16));}
 return hexBytes(out);
}
function fjQuery(params){return Object.keys(params).map(k=>enc(k)+'='+enc(params[k])).join('&');}
async function fjList(share){
 const uuid=randomFjId(),p={devType:6,devModel:'Chrome',uuid,extra:2,timestamp:await fjEcbHex(String(Date.now())),shareId:share.id,type:0,offset:1,limit:110,referer:''};
 const h=Object.assign({},FJ_HEADERS,{Referer:'https://share.feijipan.com/',Origin:'https://share.feijipan.com',appToken:''});
 const r=await http(FJ_API+'ws/recommend/list?'+fjQuery(p),{method:'POST',headers:h,timeout:20000});
 if(r.status<200||r.status>=300)throw new Error('小飞机列表接口HTTP '+r.status);
 const d=asObject(r.json());if(!d||!['0','None'].includes(String(d.status)))throw new Error(txt(d&&(d.message||d.msg||d.info))||'小飞机分享无效或接口拒绝请求');
 const files=[];for(const group of Array.isArray(d.list)?d.list:[])for(const f of Array.isArray(group.fileList)?group.fileList:[])files.push({fid:txt(f.fileId),name:txt(f.fileName),uuid});
 if(!files.length)throw new Error('小飞机分享目录没有文件');
 return files;
}
async function fjPlay(share,file){
 const uuid=file.uuid||randomFjId(),ms=String(Date.now()),p={downloadId:await fjEcbHex(file.fid+'|'),enable:1,devType:6,uuid,timestamp:await fjEcbHex(ms),auth:await fjEcbHex(file.fid+'|'+ms),shareId:share.id};
 const h=Object.assign({},FJ_HEADERS,{Referer:'https://share.feijipan.com/s/'+share.id,appToken:''});
 const r=await http(FJ_API+'ws/file/redirect?'+fjQuery(p),{headers:h,timeout:20000,redirect:'manual'});
 const location=lzHeaderValue(r.headers,'location');
 if([301,302,303,307,308].includes(r.status)&&/^https?:\/\//i.test(location))return {parse:0,url:location,header:{'User-Agent':FJ_UA}};
 throw new Error('小飞机没有返回302播放直链（可能分享失效、接口风控或运行环境不支持手动重定向）');
}

const LZ_BOX=[6,28,34,31,33,18,30,23,9,8,19,38,17,24,0,5,32,21,10,22,25,14,15,3,16,27,13,35,2,29,11,26,4,36,1,39,37,7,20,12],LZ_MASK='3000176000856006061501533003690027800375';
const LZ_UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.39 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.39';
const lzCookies=new Map();
function lanzouShare(raw){const m=txt(raw).match(/^(https?:\/\/([a-z0-9.-]*lanzou[a-z]*\.(?:com|net|org|cn)))\/([^/?#\s]+)/i);return m?{kind:'lanzou',host:m[1],id:m[3],pwd:(txt(raw).match(/[?&]pwd=([A-Za-z0-9]+)/i)||[])[1]||''}:null;}
function lzCookie(host){return lzCookies.get(hostOf(host))||'';}
function lzSetCookie(host,value){if(value)lzCookies.set(hostOf(host),'acw_sc__v2='+value);}
function lzAcw(arg){const box=new Array(arg.length).fill('\0');for(let i=0;i<LZ_BOX.length;i++){const j=LZ_BOX[i];if(j<box.length)box[j]=arg.charCodeAt(i)||0;}let out='';for(let i=0;i<Math.min(box.length,LZ_MASK.length)-1;i+=2){const a=parseInt(String.fromCharCode(box[i],box[i+1]),16),b=parseInt(LZ_MASK.slice(i,i+2),16);if(!Number.isFinite(a)||!Number.isFinite(b))break;out+=((a^b).toString(16).padStart(2,'0'));}return out;}
function lzHeaderValue(headers,name){if(!headers)return '';if(typeof headers.get==='function')return headers.get(name)||headers.get(name.toLowerCase())||'';const want=String(name).toLowerCase();for(const k of Object.keys(headers))if(k.toLowerCase()===want)return headers[k];return '';}
async function lzRequest(url,options){
 const opt=options||{},host=hostOf(url),headers=Object.assign({'User-Agent':LZ_UA,'Accept':'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8','Accept-Language':'zh-CN,zh;q=0.9,en;q=0.8','Sec-Fetch-Dest':'document','Sec-Fetch-Mode':'navigate','Sec-Fetch-Site':'same-origin','Upgrade-Insecure-Requests':'1'},opt.headers||{});
 const ck=lzCookie(url);if(ck&&!headers.Cookie&&!headers.cookie)headers.Cookie=ck;
 const r=await http(url,{method:opt.method||'GET',headers,body:opt.body,timeout:20000,redirect:opt.redirect||'follow'});
 const set=lzHeaderValue(r.headers,'set-cookie');if(set){const m=set.match(/acw_sc__v2=([^;]+)/);if(m)lzSetCookie(url,m[1]);}
 return r;
}
async function lzGetHtml(url,referer){
 let r=await lzRequest(url,{headers:referer?{Referer:referer}:{}}),t=r.text;
 for(let i=0;i<8;i++){const m=t.match(/arg1='([0-9A-Z]+)'/);if(!m)break;lzSetCookie(url,lzAcw(m[1]));r=await lzRequest(url,{headers:referer?{Referer:referer}:{}});t=r.text;}
 return {status:r.status,text:t,headers:r.headers};
}
function lzFirst(text,pattern){const m=text.match(pattern);return m?m[1]:'';}
async function lzList(share){
 const page=await lzGetHtml(share.host+'/'+share.id,share.host+'/'),t=page.text;
 if(/取消分享|来晚啦/.test(t))throw new Error('蓝奏分享已失效');
 if(/filemoreajax\.php|pwdload|passwddiv/.test(t)){
  const vars={};for(const m of t.matchAll(/var\s+(\w+)\s*=\s*'([^']*)'/g))vars[m[1]]=m[2];
  const fid=lzFirst(t,/file=(\d+)/),uid=lzFirst(t,/'uid'\s*:\s*'([^']*)'/),puid=lzFirst(t,/'puid'\s*:\s*'([^']*)'/),tv=lzFirst(t,/'t'\s*:\s*(\w+)/),kv=lzFirst(t,/'k'\s*:\s*(\w+)/);
  if(!fid)throw new Error('蓝奏提取码页面结构无法识别');
  if(!share.pwd)throw new Error('蓝奏分享需要提取码，请在分享链接中附带 ?pwd=提取码');
  const data={lx:2,fid,uid,puid,pg:1,rep:0,t:vars[tv]||'',k:vars[kv]||'',up:1,ls:1,pwd:share.pwd};
  const body=Object.keys(data).map(k=>enc(k)+'='+enc(data[k])).join('&');
  const q=await lzRequest(share.host+'/filemoreajax.php?file='+enc(fid),{method:'POST',body,headers:{'Referer':share.host+'/'+share.id,'Origin':share.host,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded','Accept':'application/json, text/javascript, */*; q=0.01'}});
  const j=q.json();if(!j||!['1','6'].includes(String(j.zt)))throw new Error(String(j&&j.zt)==='3'?'蓝奏提取码错误':'蓝奏文件列表获取失败：'+txt(j&&j.info));
  const f=(j.text||[]).find(x=>/\.(mp4|mkv|m4v|mov|ts|m3u8)$/i.test(txt(x.name_all)))||(j.text||[])[0];if(!f)throw new Error('蓝奏分享目录没有文件');return {fid:txt(f.id),name:txt(f.name_all)};
 }
 const iframe=lzFirst(t,/<iframe[^>]*src="([^"]+)"/i);if(iframe)return {fid:share.id,name:lzFirst(t,/<title>(.*?)<\/title>/i)||share.id};
 throw new Error('蓝奏分享页面结构无法识别');
}
async function lzPlay(share,file){
 const filePage=await lzGetHtml(share.host+'/'+file.fid,share.host+'/'+share.id),src=lzFirst(filePage.text,/<iframe[^>]*src="([^"]+)"/i);
 if(!src)throw new Error('蓝奏文件页没有iframe');
 const iframeUrl=/^https?:\/\//i.test(src)?src:share.host+(src.startsWith('/')?'':'/')+src;
 const iframe=await lzGetHtml(iframeUrl,share.host+'/'+file.fid),t=iframe.text;
 const ajaxdata=lzFirst(t,/var\s+ajaxdata\s*=\s*'([^']*)'/),sign=lzFirst(t,/var\s+wp_sign\s*=\s*'([^']*)'/),kd=lzFirst(t,/var\s+kdns\s*=\s*(\d+)/)||'0';
 let domains=[lzFirst(t,/var\s+domain1\s*=\s*'([^']*)'/),lzFirst(t,/var\s+domain2\s*=\s*'([^']*)'/)].filter(Boolean);
 if(!domains.length){const p=lzFirst(t,/url\s*:\s*'(\/ajaxfiles\.php\?file=\d+)'/);if(p)domains=[share.host+p];}
 if(!ajaxdata||!sign||!domains.length)throw new Error('蓝奏iframe缺少下载签名参数');
 for(const endpoint of domains){
  const data={action:'downprocess',websignkey:ajaxdata,signs:ajaxdata,sign,websign:'',kd,ves:1},body=Object.keys(data).map(k=>enc(k)+'='+enc(data[k])).join('&');
  const resp=await lzRequest(endpoint,{method:'POST',body,headers:{'Referer':share.host+'/'+file.fid,'Origin':share.host,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded','Accept':'application/json, text/javascript, */*; q=0.01'}});
  const j=resp.json();if(!j||String(j.zt)!=='1'||!j.dom||!j.url)continue;
  const dl=String(j.dom).replace(/\/$/,'')+'/file/'+String(j.url).replace(/^\//,'');
  let d=await lzRequest(dl,{headers:{'Referer':share.host+'/'+file.fid,'Accept-Language':'zh-CN,zh;q=0.9,en;q=0.8'},redirect:'manual'});
  for(let n=0;n<8;n++){const challenge=d.text.match(/arg1='([0-9A-Z]+)'/);if(!challenge)break;lzSetCookie(dl,lzAcw(challenge[1]));d=await lzRequest(dl,{headers:{'Referer':share.host+'/'+file.fid},redirect:'manual'});}
  const location=lzHeaderValue(d.headers,'location');if([301,302,303,307,308].includes(d.status)&&/^https?:\/\//i.test(location))return {parse:0,url:location,header:{'User-Agent':LZ_UA}};
  if(/down_r/.test(d.text)&&/ajax\.php/.test(d.text)){
   const f=lzFirst(d.text,/'file'\s*:\s*'([^']+)'/),sg=lzFirst(d.text,/'sign'\s*:\s*'([^']+)'/),el=lzFirst(d.text,/down_r\((\d+)\)/)||'2';
   if(f&&sg){const au=dl.split('?')[0].replace(/\/$/,'')+'/ajax.php',bd={file:f,el,sign:sg},bb=Object.keys(bd).map(k=>enc(k)+'='+enc(bd[k])).join('&'),v=await lzRequest(au,{method:'POST',body:bb,headers:{'Referer':dl,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded'}}),x=v.json();if(x&&String(x.zt)==='1'&&x.url)return {parse:0,url:x.url,header:{'User-Agent':LZ_UA}};}
  }
  if(d.json()&&d.json().url)return {parse:0,url:d.json().url,header:{'User-Agent':LZ_UA}};
 }
 throw new Error('蓝奏直链获取失败：挑战验证未通过或运行环境不支持读取重定向响应头');
}

async function play(id){
 let raw=txt(id);if(raw.startsWith(PREFIX))raw=raw.slice(PREFIX.length);
 if(!/^https?:\/\//i.test(raw))return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'播放地址为空或格式不正确'};
 const hit=playCache.get(raw);if(hit&&Date.now()-hit.at<300000)return {parse:0,url:hit.url,header:Object.assign({},hit.header||PLAY_HEADERS)};
 const lz=lanzouShare(raw);if(lz){try{const file=await lzList(lz),result=await lzPlay(lz,file);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'蓝奏云解析失败：'+txt(e&&e.message||e)}}}
 const fj=feijiShare(raw);if(fj){try{const files=await fjList(fj),file=files.find(x=>/\.(?:mp4|mkv|m4v|mov|ts|m3u8)$/i.test(x.name))||files[0],result=await fjPlay(fj,file);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'小飞机解析失败：'+txt(e&&e.message||e)}}}
 const yd=yidongShare(raw);if(yd){try{const result=await ydPlay(yd);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'移动云盘解析失败：'+txt(e&&e.message||e)}}}
 const share=panShare(raw);
 if(share){try{const result=await panSharePlay(share);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:(share.kind==='uc'?'UC':'夸克')+'解析失败：'+txt(e&&e.message||e)}}}
 const host=hostOf(raw);
 let url=/(?:^|\.)(?:cmecloud\.cn|pan\.wo\.cn|telecomjs\.com|189\.cn|yuntong\.pan|wo\.cn)$/i.test(host)?raw:await resolve4k(raw);
 if(url){playCache.set(raw,{at:Date.now(),url,header:Object.assign({},PLAY_HEADERS)});if(playCache.size>200)playCache.delete(playCache.keys().next().value)}
 return {parse:0,url:url||'',header:Object.assign({},PLAY_HEADERS),msg:url?'':'4K解析线路均未返回播放地址'};
}
async function homeContent(){return {class:await classes(),filters:{}}}
async function homeVideoContent(){const cs=await classes();if(!cs.length)return {list:[],page:1,pagecount:1,limit:30,total:0};const tid=txt(cs[0].type_id).replace(/^k4_/,'')||'1',d=await api('video',{tid,pg:'1',limit:'30'});return Object.assign({list:validVodItems(d)},pageMeta(d,1,30,1))}
async function categoryContent(tid,pg){const id=txt(tid&&typeof tid==='object'?(tid.type_id||tid.typeId||tid.id||tid.value):tid).replace(/^k4_/,'');if(!id)return {list:[],page:pageNumber(pg),pagecount:1,limit:18,total:0};const page=pageNumber(pg),d=await api('video',{tid:id,pg:String(page),limit:'18'});return Object.assign({list:validVodItems(d)},pageMeta(d,page,18,1))}
async function searchContent(wd,quick,pg){const page=pageNumber(pg),keyword=txt(wd).slice(0,120),d=await api('search',{text:keyword,wd:keyword,pg:String(page),page:String(page)}),list=validVodItems(d);
 if(typeof globalThis.GL_PAN_SEARCH_LIST==='function'){try{const extra=await globalThis.GL_PAN_SEARCH_LIST(txt(wd),{page,limit:18}),rows=Array.isArray(extra)?extra:(extra&&Array.isArray(extra.list)?extra.list:(extra&&Array.isArray(extra.results)?extra.results:[]));list.push(...rows.filter(x=>x&&(x.vod_id||x.id)).map(x=>({vod_id:'pan:'+txt(x.vod_id||x.id),vod_name:txt(x.vod_name||x.name||x.title),vod_pic:txt(x.vod_pic||x.pic||x.cover),vod_remarks:txt(x.vod_remarks||x.remarks||x.year)})));}catch(_){}}
 const seen=new Set(),merged=list.filter(x=>{const k=(x.vod_name+'|'+x.vod_id).toLowerCase();if(seen.has(k))return false;seen.add(k);return true});
 return Object.assign({list:merged},pageMeta(d,page,18,1))}
async function init(ext){classCache={at:0,value:[]};playCache.clear();detailCache.clear()}
async function home(filter){return homeContent(filter)}
async function category(tid,pg,filter,extend){return categoryContent(tid,pg)}
async function search(wd,quick,pg){return searchContent(wd,quick,pg)}
async function lazy(flag,id){return play(id)}
async function proxy(params){return [200,'text/plain','text/plain',{},'']}
const spider={init,home,homeContent,homeVideoContent,category,categoryContent,detail,search,searchContent,play,lazy,proxy,getName:()=> '4K专区',
 async diagnose(){const result={runtime:{req:typeof globalThis.req,request:typeof globalThis.request,fetch:typeof fetch,crypto:!!(globalThis.crypto&&globalThis.crypto.subtle),textEncoder:typeof TextEncoder,manualRedirectHeaders:typeof globalThis.req==='function'||typeof globalThis.request==='function'},panSearch:{detail:typeof globalThis.GL_PAN_SEARCH,list:typeof globalThis.GL_PAN_SEARCH_LIST},cms:[],classCount:0};for(const host of CMS_HOSTS){try{const q=await http(host+'/api.php/app/nav?token=',{headers:API_HEADERS,timeout:8000});result.cms.push({host,status:q.status,valid:!!q.json()});}catch(e){result.cms.push({host,error:String(e)})}}try{result.classCount=(await classes()).length}catch(e){result.classError=String(e)}return result;}
};
if(typeof module!=='undefined'&&module.exports)module.exports=spider;
if(typeof globalThis!=='undefined')globalThis.GL_GULU4K=spider;
));
 return episodes.length?{name:name||'网盘线路',episodes}:null;
}
async function detail(id){
 const raw=txt(id).replace(/^k4:/,''),hit=detailCache.get(raw);
 if(hit&&Date.now()-hit.at<(hit.ttl||300000))return {list:[Object.assign({},hit.vod)]};
 const m=await meta(raw);if(!m.vod)return {list:[]};
 const v=Object.assign({},m.vod);let groups=m.groups.slice();
 if(typeof globalThis.GL_PAN_SEARCH==='function'){
  try{const extra=await globalThis.GL_PAN_SEARCH(txt(v.vod_name),{limit:3,budget:4500}),rows=Array.isArray(extra)?extra:(extra&&Array.isArray(extra.groups)?extra.groups:(extra&&Array.isArray(extra.list)?extra.list:(extra&&Array.isArray(extra.results)?extra.results:[])));groups=groups.concat(rows.filter(g=>g).map(g=>({name:txt(g.name||g.label||g.source||'网盘线路'),episodes:(Array.isArray(g.episodes)?g.episodes:Array.isArray(g.eps)?g.eps:[]).map(e=>typeof e==='string'?txt(e):txt(e&&e.name||'播放')+'$'+txt(e&&(e.url||e.play_url||e.playUrl||e.link||e.value))).filter(e=>e.includes('$')&&!e.endsWith('$none'))})));}catch(_){}
 }
 groups=uniqueGroups(groups);
 v.vod_play_from=groups.map(g=>g.name).join('$$$');
 v.vod_play_url=groups.map(g=>g.episodes.join('#')).join('$$$');
 if(!groups.length)v.vod_content=(txt(v.vod_content)+'\\n⚠ 当前片源没有筛选出可用播放线路；分类结果不代表已有可播放地址。').trim();
 detailCache.set(raw,{at:Date.now(),ttl:groups.length?300000:20000,vod:v});if(detailCache.size>80)detailCache.delete(detailCache.keys().next().value);
 return {list:[v]};
}

const PAN_UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36';
const PAN_VIDEO=/\.(?:mp4|mkv|avi|mov|m4v|ts|m3u8|mpd|flv|wmv)(?:$|[?#])/i;
function panShare(raw){
 let m=txt(raw).match(/^https?:\/\/drive\.uc\.cn\/s\/([A-Za-z0-9]+)(?:\?.*?(?:pwd|passcode)=([\w-]+))?/i);
 if(m)return {kind:'uc',id:m[1],pwd:m[2]||''};
 m=txt(raw).match(/^https?:\/\/pan\.quark\.cn\/s\/([A-Za-z0-9]+)(?:\?.*?(?:pwd|passcode)=([\w-]+))?/i);
 if(m)return {kind:'quark',id:m[1],pwd:m[2]||''};
 return null;
}
async function panJson(url,body,headers){
 const r=await http(url,{method:body?'POST':'GET',headers:Object.assign({'User-Agent':PAN_UA,'Accept':'application/json','Content-Type':'application/json; charset=utf-8'},headers||{}),body:body?JSON.stringify(body):undefined,timeout:18000});
 if(r.status<200||r.status>=300)throw new Error('HTTP '+r.status);
 const d=asObject(r.json());if(!d)throw new Error('网盘返回非JSON');
 const root=asObject(d.data)||{},code=d.code??d.status??d.errno??root.code;
 if(code!=null&&!['0','1','200','0000','success'].includes(String(code).toLowerCase()))throw new Error(txt(d.message||d.msg||d.error||root.message||'网盘接口拒绝请求'));
 return d;
}
async function panSharePlay(share){
 const base=share.kind==='uc'?'https://pc-api.uc.cn/1/clouddrive':'https://drive-pc.quark.cn/1/clouddrive';
 const origin=share.kind==='uc'?'https://drive.uc.cn':'https://pan.quark.cn',headers={Referer:origin,Origin:origin};
 const token=await panJson(base+'/share/sharepage/token?__t='+Date.now(),{pwd_id:share.id,passcode:share.pwd},headers);
 const stoken=txt((asObject(token.data)||{}).stoken);
 if(!stoken)throw new Error('分享口令错误、分享失效或未返回 stoken');
 const found=[];
 async function walk(parent,depth){
  if(depth>8||found.length>=30)return;
  const url=base+'/share/sharepage/detail?'+(share.kind==='uc'?'pr=UCBrowser&fr=pc':'pr=ucpro&fr=pc')+'&pwd_id='+enc(share.id)+'&stoken='+enc(stoken)+'&pdir_fid='+enc(parent)+'&force=0&_page=1&_size=50&_sort=file_type%3Aasc%2Cfile_name%3Aasc';
  const page=await panJson(url,null,headers),items=(asObject(page.data)||{}).list;
  if(!Array.isArray(items))return;
  for(const it of items){
   if(it&&it.dir){await walk(txt(it.fid||'0'),depth+1);if(found.length>=30)return;}
   else if(it&&it.file&&(it.category===1||it.category===2||PAN_VIDEO.test(txt(it.file_name))))found.push(it);
  }
 }
 await walk('0',0);
 if(!found.length)throw new Error('分享目录中没有识别到视频文件');
 const f=found.find(x=>/\.(?:mp4|mkv|m4v|mov|ts)$/i.test(txt(x.file_name)))||found[0];
 const dl=await panJson(base+'/file/download?pr='+(share.kind==='uc'?'UCBrowser':'pc')+'&fr=wechat',{fids:[f.fid],fids_token:[f.share_fid_token],pwd_id:share.id,stoken,speedup_session:''},headers);
 const arr=Array.isArray(dl.data)?dl.data:[],url=txt(arr[0]&&arr[0].download_url);
 if(!/^https?:\/\//i.test(url))throw new Error('未返回可播放直链（可能需登录或分享权限不足）');
 const h={'User-Agent':PAN_UA,'Accept-Encoding':'identity',Referer:share.kind==='uc'?url+'\\\\':origin};
 return {parse:0,url,header:h};
}

const YD_BASE='https://share-kd-njs.yun.139.com/yun-share';
const YD_KEY=new TextEncoder().encode('PVGDwmcvfs1uV3d1');
const YD_HEADERS={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0','Accept':'application/json, text/plain, */*','Content-Type':'application/json;charset=UTF-8','X-Deviceinfo':'||9|12.27.0|firefox|140.0|12b780037221ab547c682223327dc9cd||linux unknow|1920X526|zh-CN|||','hcy-cool-flag':'1','CMS-DEVICE':'default','x-m4c-caller':'PC','X-Yun-Api-Version':'v1','Origin':'https://yun.139.com','Referer':'https://yun.139.com/'};
function yidongShare(raw){const m=txt(raw).match(/yun\.139\.com\/shareweb\/#?\/?w?\/?i\/([A-Za-z0-9]+)/i);return m?{kind:'139',id:m[1],pwd:(txt(raw).match(/[?&]pwd=([A-Za-z0-9]+)/i)||[])[1]||''}:null;}
function b64bytes(bytes){let bin='';for(let i=0;i<bytes.length;i++)bin+=String.fromCharCode(bytes[i]);return btoa(bin);}
function unb64bytes(v){const bin=atob(v),out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out;}
async function ydCrypt(data,encrypt){
 if(!globalThis.crypto||!crypto.subtle)throw new Error('当前播放器JS环境不支持WebCrypto AES-CBC');
 const iv=encrypt?crypto.getRandomValues(new Uint8Array(16)):data.slice(0,16);
 const input=encrypt?new TextEncoder().encode(JSON.stringify(data)):data.slice(16);
 const key=await crypto.subtle.importKey('raw',YD_KEY,{name:'AES-CBC'},false,[encrypt?'encrypt':'decrypt']);
 const out=await crypto.subtle[encrypt?'encrypt':'decrypt']({name:'AES-CBC',iv},key,input);
 if(encrypt){const all=new Uint8Array(16+out.byteLength);all.set(iv);all.set(new Uint8Array(out),16);return b64bytes(all);}
 return JSON.parse(new TextDecoder().decode(out));
}
async function ydPost(path,payload){
 const body=await ydCrypt(payload,true);
 const r=await http(YD_BASE+path,{method:'POST',headers:YD_HEADERS,body,timeout:25000});
 if(r.status<200||r.status>=300)throw new Error('139接口HTTP '+r.status);
 let result;try{result=await ydCrypt(unb64bytes(txt(r.text)),false)}catch(e){throw new Error('139接口响应解密失败：'+txt(e&&e.message||e))}
 if(!result||typeof result!=='object')throw new Error('139接口返回格式异常');
 return result;
}
async function ydPlay(share){
 const listPath='/richlifeApp/devapp/IOutLink/getOutLinkInfoV6',contentPath='/richlifeApp/devapp/IOutLink/getContentInfoFromOutLink';
 const queue=[''],seen=new Set(),files=[];
 for(let depth=0;depth<4&&queue.length&&files.length<30;depth++){
  const next=[];
  for(const parent of queue.slice(0,8)){
   if(seen.has(parent))continue;seen.add(parent);
   const req={account:'',linkID:share.id,pCaID:parent||'root'};if(share.pwd)req.passwd=share.pwd;
   const page=await ydPost(listPath,{getOutLinkInfoReq:req}),data=page.data||{};
   for(const f of (data.coLst||[]))files.push(f);
   for(const d of (data.caLst||[]))if(d.caID)next.push(d.caID);
   if(files.length>=30)break;
  }
  queue.splice(0,queue.length,...next);
 }
 if(!files.length)throw new Error('139分享目录为空、提取码错误或分享已失效');
 const f=files.find(x=>/\.(?:mp4|m3u8|mkv|mov|ts|m4v|avi|mpd)$/i.test(txt(x.coName))||/^(?:mp4|m3u8|mkv|mov|ts|m4v|avi|mpd)$/i.test(txt(x.coSuffix)))||files[0];
 const info=await ydPost(contentPath,{getContentInfoFromOutLinkReq:{account:'',linkID:share.id,contentId:f.coID}});
 if(String(info.resultCode)!=='0')throw new Error(txt(info.resultDesc||info.message||'139文件详情请求失败'));
 const ci=(info.data||{}).contentInfo||{},url=txt(ci.presentHURL||ci.presentURL||ci.presentLURL);
 if(!/^https?:\/\//i.test(url))throw new Error('139未返回视频播放地址');
 let best=url;
 if(/\.m3u8(?:$|\?)/i.test(url)){
  try{const m=await http(url,{headers:{'User-Agent':YD_HEADERS['User-Agent'],Referer:YD_HEADERS.Referer},timeout:12000});
   const lines=m.text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);let area=-1;
   for(let n=0;n<lines.length;n++)if(lines[n].startsWith('#EXT-X-STREAM-INF')){const z=lines[n].match(/RESOLUTION=(\d+)x(\d+)/),a=z?Number(z[1])*Number(z[2]):0;if(lines[n+1]&&!lines[n+1].startsWith('#')&&a>area){area=a;best=new URL(lines[n+1],url).href;if(!lines[n+1].includes('?')&&url.includes('?'))best+='?'+url.split('?')[1];}}
  }catch(_){}
 }
 return {parse:0,url:best,header:{'User-Agent':YD_HEADERS['User-Agent'],Referer:YD_HEADERS.Referer}};
}

const FJ_API='https://api.feijipan.com/';
const FJ_KEY=new TextEncoder().encode('dingHao-disk-app');
const FJ_UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const FJ_HEADERS={'User-Agent':FJ_UA,'Accept':'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8','Accept-Language':'zh-CN,zh;q=0.9','sec-ch-ua':'"Google Chrome";v="131", "Chromium";v="131", "Not_A Brand";v="24"','sec-ch-ua-mobile':'?0','sec-ch-ua-platform':'"Windows"','Sec-Fetch-Dest':'document','Sec-Fetch-Mode':'navigate','Sec-Fetch-Site':'same-site','Sec-Fetch-User':'?1','Upgrade-Insecure-Requests':'1'};
function feijiShare(raw){const m=txt(raw).match(/^https?:\/\/share\.feijipan\.com\/s\/([A-Za-z0-9]+)/i);return m?{kind:'feiji',id:m[1]}:null;}
function randomFjId(){const a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';let out='';for(let i=0;i<20;i++)out+=a[Math.floor(Math.random()*a.length)];return out;}
function hexBytes(v){return Array.from(v,x=>x.toString(16).padStart(2,'0')).join('').toUpperCase();}
async function fjEcbHex(value){
 if(!globalThis.crypto||!crypto.subtle)throw new Error('当前播放器环境不支持WebCrypto AES');
 const raw=new TextEncoder().encode(String(value)),pad=16-raw.length%16,input=new Uint8Array(raw.length+pad);input.set(raw);input.fill(pad,raw.length);
 const key=await crypto.subtle.importKey('raw',FJ_KEY,{name:'AES-CBC'},false,['encrypt']),iv=new Uint8Array(16),out=[];
 for(let i=0;i<input.length;i+=16){const block=input.slice(i,i+16),encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-CBC',iv},key,block));out.push(...encrypted.slice(0,16));}
 return hexBytes(out);
}
function fjQuery(params){return Object.keys(params).map(k=>enc(k)+'='+enc(params[k])).join('&');}
async function fjList(share){
 const uuid=randomFjId(),p={devType:6,devModel:'Chrome',uuid,extra:2,timestamp:await fjEcbHex(String(Date.now())),shareId:share.id,type:0,offset:1,limit:110,referer:''};
 const h=Object.assign({},FJ_HEADERS,{Referer:'https://share.feijipan.com/',Origin:'https://share.feijipan.com',appToken:''});
 const r=await http(FJ_API+'ws/recommend/list?'+fjQuery(p),{method:'POST',headers:h,timeout:20000});
 if(r.status<200||r.status>=300)throw new Error('小飞机列表接口HTTP '+r.status);
 const d=asObject(r.json());if(!d||!['0','None'].includes(String(d.status)))throw new Error(txt(d&&(d.message||d.msg||d.info))||'小飞机分享无效或接口拒绝请求');
 const files=[];for(const group of Array.isArray(d.list)?d.list:[])for(const f of Array.isArray(group.fileList)?group.fileList:[])files.push({fid:txt(f.fileId),name:txt(f.fileName),uuid});
 if(!files.length)throw new Error('小飞机分享目录没有文件');
 return files;
}
async function fjPlay(share,file){
 const uuid=file.uuid||randomFjId(),ms=String(Date.now()),p={downloadId:await fjEcbHex(file.fid+'|'),enable:1,devType:6,uuid,timestamp:await fjEcbHex(ms),auth:await fjEcbHex(file.fid+'|'+ms),shareId:share.id};
 const h=Object.assign({},FJ_HEADERS,{Referer:'https://share.feijipan.com/s/'+share.id,appToken:''});
 const r=await http(FJ_API+'ws/file/redirect?'+fjQuery(p),{headers:h,timeout:20000,redirect:'manual'});
 const location=lzHeaderValue(r.headers,'location');
 if([301,302,303,307,308].includes(r.status)&&/^https?:\/\//i.test(location))return {parse:0,url:location,header:{'User-Agent':FJ_UA}};
 throw new Error('小飞机没有返回302播放直链（可能分享失效、接口风控或运行环境不支持手动重定向）');
}

const LZ_BOX=[6,28,34,31,33,18,30,23,9,8,19,38,17,24,0,5,32,21,10,22,25,14,15,3,16,27,13,35,2,29,11,26,4,36,1,39,37,7,20,12],LZ_MASK='3000176000856006061501533003690027800375';
const LZ_UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.39 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.39';
const lzCookies=new Map();
function lanzouShare(raw){const m=txt(raw).match(/^(https?:\/\/([a-z0-9.-]*lanzou[a-z]*\.(?:com|net|org|cn)))\/([^/?#\s]+)/i);return m?{kind:'lanzou',host:m[1],id:m[3],pwd:(txt(raw).match(/[?&]pwd=([A-Za-z0-9]+)/i)||[])[1]||''}:null;}
function lzCookie(host){return lzCookies.get(hostOf(host))||'';}
function lzSetCookie(host,value){if(value)lzCookies.set(hostOf(host),'acw_sc__v2='+value);}
function lzAcw(arg){const box=new Array(arg.length).fill('\0');for(let i=0;i<LZ_BOX.length;i++){const j=LZ_BOX[i];if(j<box.length)box[j]=arg.charCodeAt(i)||0;}let out='';for(let i=0;i<Math.min(box.length,LZ_MASK.length)-1;i+=2){const a=parseInt(String.fromCharCode(box[i],box[i+1]),16),b=parseInt(LZ_MASK.slice(i,i+2),16);if(!Number.isFinite(a)||!Number.isFinite(b))break;out+=((a^b).toString(16).padStart(2,'0'));}return out;}
function lzHeaderValue(headers,name){if(!headers)return '';if(typeof headers.get==='function')return headers.get(name)||headers.get(name.toLowerCase())||'';const want=String(name).toLowerCase();for(const k of Object.keys(headers))if(k.toLowerCase()===want)return headers[k];return '';}
async function lzRequest(url,options){
 const opt=options||{},host=hostOf(url),headers=Object.assign({'User-Agent':LZ_UA,'Accept':'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8','Accept-Language':'zh-CN,zh;q=0.9,en;q=0.8','Sec-Fetch-Dest':'document','Sec-Fetch-Mode':'navigate','Sec-Fetch-Site':'same-origin','Upgrade-Insecure-Requests':'1'},opt.headers||{});
 const ck=lzCookie(url);if(ck&&!headers.Cookie&&!headers.cookie)headers.Cookie=ck;
 const r=await http(url,{method:opt.method||'GET',headers,body:opt.body,timeout:20000,redirect:opt.redirect||'follow'});
 const set=lzHeaderValue(r.headers,'set-cookie');if(set){const m=set.match(/acw_sc__v2=([^;]+)/);if(m)lzSetCookie(url,m[1]);}
 return r;
}
async function lzGetHtml(url,referer){
 let r=await lzRequest(url,{headers:referer?{Referer:referer}:{}}),t=r.text;
 for(let i=0;i<8;i++){const m=t.match(/arg1='([0-9A-Z]+)'/);if(!m)break;lzSetCookie(url,lzAcw(m[1]));r=await lzRequest(url,{headers:referer?{Referer:referer}:{}});t=r.text;}
 return {status:r.status,text:t,headers:r.headers};
}
function lzFirst(text,pattern){const m=text.match(pattern);return m?m[1]:'';}
async function lzList(share){
 const page=await lzGetHtml(share.host+'/'+share.id,share.host+'/'),t=page.text;
 if(/取消分享|来晚啦/.test(t))throw new Error('蓝奏分享已失效');
 if(/filemoreajax\.php|pwdload|passwddiv/.test(t)){
  const vars={};for(const m of t.matchAll(/var\s+(\w+)\s*=\s*'([^']*)'/g))vars[m[1]]=m[2];
  const fid=lzFirst(t,/file=(\d+)/),uid=lzFirst(t,/'uid'\s*:\s*'([^']*)'/),puid=lzFirst(t,/'puid'\s*:\s*'([^']*)'/),tv=lzFirst(t,/'t'\s*:\s*(\w+)/),kv=lzFirst(t,/'k'\s*:\s*(\w+)/);
  if(!fid)throw new Error('蓝奏提取码页面结构无法识别');
  if(!share.pwd)throw new Error('蓝奏分享需要提取码，请在分享链接中附带 ?pwd=提取码');
  const data={lx:2,fid,uid,puid,pg:1,rep:0,t:vars[tv]||'',k:vars[kv]||'',up:1,ls:1,pwd:share.pwd};
  const body=Object.keys(data).map(k=>enc(k)+'='+enc(data[k])).join('&');
  const q=await lzRequest(share.host+'/filemoreajax.php?file='+enc(fid),{method:'POST',body,headers:{'Referer':share.host+'/'+share.id,'Origin':share.host,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded','Accept':'application/json, text/javascript, */*; q=0.01'}});
  const j=q.json();if(!j||!['1','6'].includes(String(j.zt)))throw new Error(String(j&&j.zt)==='3'?'蓝奏提取码错误':'蓝奏文件列表获取失败：'+txt(j&&j.info));
  const f=(j.text||[]).find(x=>/\.(mp4|mkv|m4v|mov|ts|m3u8)$/i.test(txt(x.name_all)))||(j.text||[])[0];if(!f)throw new Error('蓝奏分享目录没有文件');return {fid:txt(f.id),name:txt(f.name_all)};
 }
 const iframe=lzFirst(t,/<iframe[^>]*src="([^"]+)"/i);if(iframe)return {fid:share.id,name:lzFirst(t,/<title>(.*?)<\/title>/i)||share.id};
 throw new Error('蓝奏分享页面结构无法识别');
}
async function lzPlay(share,file){
 const filePage=await lzGetHtml(share.host+'/'+file.fid,share.host+'/'+share.id),src=lzFirst(filePage.text,/<iframe[^>]*src="([^"]+)"/i);
 if(!src)throw new Error('蓝奏文件页没有iframe');
 const iframeUrl=/^https?:\/\//i.test(src)?src:share.host+(src.startsWith('/')?'':'/')+src;
 const iframe=await lzGetHtml(iframeUrl,share.host+'/'+file.fid),t=iframe.text;
 const ajaxdata=lzFirst(t,/var\s+ajaxdata\s*=\s*'([^']*)'/),sign=lzFirst(t,/var\s+wp_sign\s*=\s*'([^']*)'/),kd=lzFirst(t,/var\s+kdns\s*=\s*(\d+)/)||'0';
 let domains=[lzFirst(t,/var\s+domain1\s*=\s*'([^']*)'/),lzFirst(t,/var\s+domain2\s*=\s*'([^']*)'/)].filter(Boolean);
 if(!domains.length){const p=lzFirst(t,/url\s*:\s*'(\/ajaxfiles\.php\?file=\d+)'/);if(p)domains=[share.host+p];}
 if(!ajaxdata||!sign||!domains.length)throw new Error('蓝奏iframe缺少下载签名参数');
 for(const endpoint of domains){
  const data={action:'downprocess',websignkey:ajaxdata,signs:ajaxdata,sign,websign:'',kd,ves:1},body=Object.keys(data).map(k=>enc(k)+'='+enc(data[k])).join('&');
  const resp=await lzRequest(endpoint,{method:'POST',body,headers:{'Referer':share.host+'/'+file.fid,'Origin':share.host,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded','Accept':'application/json, text/javascript, */*; q=0.01'}});
  const j=resp.json();if(!j||String(j.zt)!=='1'||!j.dom||!j.url)continue;
  const dl=String(j.dom).replace(/\/$/,'')+'/file/'+String(j.url).replace(/^\//,'');
  let d=await lzRequest(dl,{headers:{'Referer':share.host+'/'+file.fid,'Accept-Language':'zh-CN,zh;q=0.9,en;q=0.8'},redirect:'manual'});
  for(let n=0;n<8;n++){const challenge=d.text.match(/arg1='([0-9A-Z]+)'/);if(!challenge)break;lzSetCookie(dl,lzAcw(challenge[1]));d=await lzRequest(dl,{headers:{'Referer':share.host+'/'+file.fid},redirect:'manual'});}
  const location=lzHeaderValue(d.headers,'location');if([301,302,303,307,308].includes(d.status)&&/^https?:\/\//i.test(location))return {parse:0,url:location,header:{'User-Agent':LZ_UA}};
  if(/down_r/.test(d.text)&&/ajax\.php/.test(d.text)){
   const f=lzFirst(d.text,/'file'\s*:\s*'([^']+)'/),sg=lzFirst(d.text,/'sign'\s*:\s*'([^']+)'/),el=lzFirst(d.text,/down_r\((\d+)\)/)||'2';
   if(f&&sg){const au=dl.split('?')[0].replace(/\/$/,'')+'/ajax.php',bd={file:f,el,sign:sg},bb=Object.keys(bd).map(k=>enc(k)+'='+enc(bd[k])).join('&'),v=await lzRequest(au,{method:'POST',body:bb,headers:{'Referer':dl,'X-Requested-With':'XMLHttpRequest','Content-Type':'application/x-www-form-urlencoded'}}),x=v.json();if(x&&String(x.zt)==='1'&&x.url)return {parse:0,url:x.url,header:{'User-Agent':LZ_UA}};}
  }
  if(d.json()&&d.json().url)return {parse:0,url:d.json().url,header:{'User-Agent':LZ_UA}};
 }
 throw new Error('蓝奏直链获取失败：挑战验证未通过或运行环境不支持读取重定向响应头');
}

async function play(id){
 let raw=txt(id);if(raw.startsWith(PREFIX))raw=raw.slice(PREFIX.length);
 if(!/^https?:\/\//i.test(raw))return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'播放地址为空或格式不正确'};
 const hit=playCache.get(raw);if(hit&&Date.now()-hit.at<300000)return {parse:0,url:hit.url,header:Object.assign({},hit.header||PLAY_HEADERS)};
 const lz=lanzouShare(raw);if(lz){try{const file=await lzList(lz),result=await lzPlay(lz,file);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'蓝奏云解析失败：'+txt(e&&e.message||e)}}}
 const fj=feijiShare(raw);if(fj){try{const files=await fjList(fj),file=files.find(x=>/\.(?:mp4|mkv|m4v|mov|ts|m3u8)$/i.test(x.name))||files[0],result=await fjPlay(fj,file);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'小飞机解析失败：'+txt(e&&e.message||e)}}}
 const yd=yidongShare(raw);if(yd){try{const result=await ydPlay(yd);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:'移动云盘解析失败：'+txt(e&&e.message||e)}}}
 const share=panShare(raw);
 if(share){try{const result=await panSharePlay(share);playCache.set(raw,{at:Date.now(),url:result.url,header:result.header});return result}catch(e){return {parse:0,url:'',header:Object.assign({},PLAY_HEADERS),msg:(share.kind==='uc'?'UC':'夸克')+'解析失败：'+txt(e&&e.message||e)}}}
 const host=hostOf(raw);
 let url=/(?:^|\.)(?:cmecloud\.cn|pan\.wo\.cn|telecomjs\.com|189\.cn|yuntong\.pan|wo\.cn)$/i.test(host)?raw:await resolve4k(raw);
 if(url){playCache.set(raw,{at:Date.now(),url,header:Object.assign({},PLAY_HEADERS)});if(playCache.size>200)playCache.delete(playCache.keys().next().value)}
 return {parse:0,url:url||'',header:Object.assign({},PLAY_HEADERS),msg:url?'':'4K解析线路均未返回播放地址'};
}
async function homeContent(){return {class:await classes(),filters:{}}}
async function homeVideoContent(){const cs=await classes();if(!cs.length)return {list:[],page:1,pagecount:1,limit:30,total:0};const tid=txt(cs[0].type_id).replace(/^k4_/,'')||'1',d=await api('video',{tid,pg:'1',limit:'30'});return Object.assign({list:validVodItems(d)},pageMeta(d,1,30,1))}
async function categoryContent(tid,pg){const id=txt(tid&&typeof tid==='object'?(tid.type_id||tid.typeId||tid.id||tid.value):tid).replace(/^k4_/,'');if(!id)return {list:[],page:pageNumber(pg),pagecount:1,limit:18,total:0};const page=pageNumber(pg),d=await api('video',{tid:id,pg:String(page),limit:'18'});return Object.assign({list:validVodItems(d)},pageMeta(d,page,18,1))}
async function searchContent(wd,quick,pg){const page=pageNumber(pg),keyword=txt(wd).slice(0,120),d=await api('search',{text:keyword,wd:keyword,pg:String(page),page:String(page)}),list=validVodItems(d);
 if(typeof globalThis.GL_PAN_SEARCH_LIST==='function'){try{const extra=await globalThis.GL_PAN_SEARCH_LIST(txt(wd),{page,limit:18}),rows=Array.isArray(extra)?extra:(extra&&Array.isArray(extra.list)?extra.list:(extra&&Array.isArray(extra.results)?extra.results:[]));list.push(...rows.filter(x=>x&&(x.vod_id||x.id)).map(x=>({vod_id:'pan:'+txt(x.vod_id||x.id),vod_name:txt(x.vod_name||x.name||x.title),vod_pic:txt(x.vod_pic||x.pic||x.cover),vod_remarks:txt(x.vod_remarks||x.remarks||x.year)})));}catch(_){}}
 const seen=new Set(),merged=list.filter(x=>{const k=(x.vod_name+'|'+x.vod_id).toLowerCase();if(seen.has(k))return false;seen.add(k);return true});
 return Object.assign({list:merged},pageMeta(d,page,18,1))}
async function init(ext){classCache={at:0,value:[]};playCache.clear();detailCache.clear()}
async function home(filter){return homeContent(filter)}
async function category(tid,pg,filter,extend){return categoryContent(tid,pg)}
async function search(wd,quick,pg){return searchContent(wd,quick,pg)}
async function lazy(flag,id){return play(id)}
async function proxy(params){return [200,'text/plain','text/plain',{},'']}
const spider={init,home,homeContent,homeVideoContent,category,categoryContent,detail,search,searchContent,play,lazy,proxy,getName:()=> '4K专区',
 async diagnose(){const result={runtime:{req:typeof globalThis.req,request:typeof globalThis.request,fetch:typeof fetch,crypto:!!(globalThis.crypto&&globalThis.crypto.subtle),textEncoder:typeof TextEncoder,manualRedirectHeaders:typeof globalThis.req==='function'||typeof globalThis.request==='function'},panSearch:{detail:typeof globalThis.GL_PAN_SEARCH,list:typeof globalThis.GL_PAN_SEARCH_LIST},cms:[],classCount:0};for(const host of CMS_HOSTS){try{const q=await http(host+'/api.php/app/nav?token=',{headers:API_HEADERS,timeout:8000});result.cms.push({host,status:q.status,valid:!!q.json()});}catch(e){result.cms.push({host,error:String(e)})}}try{result.classCount=(await classes()).length}catch(e){result.classError=String(e)}return result;}
};
if(typeof module!=='undefined'&&module.exports)module.exports=spider;
if(typeof globalThis!=='undefined')globalThis.GL_GULU4K=spider;
