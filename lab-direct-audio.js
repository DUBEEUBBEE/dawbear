// Authorized direct audio only. Uses existing local-file analyzer, never a media extractor.
const form = document.getElementById('direct-audio-form');
const fileInput = document.getElementById('music-file');
const urlInput = document.getElementById('direct-audio-url');
const rights = document.getElementById('direct-audio-rights');
const status = document.getElementById('direct-status');
const loadButton = document.getElementById('direct-load');
const cancelButton = document.getElementById('direct-cancel');
const MAX = 40_000_000;
const blocked = /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com|googlevideo\.com|spotify\.com|soundcloud\.com|music\.apple\.com)$/i;
const extensions = /\.(wav|mp3|m4a|aac|flac|ogg|opus|aif|aiff|webm)$/i;
let current = null, assigning = false;
function setBusy(value) { loadButton.disabled = value; cancelButton.hidden = !value; }
function cancel() { if (current) { current.abort(); current=null; setBusy(false); status.textContent='불러오기를 취소했습니다.'; } }
fileInput.addEventListener('change', () => {if (!assigning) cancel();});
cancelButton.addEventListener('click', cancel);
window.addEventListener('pagehide', cancel);
function parseAudioUrl(value) {
  const u = new URL(value);
  if (u.protocol !== 'https:' || u.username || u.password) throw new Error('HTTPS 직접 음원 주소만 사용할 수 있습니다.');
  if (blocked.test(u.hostname)) throw new Error('YouTube 등 스트리밍 링크는 실제 음원을 불러올 수 없습니다. 권한 있는 원본 파일을 사용하세요.');
  return u;
}
function verifyContent(headers,url) {
  const type=(headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
  if (!type.startsWith('audio/') && !((type==='application/octet-stream'||type==='') && extensions.test(url.pathname))) throw new Error('음원 파일 주소가 아닙니다. 웹페이지 링크가 아닌 WAV·MP3 등 직접 파일 주소를 넣어 주세요.');
  if (Number(headers.get('content-length'))>MAX) throw new Error('40 MB 이하의 음원을 사용하세요.');
  return type;
}
async function readCapped(response) {
  if (!response.body) throw new Error('이 브라우저는 안전한 스트리밍 불러오기를 지원하지 않습니다. 파일을 직접 선택해 주세요.');
  const reader=response.body.getReader(); let size=0; const chunks=[];
  try { while(true) {const part=await reader.read(); if(part.done)break; size+=part.value.byteLength;if(size>MAX){await reader.cancel();throw new Error('40 MB를 초과하는 음원입니다.');}chunks.push(part.value);} }
  finally {reader.releaseLock();}
  if (!size) throw new Error('비어 있는 음원입니다.');
  return chunks;
}
form.addEventListener('submit',async event=>{
  event.preventDefault(); if(!rights.checked||current)return;
  let url;try{url=parseAudioUrl(urlInput.value.trim());}catch(e){status.textContent=e instanceof TypeError?'올바른 직접 음원 URL을 입력하세요.':e.message;return;}
  if(typeof DataTransfer!=='function'){status.textContent='이 브라우저에서는 파일을 직접 선택해 주세요.';return;}
  const controller=new AbortController();current=controller;setBusy(true);status.textContent='음원을 불러오는 중…';
  const timer=setTimeout(()=>controller.abort(),45000);
  try {
    const response=await fetch(url,{signal:controller.signal,credentials:'omit',mode:'cors',redirect:'error',referrerPolicy:'no-referrer'});
    if(!response.ok)throw new Error('음원 서버에서 파일을 받을 수 없습니다.');
    const type=verifyContent(response.headers,url);const data=await readCapped(response);
    if(current!==controller||controller.signal.aborted)return;
    const name=(url.pathname.split('/').pop()||'audio').slice(0,150);const file=new File(data,name,{type});
    const dt=new DataTransfer();dt.items.add(file);assigning=true;
    try{fileInput.files=dt.files;fileInput.dispatchEvent(new Event('change',{bubbles:true}));}finally{assigning=false;}
    status.textContent='음원 불러오기 완료. 분석할 구간을 선택한 뒤 구간 분석을 누르세요.';
  } catch(e) {
    if(current===controller)status.textContent=controller.signal.aborted?'불러오기가 중단되었거나 시간이 초과되었습니다.':e instanceof TypeError?'직접 음원에 접근할 수 없습니다. 서버가 외부 브라우저 접근을 허용하는지 확인하거나 파일을 직접 선택해 주세요.':e.message;
  } finally {clearTimeout(timer);if(current===controller){current=null;setBusy(false);}}
});
