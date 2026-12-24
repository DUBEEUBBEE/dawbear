/* Additive UI; original search, analysis and saved modules run independently. */
(() => {
  const q = document.querySelector('#learn-hub-query');
  if (q) {
    const panel = q.closest('.learn-hub-find'), count = document.querySelector('#learn-hub-count'), list = document.querySelector('#learn-hub-results');
    const items = [...document.querySelectorAll('.copy a.dbx-row,.copy a.dbx-card')].map(a => {
      const title = a.querySelector('.dbx-tt,strong')?.textContent.trim() || a.textContent.trim();
      const code = a.querySelector('.dbx-num,.dbx-code')?.textContent.trim() || '';
      return {href:a.getAttribute('href'),title,code};
    });
    const norm = value => value.normalize('NFKC').toLocaleLowerCase('ko').replace(/\s+/g,'');
    function update(){
      const query=norm(q.value);
      list.replaceChildren();
      if(!query){count.textContent=items.length+'개 강의 · 제목이나 강의 번호를 입력하세요.';return;}
      const aliases = {'바운스':'bounce','익스포트':'export','클립게인':'clipgain','게이트':'gate','워프':'warp','컴프레서':'compressor','리버브':'reverb','딜레이':'delay','리미터':'limiter','퀀타이즈':'quantize','오토메이션':'automation','피아노롤':'pianoroll','플렉스':'flex','샘플러':'sampler'};
      const variants=[query,aliases[query]].filter(Boolean);
      const matches=items.filter(item=>variants.some(term=>norm(item.code+' '+item.title).includes(term)));
      count.textContent=matches.length ? matches.length+'개 강의'+(matches.length>30?' · 처음 30개 표시':'') : '일치하는 제목이 없습니다. 아래 요약·본문 검색을 이용해 보세요.';
      for(const item of matches.slice(0,30)){
        const li=document.createElement('li'),a=document.createElement('a');
        a.href=item.href;a.textContent=item.code+' · '+item.title;li.append(a);list.append(li);
      }
    }
    panel.hidden=false;q.addEventListener('input',update);
    document.querySelector('#learn-hub-clear').addEventListener('click',()=>{q.value='';update();q.focus();});update();
  }

  const track = document.querySelector('#track-search');
  if(track){
    const start=document.querySelector('#lookup-start'), input=document.querySelector('#track'), status=document.querySelector('#song-status'), matches=document.querySelector('#matches');
    const update=()=>{start.hidden=!!(status.textContent.trim()||matches.children.length)};
    new MutationObserver(update).observe(status,{childList:true,subtree:true,characterData:true});
    new MutationObserver(update).observe(matches,{childList:true,subtree:true});
    track.addEventListener('submit',()=>{start.hidden=true;});update();
  }
  const file=document.querySelector('#music-file');
  if(file){
    const monitor=document.querySelector('#monitor'), stage=document.querySelector('#file-start'), status=document.querySelector('#analysis-status'), estimate=document.querySelector('#estimate'), direct=document.querySelector('#direct-status'), analyze=document.querySelector('#analyze'), load=document.querySelector('#direct-load');
    const update=()=>{
      let title, message, state;
      if(load?.disabled){
        state='loading';title='1. 음원 불러오는 중';message='음원 주소의 파일을 확인하고 있습니다.';
      }else if(analyze.disabled){
        state='running';title='3. 구간 분석 중';message='선택한 구간의 박자와 음높이 변화를 읽고 있습니다.';
      }else if(estimate.children.length){
        state='result';title='3. 결과 확인';message='아래 BPM·키 후보를 확인하고 필요한 구간을 다시 분석하세요.';
      }else if(!monitor.hidden && Number.isFinite(monitor.duration)){
        state='ready';title='2. 분석 구간 선택';message='재생 위치를 옮기거나 시작 초를 입력한 후 구간 분석을 누르세요.';
      }else{
        state='idle';title='1. 음원 선택';message='파일 또는 권한 있는 직접 음원 URL을 선택하세요.';
      }
      stage.dataset.state=state;
      if(stage.firstElementChild.textContent!==title)stage.firstElementChild.textContent=title;
      if(stage.lastElementChild.textContent!==message)stage.lastElementChild.textContent=message;
    };
    for(const target of [monitor,status,estimate,direct,analyze,load])if(target)new MutationObserver(update).observe(target,{attributes:true,childList:true,subtree:true,characterData:true});
    monitor.addEventListener('loadedmetadata',update);monitor.addEventListener('emptied',update);file.addEventListener('change',update);update();
  }
  // Give wide, scrollable tables a discoverable keyboard focus without rewriting the table.
  function markTables(tables){
    tables.forEach(w=>{
      if(w.scrollWidth>w.clientWidth+2){
        w.setAttribute('tabindex','0');
        if(!w.hasAttribute('role'))w.setAttribute('role','region');
        w.dataset.scrollable='true';
        if(!w.hasAttribute('aria-label'))w.setAttribute('aria-label','표 — 가로로 이동하여 모든 열 보기');
      }else if(w.getAttribute('aria-label')==='표 — 가로로 이동하여 모든 열 보기'){
        w.removeAttribute('tabindex');w.removeAttribute('aria-label');
        if(w.getAttribute('role')==='region')w.removeAttribute('role');
        delete w.dataset.scrollable;
      }
    });
  }
  const tables=[...document.querySelectorAll('.reader .copy .dawbear-table-wrap')];
  if(tables.length){
    let pending=0;
    const nearby=new Set();
    function schedule(){
      if(!pending)pending=requestAnimationFrame(()=>{pending=0;markTables(nearby)});
    }
    if('IntersectionObserver' in window){
      const observer=new IntersectionObserver(entries=>{
        for(const entry of entries){
          if(entry.isIntersecting)nearby.add(entry.target);
          else nearby.delete(entry.target);
        }
        schedule();
      },{rootMargin:'360px 0px'});
      tables.forEach(w=>observer.observe(w));
    }else{tables.forEach(w=>nearby.add(w));schedule()}
    window.addEventListener('resize',schedule,{passive:true});
    window.addEventListener('load',schedule,{once:true});
    document.fonts?.ready.then(schedule);
  }
})();
