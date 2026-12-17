// resize_from_pc.jsx  (v1.0 · 대표 배너 1장 → 같은 비율의 다른 사이즈 자동 변형)
// 사용법: 대표 배너 PSD를 연 상태에서 실행 → 사이즈 목록 확인 → 만들기
//
// 방식 1) 대표 배치 유지 (기본, 추천)
//  - 디자이너가 비율 그룹마다(와이드·4:3·정사각 등) 대표 배너를 1장씩 직접 디자인
//  - 스크립트는 각 레이어/그룹의 위치를 대표 배너 그대로 지키며 크기만 맞춤
//    (왼쪽에 붙은 건 왼쪽에, 가운데는 가운데에, 오른쪽은 오른쪽에)
//  - 규칙: 배경은 "배경" 그룹으로 묶기. 나머지 레이어 이름은 자유
//  - 그룹을 꾸미는 넓게 퍼진 효과(빛·텍스쳐 등)는 이름 앞에 ~ 를 붙이기 (예: ~꾸밈)
//    → 그룹 크기를 잴 때 빼고, 위치는 그룹과 함께 따라감
//    (캔버스를 꽉 채우는 레이어는 배경으로 봄)
//  - 비율이 조금 다르면 남는 공간만큼 요소를 최대 1.25배 더 키움 (겹치거나 잘리면 안 키움)
//  - 대표 배너와 비율 차이가 크면(40% 넘게) 리포트에 "다른 대표 배너 추천"을 남김
// 방식 2) 자동 재배치 (예전 방식)
//  - 맨 위 그룹 텍스트 / 상품 / 뱃지 / 배경 을 정해진 자리로 옮김
//
// 공통
//  - 원본은 건드리지 않음. 텍스트는 래스터화하지 않음 (폰트·편집 가능 유지)
//  - 아트보드 없이 일반 캔버스여야 함
//  - 배경은 꽉 채우기(비율 유지, 가장자리 잘림) 또는 늘리기(단색·그라데이션용)
//  - 배경 처리 기본값: 안 자르고 맞춰 넣기 (배경+제품 합본용). 배경 이미지를 다른 요소와 같은 배율로 줄이고
//    가운데 기준으로 놓아서, 캔버스 밖 여유분이 빈 곳을 채움
//    → 1920x800 대표 배너는 배경 이미지를 위아래 100px씩 크게(1920x1000 이상) 만들기 (800x400까지 커버)
//    → 여유분이 모자라면 리포트에 몇 px 더 필요한지 표시
//  - 맞춰 넣기에서 좌우 여백은 배경(제품)과 같은 배율 → 타이틀 왼쪽·제품 오른쪽 여백 비율을 대표 배너와 같게
//  - 가장자리에서 15% 넘게 떨어진 요소(제품 위 뱃지 등)는 배경(제품)과 같은 자리를 따라감
//  - 위치는 레이어 스타일(그림자 등)을 뺀 실제 모양 기준으로 잼
//  - 배경 안 작은 꾸밈이 타이틀·쿠폰·뱃지 가까이(세로 10% 이내) 있으면 그 요소를 따라가서 간격 유지
//    배경 그룹 안 꾸밈(그룹·작은 레이어)은 가까운 가장자리 기준으로 따로 배치 (위에 매달린 장식은 위에)
//  - 꽉 채우기를 고르면 자를 때 지킬 쪽 선택 가능
//  - 대표 배너와 같은 크기는 그대로 저장
//  - 사이즈 줄 끝에 png 를 쓰면 PNG로 저장 (예: App_Popup 800x800 png)
//  - 창 아래 버튼 두 개 (v0.9.4): [1단계 미리보기 만들기] / [2단계 최종 만들기]
//    1단계 → variations/preview 에 JPG만 빠르게 (대시보드에 올려 OK 확인)
//              파일 이름 끝 __1920x800 = 어느 대표 배너에서 만든 미리보기인지 (대표끼리 비교용)
//              확정 → OK한 사이즈만 PSD + 이미지. 미리보기와 같은 계산이라 결과가 똑같음
//  - 사이즈 목록은 대표 배너 크기별로 따로 기억 (처음엔 그 대표와 같은 비율 그룹의 채널을 자동으로 채움)
//  - 대표와 비율 차이가 큰 사이즈나 다른 그룹 사이즈가 있으면 만들기 전에 한 번 더 물어봄
//  - 1단계가 끝나면 preview/미리보기_확인.html 을 만들어 브라우저로 자동으로 열어요
//    (OK·수정 필요·대표 버전 고르기 → 대시보드 [2단계용 OK 목록 저장])
//    PSD 폴더에 b_dashboard.html 이 있으면 그 대시보드를 대신 열고, 결과는 variations/osmu_review_data.js 로 바로 뜸
//    preview·export 폴더의 모든 대표·변형(예전 실행, 다른 폴더의 대표 포함)을 그룹별로 모아 보여 줌
//    대표 배너 원본도 preview/프로모션명__src_가로x세로.jpg 로 같이 내보내 화면 맨 위와 각 카드 옆에 보여 줌
//  - [2단계 최종 만들기]는 다운로드 폴더의 OK 목록(osmu_confirm_*.txt)을 불러와서 그것만 만들어요. 못 찾으면 실행하지 않아요
//  - v1.0 자동 모드: 도우미(osmu_helper.ps1 → osmu_auto.jsx)가 $.global.OSMU_AUTO 를 주고 부르면 창 없이 돎
//    (작업 계획/OK 목록 파일의 이 대표 몫으로 바로 실행, 알림은 창 대신 진행 파일에 기록)
//  - 결과: variations/psd (손보기용 PSD), variations/export (JPG/PNG), variations/report.txt
#target photoshop
app.bringToFront();

(function () {
    // v1.0 자동 모드: 알림 창 대신 기록, 확인 창은 자동으로 "예"
    var AUTO = $.global.OSMU_AUTO || null;
    function say(m) { if (AUTO) AUTO.msgs.push(String(m)); else alert(m); }
    function ask(m) { if (AUTO) { AUTO.msgs.push('(자동으로 진행) ' + String(m)); return true; } return confirm(m); }
    var CFG = { pad: 0.06, maxUp: 1.6, jpgQuality: 90 };
    // 미리보기 확인 화면 (HTML) 조각
    var RV_HEAD = "<!DOCTYPE html>\n<html lang=\"ko\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>미리보기 확인</title>\n<style>\n:root{color-scheme:light;--acc:#c2410c;--line:#e7e2dc;--sub:#62594f;--soft:#f7f4f0;--red:#b3261e;--grn:#2f7d32}\n*{box-sizing:border-box;min-width:0}body{margin:0;font:16px/1.5 \"Pretendard\",\"Malgun Gothic\",\"Apple SD Gothic Neo\",sans-serif;color:#17140f;background:#fff}\nheader{position:sticky;top:0;z-index:2;background:#fff;border-bottom:1px solid var(--line);padding:14px max(3vw,16px)}\nh1{font-size:26px;margin:0 0 2px}.sub{color:var(--sub);font-size:14px;margin:0}\n.bar{display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center;margin-top:10px}\n.kpi{font-size:14px;color:var(--sub)}.kpi b{font-size:22px;color:#17140f;margin-right:3px}\nbutton{font:inherit;font-size:15px;min-height:42px;padding:0 14px;border-radius:10px;border:1px solid var(--line);background:#fff;cursor:pointer;font-weight:600}\nbutton.pri{background:var(--acc);border-color:var(--acc);color:#fff}button.on{outline:3px solid var(--acc);outline-offset:1px}\nmain{padding:16px max(3vw,16px) 60px;display:grid;gap:18px}\n.ch{border:1px solid var(--line);border-radius:14px;padding:14px}.ch.ok{border-color:var(--grn)}.ch.fix{border-color:var(--red)}\n.ch h2{font-size:18px;margin:0}.top{display:flex;flex-wrap:wrap;justify-content:space-between;gap:8px;align-items:center}\n.pill{font-size:13px;font-weight:700;padding:2px 10px;border-radius:999px;background:var(--soft);color:var(--sub)}\n.ok .pill{background:#e8f5e9;color:var(--grn)}.fix .pill{background:#fdecea;color:var(--red)}\n.vers{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),460px));gap:14px;margin-top:10px}\n.ver{border-radius:10px;background:var(--soft);padding:10px}.ver.sel{outline:3px solid var(--grn)}\n.ver img{display:block;max-width:100%;max-height:300px;width:auto;height:auto;margin:0 auto;background:#ddd;border-radius:6px;cursor:zoom-in}\n.ver .top{margin-top:8px}.sm{font-size:13px;color:var(--sub)}\n.row{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}\n.msg{font-size:14px;margin-top:6px;color:var(--grn);min-height:20px}.msg.e{color:var(--red)}\n#zoom{position:fixed;inset:0;background:rgba(0,0,0,.85);display:none;align-items:center;justify-content:center;z-index:9;cursor:zoom-out}#zoom img{max-width:96vw;max-height:94vh}\n#origs{display:flex;flex-wrap:wrap;gap:16px;margin-top:8px}.orig{background:var(--soft);border-radius:10px;padding:10px}.orig img{display:block;max-height:220px;max-width:100%;border-radius:6px;cursor:zoom-in}\n.pair{display:flex;gap:10px;align-items:flex-start}.pair .mini{flex:none;width:30%;max-width:150px}.pair .mini img{max-height:120px;opacity:.95}.pair .mini .sm{font-size:12px}.pair .big{flex:1}\n.grp{display:grid;gap:14px;padding-top:6px}.gh{font-size:21px;margin:8px 0 0;padding-top:12px;border-top:2px solid #17140f}.origrow{display:flex;flex-wrap:wrap;gap:14px}.ch h3{font-size:17px;margin:0}\npre{background:var(--soft);padding:10px;border-radius:8px;font-size:13px;white-space:pre-wrap}\n</style></head><body>\n";
    var RV_BODY = "<header><h1>미리보기 확인</h1><p class=\"sub\" id=\"meta\"></p>\n<div class=\"bar\"><div class=\"kpi\" id=\"kpi\" style=\"display:flex;gap:16px;flex-wrap:wrap\"></div>\n<button class=\"pri\" id=\"go\">2단계로 넘기기 (OK 목록 저장)</button><button id=\"all\">나머지 모두 OK</button><button id=\"reset\">표시 지우기</button></div>\n<p class=\"msg\" id=\"msg\"></p></header>\n<section style=\"padding:14px max(3vw,16px) 0\"><p class=\"sm\" style=\"margin:0\">그룹마다 맨 위에 직접 디자인한 대표 원본이 있고, 아래에 변형 사이즈가 있어요. 각 버전 왼쪽 작은 그림이 그 버전을 만든 대표 원본이에요.</p><div id=\"origs\" hidden></div></section>\n<main id=\"list\"></main>\n<section style=\"padding:0 max(3vw,16px) 40px\"><p class=\"sm\">이미지를 누르면 크게 보여요. 이 화면은 포토샵 스크립트가 1단계 미리보기를 끝낼 때마다 새로 만들어요. 같은 사이즈를 다른 대표로도 만들면 버전이 나란히 나와요.</p><pre id=\"out\"></pre></section>\n<div id=\"zoom\"><img id=\"zimg\" alt=\"크게 보기\"></div>\n";
    var RV_JS = "{\nconst $=id=>document.getElementById(id);\nconst esc=s=>String(s??'').replace(/[&<>\"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c]));\nconst K='osmuReview_'+D.prefix;\nlet st={};try{st=JSON.parse(localStorage.getItem(K))||{}}catch(e){}\nconst save=()=>{try{localStorage.setItem(K,JSON.stringify(st))}catch(e){}};\nconst grp=(w,h)=>{const r=w/h;return r>=1.8?'w':r>=1.2?'m':r>=.85?'s':'t'};\nconst GN={w:'와이드',m:'가로',s:'정사각',t:'세로'};\nconst S=D.srcs||{};\nconst KN={pv:'미리보기',old:'이전 미리보기',final:'확정본 (export)'};\nconst chs=[];\nD.items.slice().sort((a,b)=>b.ms-a.ms).forEach(it=>{let c=chs.find(x=>x.id===it.id&&x.w===it.w&&x.h===it.h);if(!c){c={id:it.id,w:it.w,h:it.h,vers:[]};chs.push(c)}\n  if(!c.vers.some(v=>v.kind===it.kind&&v.from===it.from))c.vers.push(it)});\nchs.forEach(c=>{const hv=c.vers.find(v=>v.from&&grp(...v.from.split('x').map(Number))===grp(c.w,c.h));c.home=hv?hv.from:(c.vers.find(v=>v.from)||{}).from||'';\n  const ord={pv:0,old:1,final:2};c.vers.sort((a,b)=>(ord[a.kind]-ord[b.kind])||(a.from===c.home?-1:b.from===c.home?1:0))});\nconst reps=[...new Set(D.items.map(i=>i.from).filter(Boolean).concat(Object.keys(S)))];\nconst okOf=c=>st[c.id+'_'+c.w+'x'+c.h];\n/* 대표 정보가 없는 예전 결과: 같은 그룹 대표가 하나뿐이면 그 대표에서 만든 걸로 봄 */\nchs.forEach(c=>{const g=grp(c.w,c.h),cand=reps.filter(r=>grp(...r.split('x').map(Number))===g);c.vers.forEach(v=>{if(!v.from&&cand.length===1)v.guess=cand[0]})});\nconst src=v=>v.from||v.guess||'';\nfunction verHTML(c,v,d){const f=src(v),key=c.id+'_'+c.w+'x'+c.h,n=c.vers.length;\n  const sel=d.s==='ok'&&(v.kind==='final'?d.keep&&d.file===v.file:!d.keep&&d.from===f&&d.file===v.file);\n  const btn=v.kind==='final'?`<button class=\"pri\" data-keep=\"${esc(key)}\" data-file=\"${esc(v.file)}\">이 확정본 그대로 쓰기</button>`:f?`<button class=\"pri\" data-ok=\"${esc(key)}\" data-from=\"${esc(f)}\" data-file=\"${esc(v.file)}\">${n>1?'이 버전으로 OK':'OK'}</button>`:'';\n  return `<div class=\"ver ${sel?'sel':''}\"><div class=\"pair\">${f&&S[f]?`<div class=\"mini\"><img src=\"${esc(S[f])}\" alt=\"${esc(f)} 대표 원본\" data-z=\"${esc(S[f])}\"><div class=\"sm\">원본 ${esc(f)}</div></div>`:''}<div class=\"big\"><img src=\"${esc(v.file)}\" alt=\"${esc(c.id)} ${esc(KN[v.kind])}\" data-z=\"${esc(v.file)}\"></div></div>\n   <div class=\"top\"><span class=\"sm\">${esc(KN[v.kind])}${f?` · ${esc(f)} 대표에서${v.guess?' (추정)':''}`:''}${f&&f===c.home?' (기본)':''} · ${esc(v.at)}</span>${btn}</div>\n   ${!f&&v.kind!=='final'?'<div class=\"sm\">어느 대표에서 만들었는지 몰라서 고를 수 없어요. 다시 1단계로 만들면 고를 수 있어요.</div>':''}</div>`}\nfunction render(){\n  const ok=chs.filter(c=>okOf(c)&&okOf(c).s==='ok').length,fix=chs.filter(c=>okOf(c)&&okOf(c).s==='fix').length;\n  $('kpi').innerHTML=`<span><b>${chs.length}</b>사이즈</span><span><b style=\"color:var(--grn)\">${ok}</b>OK</span><span><b style=\"color:var(--red)\">${fix}</b>수정 필요</span><span><b>${chs.length-ok-fix}</b>아직 안 봄</span>`;\n  $('origs').innerHTML='';\n  const gs=['w','m','s','t'].filter(g=>chs.some(c=>grp(c.w,c.h)===g)||Object.keys(S).some(k=>grp(...k.split('x').map(Number))===g));\n  $('list').innerHTML=gs.map(g=>{const os=Object.keys(S).filter(k=>grp(...k.split('x').map(Number))===g),cs=chs.filter(c=>grp(c.w,c.h)===g);\n    return `<section class=\"grp\"><h2 class=\"gh\">${GN[g]} 그룹</h2>\n     <div class=\"origrow\">${os.map(k=>`<div class=\"orig\"><img src=\"${esc(S[k])}\" alt=\"${esc(k)} 대표 원본\" data-z=\"${esc(S[k])}\"><div class=\"sm\" style=\"margin-top:6px\">직접 디자인 · ${GN[g]} 대표 ${esc(k)}</div></div>`).join('')||'<p class=\"sm\">이 그룹 대표 원본 이미지가 없어요. 그 대표 PSD로 1단계를 돌리면 생겨요.</p>'}</div>\n     ${cs.map(c=>{const d=okOf(c)||{},cls=d.s==='ok'?'ok':d.s==='fix'?'fix':'';\n      return `<div class=\"ch ${cls}\"><div class=\"top\"><h3>${esc(c.id)} <span class=\"sm\">${c.w}×${c.h}</span></h3><span class=\"pill\">${d.s==='ok'?(d.keep?'기존 확정본 사용':esc(d.from)+' 대표 버전 OK'):d.s==='fix'?'수정 필요':'확인 전'}</span></div>\n       <div class=\"vers\">${c.vers.map(v=>verHTML(c,v,d)).join('')}</div>\n       <div class=\"row\"><button data-fix=\"${esc(c.id+'_'+c.w+'x'+c.h)}\">수정 필요</button>${reps.filter(r=>!c.vers.some(v=>v.kind==='pv'&&v.from===r)).map(r=>`<button data-alt=\"${esc(c.id)} ${c.w}x${c.h}\" data-r=\"${esc(r)}\">${esc(r)} 대표로도 만들어 보기</button>`).join('')}</div></div>`}).join('')}</section>`}).join('')||'<p>미리보기 이미지가 없어요.</p>';\n}\nfunction confirmText(){return chs.filter(c=>okOf(c)&&okOf(c).s==='ok'&&!okOf(c).keep).map(c=>`${c.id} ${c.w}x${c.h} @${okOf(c).from}`).join('\\n')}\nconst keepList=()=>chs.filter(c=>okOf(c)&&okOf(c).s==='ok'&&okOf(c).keep).map(c=>c.id+' '+c.w+'x'+c.h);\nconst say=(m,e)=>{$('msg').textContent=m;$('msg').className='msg'+(e?' e':'')};\ndocument.addEventListener('click',async e=>{const t=e.target;\n  if(t.dataset.z){$('zimg').src=t.dataset.z;$('zoom').style.display='flex';return}\n  if(t.closest('#zoom')){$('zoom').style.display='none';return}\n  if(t.dataset.ok){st[t.dataset.ok]={s:'ok',from:t.dataset.from,file:t.dataset.file};save();render();return}\n  if(t.dataset.keep){st[t.dataset.keep]={s:'ok',keep:true,file:t.dataset.file};save();render();return}\n  if(t.dataset.fix){st[t.dataset.fix]={s:'fix'};save();render();return}\n  if(t.dataset.alt){const line=t.dataset.alt;try{await navigator.clipboard.writeText(line)}catch(_){}\n    say(`\"${line}\" 를 복사했어요. ${t.dataset.r} 대표 PSD에서 스크립트를 열고 1단계 사이즈 칸 맨 아래에 붙여 넣어 실행하면, 이 화면에 두 버전이 나란히 나와요.`);return}\n  if(t.id==='all'){chs.forEach(c=>{if(okOf(c))return;const v=c.vers.find(x=>x.kind!=='final'&&src(x)===c.home)||c.vers.find(x=>x.kind!=='final'&&src(x));if(v)st[c.id+'_'+c.w+'x'+c.h]={s:'ok',from:src(v),file:v.file}});save();render();return}\n  if(t.id==='go'){const txt=confirmText(),kp=keepList();if(!txt){say(kp.length?`새로 만들 사이즈가 없어요. 기존 확정본을 쓰는 사이즈: ${kp.join(', ')}`:'OK한 사이즈가 없어요.',!kp.length);return}\n    try{await navigator.clipboard.writeText(txt)}catch(_){}\n    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'text/plain'}));a.download='osmu_confirm_'+D.prefix+'.txt';document.body.appendChild(a);a.click();a.remove();\n    $('out').textContent=txt+(kp.length?'\\n\\n(기존 확정본 그대로 씀: '+kp.join(', ')+')':'');\n    say('2단계 목록을 저장했어요 (다운로드 폴더). 포토샵에서 대표 PSD를 열고 스크립트를 실행한 뒤 \"만들 것\"을 2단계 확정으로 바꾸면 이 목록을 자동으로 불러와요. 대표가 여러 개면 대표 PSD마다 한 번씩 실행해 주세요.');return}\n  if(t.id==='reset'){st={};save();render();say('표시를 모두 지웠어요.')}\n});\n$('meta').textContent=`${D.prefix} · ${D.when} 기준 · 이미지 ${D.items.length}장 (미리보기 + 확정본)`;\nrender();\n}";
    var ROLE = {
        '텍스트': ['텍스트', '텍스트그룹', '카피', 'text', 'copy'],
        '상품':   ['상품', '제품', 'product'],
        '뱃지':   ['뱃지', '배지', '할인', 'badge'],
        '배경':   ['배경', 'bg', 'background']
    };
    // 전체 채널 목록 (대시보드와 같은 이름). 대표 배너 비율 그룹에 맞는 것만 처음 목록에 채움
    var ALL_SIZES = [['Mall_PC', 1920, 800], ['Mall_M', 980, 950], ['SmartStore_M', 750, 600], ['CRM_Kakao', 800, 400], ['CRM_1', 628, 270], ['CRM_2', 628, 380], ['CRM_3', 800, 600]];
    // 주의: 포토샵 스크립트(ExtendScript)는 a ? b : c ? d : e 처럼 이어 쓴 조건식을 잘못 계산해서 if 로 씀
    function grpOf(w, h) {
        var r = w / h;
        if (r >= 1.8) return 'wide';
        if (r >= 1.2) return 'mid';
        if (r >= 0.85) return 'square';
        return 'tall';
    }
    var GNAME = { wide: '와이드', mid: '가로', square: '정사각', tall: '세로' };
    var R = { err: [], auto: [], info: [] };

    var KEYMAP = {};
    for (var k in ROLE) for (var a = 0; a < ROLE[k].length; a++) KEYMAP[ROLE[k][a].toLowerCase()] = k;

    // ---------- 시작 전 점검 ----------
    if (!app.documents.length) { say('대표 배너 PSD를 먼저 열어 주세요.'); return; }
    var src = app.activeDocument;
    try { src.path; } catch (e) { say('PSD를 한 번 저장한 뒤 실행해 주세요.\n(결과 폴더를 PSD 옆에 만들어요)'); return; }
    // PSD가 TestA/master/<기획전>/ 안에 있으면 결과는 TestA/variations 에 모음. 그 밖에는 예전처럼 PSD 옆
    var BASE = src.path;
    try { var up1 = src.path.parent; if (up1 && decodeURI(up1.name) == 'master' && new File(up1.parent + '/osmu_auto.jsx').exists) BASE = up1.parent; } catch (e) {}

    var saved = { ru: app.preferences.rulerUnits, tu: app.preferences.typeUnits, dd: app.displayDialogs };
    app.preferences.rulerUnits = Units.PIXELS;
    app.preferences.typeUnits = TypeUnits.POINTS;

    for (var i = 0; i < src.layers.length; i++) {
        if (src.layers[i].typename == 'LayerSet' && isArtboard(src, src.layers[i])) {
            restore();
            say('아트보드 안에 디자인이 있어요.\n레이어 > 아트보드 해제(그룹 해제) 후 일반 캔버스로 바꿔서 다시 실행해 주세요.');
            return;
        }
    }
    var found = rolesOf(src);
    var roleList = [];
    for (var r in ROLE) if (found[r]) roleList.push(r);

    // ---------- 설정 창 ----------
    var baseName = String(src.name).replace(/\.[^.]+$/, '');
    var w = new Window('dialog', '대표 배너 → 사이즈 변형');
    w.alignChildren = 'fill';
    w.add('statictext', undefined, '대표 배너: ' + src.width.as('px') + ' x ' + src.height.as('px') + '   ·   배경 그룹: ' + (found['배경'] ? '있음' : '없음 (꽉 찬 레이어를 배경으로 봄)'));
    var mg = w.add('group'); mg.add('statictext', undefined, '방식');
    var md = mg.add('dropdownlist', undefined, ['대표 배치 유지 (위치 그대로, 크기만 맞춤)', '자동 재배치 (텍스트/상품/뱃지 그룹을 정해진 자리로)']);
    md.selection = 0;
    w.add('statictext', undefined, '파일 이름 앞부분 (대시보드 프로모션명과 같게 쓰면 결과를 바로 올릴 수 있어요)');
    var nm = w.add('edittext', undefined, baseName); nm.characters = 36;
    w.add('statictext', undefined, '만들 사이즈: 한 줄에 "채널이름 가로x세로"  또는 대시보드 [설정 복사] 내용을 그대로 붙여넣기');
    var SW = Math.round(src.width.as('px')), SH = Math.round(src.height.as('px')), SG = grpOf(SW, SH);
    var SAVE = new File(Folder.userData + '/osmu_variation_sizes_' + SW + 'x' + SH + '.txt');
    var groupList = [];
    for (var gi = 0; gi < ALL_SIZES.length; gi++) if (grpOf(ALL_SIZES[gi][1], ALL_SIZES[gi][2]) == SG) groupList.push(ALL_SIZES[gi][0] + ' ' + ALL_SIZES[gi][1] + 'x' + ALL_SIZES[gi][2]);
    var DEFAULT_SIZES = groupList.join('\n');
    w.add('statictext', undefined, '→ 이 대표(' + SW + 'x' + SH + ')는 ' + GNAME[SG] + ' 그룹이에요. 아래 목록은 이 대표 크기용으로 따로 기억해요.');
    // 기억한 목록에 다른 그룹 사이즈가 섞여 있으면(예전 버그·다른 대표 목록) 그룹 기본 목록으로 시작
    var savedTx = readText(SAVE), mixed = false, sv = parseSizes(savedTx);
    for (var mi = 0; mi < sv.length; mi++) if (grpOf(sv[mi].w, sv[mi].h) != SG) mixed = true;
    R.err = [];
    // v0.9: 대시보드 [작업 계획 저장] 파일(osmu_plan_*.txt)에서 이 대표(@가로x세로)로 만들기로 한 배너만 불러옴
    var PLAN = null; try { PLAN = AUTO ? tagFile(new File(AUTO.file)) : loadPlan(); } catch (e) { PLAN = null; }
    if (!PLAN || PLAN.none) {
        say((PLAN && PLAN.total ? '다운로드 폴더의 작업 계획 파일(osmu_plan_*.txt) ' + PLAN.total + '개 중에 이 대표(' + SW + 'x' + SH + ')로 만들 배너가 들어 있는 게 없어요.' : '다운로드 폴더에서 대시보드 작업 계획 파일(osmu_plan_*.txt)을 못 찾았어요.') +
            '\n\n' + GNAME[SG] + ' 그룹 기본 목록으로 시작할게요.\n대시보드 4번에서 [작업 계획 저장]을 눌렀는지, 2번에서 이 사이즈가 대표인지 확인해 주세요.');
        PLAN = null;
    }
    var startTx = (savedTx && !mixed) ? savedTx : DEFAULT_SIZES, startInfo = '';
    if (PLAN && PLAN.n) {
        startTx = PLAN.text; if (PLAN.prefix) nm.text = PLAN.prefix;
        startInfo = '대시보드 작업 계획(' + PLAN.name + ', ' + PLAN.when + ')에서 이 대표로 만들 ' + PLAN.n + '종을 불러왔어요.';
    } else if (mixed) startInfo = '※ 기억한 목록에 다른 그룹 사이즈가 섞여 있어서 ' + GNAME[SG] + ' 그룹 기본 목록으로 바꿨어요.';
    var tx = w.add('edittext', undefined, startTx, { multiline: true, scrolling: true });
    var rb = w.add('button', undefined, GNAME[SG] + ' 그룹 기본 목록으로 채우기');
    rb.onClick = function () { tx.text = DEFAULT_SIZES; };
    tx.preferredSize = [460, 200];
    var g = w.add('group'); g.add('statictext', undefined, '배경 처리');
    var dd = g.add('dropdownlist', undefined, ['안 자르고 맞춰 넣기 (배경+제품 합본용 · 배경 이미지 위아래 여유분 사용)', '꽉 채우기 (비율 유지, 가장자리 잘림)', '늘려서 채우기 (단색·그라데이션 배경용)']);
    dd.selection = 0;
    var cg = w.add('group'); cg.add('statictext', undefined, '꽉 채우기일 때 지킬 쪽');
    var cp = cg.add('dropdownlist', undefined, ['가운데', '오른쪽 지키기 (왼쪽부터 자름)', '왼쪽 지키기 (오른쪽부터 자름)', '위 지키기 (아래부터 자름)', '아래 지키기 (위부터 자름)']);
    cp.selection = 0;
    var cinfo = w.add('statictext', undefined, startInfo, { multiline: true }); cinfo.preferredSize = [460, 34];
    var dashTx = (PLAN && PLAN.n) ? PLAN.text : null;   // 대시보드에서 고른 목록이면 그룹 경고는 생략
    // v0.9.4: "만들 것" 드롭다운 대신 버튼 두 개. 2단계는 OK 목록을 불러와야만 실행
    var MODE = 0;   // 1 = 1단계 미리보기, 2 = 2단계 최종
    var bt = w.add('group'); bt.alignment = 'right';
    bt.add('button', undefined, '취소', { name: 'cancel' });
    var b1 = bt.add('button', undefined, '1단계 미리보기 만들기');
    var b2 = bt.add('button', undefined, '2단계 최종 만들기');
    w.add('statictext', undefined, '1단계: 위 목록으로 JPG 미리보기만 빠르게 (preview 폴더)   ·   2단계: 대시보드에서 OK한 것만 PSD + JPG (psd·export 폴더)');
    b1.onClick = function () { MODE = 1; w.close(1); };
    b2.onClick = function () {
        var c = null; try { c = loadConfirm((safe(nm.text) || safe(baseName)).replace(/_+$/, '')); } catch (e) { c = null; }
        if (!c || !c.n) {
            say((c && c.total ? '다운로드 폴더의 OK 목록 파일(osmu_confirm_*.txt) ' + c.total + '개에 이 대표(' + SW + 'x' + SH + ')로 OK한 배너가 없어요.' : '다운로드 폴더에서 OK 목록 파일(osmu_confirm_*.txt)을 못 찾았어요.') +
                '\n\n2단계는 실행하지 않았어요.\n대시보드 3번 카드에서 OK를 누른 뒤 6번 [2단계용 OK 목록 저장]을 누르고, 다시 [2단계 최종 만들기]를 눌러 주세요.');
            return;
        }
        if (!ask('대시보드에서 OK한 목록으로 최종 PSD + JPG를 만들어요.\n(' + c.name + ')\n\n' + c.text + '\n\n이대로 만들까요?')) return;
        tx.text = c.text; dashTx = c.text; if (c.prefix) nm.text = c.prefix;
        MODE = 2; w.close(1);
    };
    if (AUTO) {
        // 자동 모드: 창을 띄우지 않고 도우미가 넘긴 파일의 이 대표 몫으로 바로 실행
        if (!PLAN || !PLAN.n) { AUTO.msgs.push('이 대표(' + SW + 'x' + SH + ')로 만들 배너가 파일에 없어요.'); restore(); return; }
        tx.text = PLAN.text; dashTx = PLAN.text; if (PLAN.prefix) nm.text = PLAN.prefix;
        MODE = AUTO.mode;
    } else if (w.show() != 1 || !MODE) { restore(); return; }

    var sizes = parseSizes(tx.text);
    if (!sizes.length) { restore(); say('사이즈를 읽지 못했어요. 예: PC_Main 1200x628'); return; }
    // 실수 막기: 비율 차이가 큰 사이즈, 다른 그룹 사이즈가 있으면 한 번 더 확인
    var warnList = [], fromDash = dashTx !== null && tx.text == dashTx;
    for (var wi = 0; wi < sizes.length; wi++) {
        var z = sizes[wi], rd = Math.max((z.w / z.h) / (SW / SH), (SW / SH) / (z.w / z.h));
        if ((!fromDash && grpOf(z.w, z.h) != SG) || rd > 1.4) warnList.push('  · ' + z.id + ' ' + z.w + 'x' + z.h + '  (' + GNAME[grpOf(z.w, z.h)] + ' 그룹, 비율 차이 ' + Math.round((rd - 1) * 100) + '%)');
    }
    if (warnList.length && !ask('이 대표 배너(' + SW + 'x' + SH + ', ' + GNAME[SG] + ')와 맞지 않는 사이즈가 있어요:\n\n' + warnList.join('\n') + (fromDash ? '\n\n대시보드에서 고른 대로 만들지만, 비율 차이가 커서 많이 잘리거나 여백이 생길 수 있어요.\n그래도 만들까요?' : '\n\n다른 대표의 목록이 남아 있는 건 아닌지 확인해 주세요.\n그래도 만들까요?'))) { restore(); return; }
    if (MODE == 1) writeText(SAVE, tx.text);
    var prefix = (safe(nm.text) || safe(baseName)).replace(/_+$/, '');   // 끝의 _ 는 빼서 구분자가 겹치지 않게
    var MX = null;
    var BGMODE = ['fit', 'cover', 'stretch'][dd.selection.index];
    var stretchBg = BGMODE == 'stretch';
    var BGA = [[0.5, 0.5], [1, 0.5], [0, 0.5], [0.5, 0], [0.5, 1]][cp.selection.index];
    var keepMode = md.selection.index == 0;
    var PREVIEW = MODE == 1;
    if (!keepMode && !(found['텍스트'] || found['상품'] || found['뱃지'])) {
        restore();
        say('자동 재배치는 맨 위 그룹 이름이 텍스트 / 상품 / 뱃지 / 배경 이어야 해요.\n대표 배치 유지 방식을 쓰거나 그룹 이름을 바꿔 주세요.');
        return;
    }

    // ---------- 실행 ----------
    app.displayDialogs = DialogModes.NO;
    var outs = [], openDocs = [];
    try {
        var root = ensure(BASE + '/variations'), psdDir, expDir, repDir;
        if (PREVIEW) { expDir = repDir = ensure(root + '/preview'); try { exportSource(expDir); } catch (e) { R.info.push('대표 원본 미리보기를 못 만들었어요: ' + e); } }
        else { psdDir = ensure(ensure(root + '/psd') + '/' + prefix); expDir = ensure(ensure(root + '/export') + '/' + prefix); repDir = root; }   // 최종 파일은 기획전별 폴더에
        for (var s = 0; s < sizes.length; s++) {
            var S = sizes[s];
            try { outs.push(makeSize(S)); }
            catch (e) { R.err.push('[' + S.id + '] 만들기 실패: ' + e + (e.line ? ' (line ' + e.line + ')' : '')); closeExtra(); }
        }
        writeReport(repDir);
        if (AUTO) { AUTO.outs = outs.length; AUTO.errs = R.err.slice(0); }
        app.activeDocument = src;
        if (PREVIEW) {
            var rv = null, rvErr = '';
            var rvOpen = false, isDash = false;
            try { rv = buildReview(repDir); isDash = /^b_dashboard.*\.html?$/i.test(decodeURI(rv.name)); rvOpen = AUTO ? true : rv.execute(); } catch (e) { rvErr = String(e); }
            var rvMsg;
            if (!rv) rvMsg = '▶ 미리보기 화면을 못 만들었어요: ' + rvErr + '\n   폴더: ' + decodeURI(repDir.fsName);
            else if (isDash) rvMsg = (rvOpen ? '▶ 대시보드를 열었어요. "채널별 결과" 카드에 미리보기가 바로 떠요.' : '▶ 대시보드를 자동으로 열지 못했어요' + (rvErr ? ' (' + rvErr + ')' : '') + '.') + '\n   안 열렸으면 이 파일을 더블클릭해 주세요:\n   ' + decodeURI(rv.fsName);
            else rvMsg = '▶ b_dashboard.html을 못 찾아서 대신 미리보기 확인 화면을 열었어요.\n   찾아본 폴더:\n   ' + DASH_LOOKED.join('\n   ') + '\n   이 중 한 곳에 b_dashboard.html을 두면 다음부터 대시보드가 열려요.\n   미리보기 화면 파일: ' + decodeURI(rv.fsName);
            say('1단계 미리보기 ' + outs.length + '종 완료\n\n' + rvMsg + '\n\n대시보드에서 OK를 고른 뒤 6번 [2단계용 OK 목록 저장]을 누르고,\n스크립트를 다시 실행해 [2단계 최종 만들기]를 누르면 OK한 것만 만들어요.\n\n확인 필요 ' + R.err.length + '건 · 자동 처리 ' + R.auto.length + '건 (preview/report.txt)');
        }
        else {
            // v0.9: 최종 결과도 대시보드 카드에 뜨도록 데이터 파일을 다시 씀
            var rv2 = null; try { rv2 = buildReview(ensure(root + '/preview')); if (/^b_dashboard.*\.html?$/i.test(decodeURI(rv2.name))) { if (!AUTO && !rv2.execute()) rv2 = null; } else rv2 = null; } catch (e) { rv2 = null; }
            say('2단계 확정 ' + outs.length + '종 완료\n\n' + (rv2 ? '▶ 대시보드를 열었어요. 카드에 최종 이미지가 떠요.\n\n' : '') + '▶ 이미지 폴더\n' + decodeURI(expDir.fsName) + '\n\n▶ 손보기용 PSD 폴더\n' + decodeURI(psdDir.fsName) + '\n\n확인 필요 ' + R.err.length + '건 · 자동 처리 ' + R.auto.length + '건\n자세한 내용은 ' + decodeURI(root.fsName) + '\\report.txt');
        }
    } catch (e) {
        say('예상 못 한 오류로 멈췄어요: ' + e + (e.line ? ' (line ' + e.line + ')' : '') + '\n이 문구를 그대로 전달해 주세요.');
    } finally { restore(); }

    // ---------- 사이즈 하나 만들기 ----------
    function makeSize(S) {
        var W = S.w, H = S.h, ratio = W / H;
        app.activeDocument = src;
        var d = src.duplicate(prefix + '_' + S.id, false);
        openDocs.push(d);
        app.activeDocument = d;
        var W0 = d.width.as('px'), H0 = d.height.as('px');
        // 잠긴 배경 레이어는 일반 레이어로 (캔버스를 바꿔도 잘리지 않게)
        for (var i = 0; i < d.artLayers.length; i++) if (d.artLayers[i].isBackgroundLayer) { d.artLayers[i].isBackgroundLayer = false; }
        var F = rolesOf(d), p = Math.round(CFG.pad * Math.min(W, H));
        for (var u in F) { if (u == 'other') { for (var q = 0; q < F.other.length; q++) unlock(F.other[q]); } else unlock(F[u]); }
        if (W == W0 && H == H0) { R.info.push('[' + S.id + '] 대표 배너와 같은 크기 → 배치 그대로 저장'); return saveOut(d, S); }
        if (keepMode) { keepLayout(d, S, W0, H0, F); return saveOut(d, S); }
        d.resizeCanvas(new UnitValue(W, 'px'), new UnitValue(H, 'px'), AnchorPosition.MIDDLECENTER);
        var shape = 'square';
        if (ratio >= 1.45) shape = 'wide';
        else if (ratio >= 1.12) shape = 'r43';

        // 배경
        if (F['배경']) { fitBg(F['배경'], S, W0, H0, W, H); extendBg(d, [F['배경']], S, W0, H0, W, H); }
        else R.info.push('[' + S.id + '] 배경 그룹 없음 → 늘어난 캔버스는 투명/배경색으로 남음');
        // 그 외 레이어는 배경처럼 비율대로 따라감
        var s0 = Math.max(W / W0, H / H0);
        for (var o = 0; o < F.other.length; o++) scaleAround(F.other[o], s0, W / 2, H / 2);

        // 배치 상자 [left, top, right, bottom]
        var T, P, B, bs;
        if (shape == 'wide') {
            T = [p, p, W * 0.52, H - p];
            P = [W * 0.58, p, W - p, H - p];
            bs = Math.min(H * 0.32, W * 0.16); B = [W * 0.56, p, W * 0.56 + bs, p + bs];
        } else if (shape == 'r43') {
            T = [p, p, W - p, H * 0.48];
            P = [W * 0.42, H * 0.46, W - p, H - p];
            bs = Math.min(W * 0.24, H * 0.3); B = [p, H - p - bs, p + bs, H - p];
        } else {
            T = [p, p, W - p, H * 0.44];
            P = [W * 0.2, H * 0.47, W * 0.8, H - p];
            bs = W * 0.22; B = [p, H - p - bs, p + bs, H - p];
        }
        fit(S, F['텍스트'], T, shape == 'wide' ? 'lc' : 'lt', '텍스트');
        fit(S, F['상품'], P, 'cb', '상품');
        fit(S, F['뱃지'], B, 'cc', '뱃지');

        return saveOut(d, S);
    }

    // 저장: 손보기용 PSD + JPG/PNG
    function saveOut(d, S) {
        var W = S.w, H = S.h;
        var base = prefix + '_' + safe(S.id) + '_' + W + 'x' + H;
        if (!PREVIEW) { var psd = new File(psdDir + '/' + base + '.psd'); d.saveAs(psd, new PhotoshopSaveOptions(), true); }
        var t = d.duplicate(base + '_tmp', true);
        openDocs.push(t);
        app.activeDocument = t;
        if (t.mode != DocumentMode.RGB) t.changeMode(ChangeMode.RGB);
        if (t.bitsPerChannel != BitsPerChannelType.EIGHT) t.bitsPerChannel = BitsPerChannelType.EIGHT;
        var isPng = S.fmt == 'png' && !PREVIEW;
        // 미리보기 파일 이름 끝에 대표 배너 크기를 붙여서, 같은 사이즈를 다른 대표로 만든 미리보기와 구분
        var tag = PREVIEW ? '__' + Math.round(src.width.as('px')) + 'x' + Math.round(src.height.as('px')) : '';
        var jpg = new File(expDir + '/' + base + tag + (isPng ? '.png' : '.jpg')), opt = new ExportOptionsSaveForWeb();
        if (isPng) { opt.format = SaveDocumentType.PNG; opt.PNG8 = false; opt.transparency = true; }
        else { opt.format = SaveDocumentType.JPEG; opt.quality = PREVIEW ? 60 : CFG.jpgQuality; opt.optimized = true; }
        t.exportDocument(jpg, ExportType.SAVEFORWEB, opt);
        t.close(SaveOptions.DONOTSAVECHANGES); openDocs.pop();
        d.close(SaveOptions.DONOTSAVECHANGES); openDocs.pop();
        return { id: S.id, file: jpg, kb: Math.round(jpg.length / 1024) };
    }

    // ---------- 대표 배치 유지 ----------
    function keepLayout(d, S, W0, H0, F) {
        var W = S.w, H = S.h, sc = Math.min(W / W0, H / H0);
        // 좌우 여백: 맞춰 넣기에서는 배경(제품)과 같은 배율로 줄여서, 타이틀 왼쪽 여백과 제품 오른쪽 여백의 비율을 대표 배너와 같게
        MX = BGMODE == 'fit' ? Math.min(W / W0, H / H0) : null;
        var r0 = W0 / H0, r1 = W / H, diff = Math.max(r1 / r0, r0 / r1);
        if (diff > 1.4) R.err.push('[' + S.id + '] 대표 배너(' + W0 + 'x' + H0 + ')와 비율 차이가 커요 → 이 사이즈는 비율이 비슷한 다른 대표 배너에서 만드는 걸 추천');
        // 배경과 나머지 나누기 (캔버스를 거의 꽉 채우는 레이어도 배경으로)
        var bgs = [], items = [], k, L, b;
        if (F['배경']) bgs.push(F['배경']);
        var roles = ['텍스트', '상품', '뱃지'];
        for (k = 0; k < roles.length; k++) if (F[roles[k]]) items.push(F[roles[k]]);
        for (k = 0; k < F.other.length; k++) {
            L = F.other[k]; b = bx(L);
            if (b.w >= W0 * 0.95 && b.h >= H0 * 0.95) bgs.push(L); else items.push(L);
        }
        // 캔버스 바꾸기 전, 대표 배너 기준 위치 기록
        var rec = [];
        for (k = 0; k < items.length; k++) { b = bx(items[k]); if (b.w >= 1 && b.h >= 1) rec.push({ L: items[k], b: b }); }
        // 비율이 조금 다르면 남는 공간이 생기니 요소를 조금 더 키워 봄 (최대 1.25배)
        // 단, 캔버스 밖으로 나가거나 원래 안 겹치던 요소끼리 겹치면 키우지 않음
        if (diff > 1.02 && rec.length) {
            var boost = Math.min(1.25, Math.sqrt(diff)), tries = [boost, (1 + boost) / 2, 1];
            for (var ti = 0; ti < tries.length; ti++) { if (planOk(rec, sc * tries[ti], W0, H0, W, H)) { sc = sc * tries[ti]; break; } }
            if (sc > Math.min(W / W0, H / H0) * 1.01) R.info.push('[' + S.id + '] 비율 차이를 메우려고 요소를 ' + Math.round(sc / Math.min(W / W0, H / H0) * 100) + '% 더 키움');
        }
        // 맞춰 넣기: 배경 그룹 안에서 캔버스를 꽉 채우는 이미지 레이어(배경+제품 등)만 바닥에 맞추고,
        // 꾸밈 그룹·작은 레이어는 가까운 가장자리 기준으로 따로 배치 (위에 매달린 장식은 위에 붙어 있게)
        var bgBase = bgs, bgParts = [];
        if (BGMODE == 'fit') {
            bgBase = [];
            for (k = 0; k < bgs.length; k++) {
                if (bgs[k].typename != 'LayerSet') { bgBase.push(bgs[k]); continue; }
                for (var ci = 0; ci < bgs[k].layers.length; ci++) {
                    var C = bgs[k].layers[ci]; if (!C.visible) continue;
                    b = bx(C); if (b.w < 1 || b.h < 1) continue;
                    unlock(C);
                    if (C.typename == 'ArtLayer' && b.w >= W0 * 0.95 && b.h >= H0 * 0.95) bgBase.push(C);
                    else if (C.typename == 'LayerSet' && (b.l < 0 || b.t < 0 || b.l + b.w > W0 || b.t + b.h > H0)) {
                        // 캔버스 밖으로 나간 꾸밈 그룹은 그룹 전체가 아니라 안의 레이어마다 따로 자리를 정함
                        // (예: 오른쪽으로 크게 나간 빛 때문에 왼쪽 오너먼트까지 오른쪽으로 밀리지 않게)
                        var lv = []; collectLeaves(C, lv);
                        for (var li = 0; li < lv.length; li++) { var lb = bx(lv[li]); if (lb.w >= 1 && lb.h >= 1) bgParts.push({ L: lv[li], b: lb }); }
                    }
                    else bgParts.push({ L: C, b: b });
                }
            }
            if (!bgBase.length) { bgBase = bgs; bgParts = []; }
        }
        // 꾸밈 따라가기: 배경 그룹 안 작은 꾸밈(반짝이·눈송이 등)이 타이틀·쿠폰·뱃지 같은 요소 가까이
        // (대표 배너 기준 세로 길이의 10% 이내) 있으면, 그 요소와 같은 배율·간격으로 따라가게 함
        var followers = [];
        if (BGMODE == 'fit' && rec.length) {
            var leafs = [];
            for (k = 0; k < bgParts.length; k++) collectLeaves(bgParts[k].L, leafs);
            for (k = 0; k < leafs.length; k++) {
                var fb = bx(leafs[k]); if (fb.w < 1 || fb.h < 1 || fb.w * fb.h > W0 * H0 * 0.1) continue;
                var bestD = H0 * 0.1, bestR = null;
                for (var ri = 0; ri < rec.length; ri++) {
                    var dd_ = boxDist(fb, rec[ri].b);
                    if (dd_ <= bestD) { bestD = dd_; bestR = rec[ri]; }
                }
                if (bestR) followers.push({ L: leafs[k], b: fb, item: bestR });
            }
        }
        d.resizeCanvas(new UnitValue(W, 'px'), new UnitValue(H, 'px'), AnchorPosition.MIDDLECENTER);
        // 배경: 새 캔버스에 맞추기
        for (k = 0; k < bgBase.length; k++) {
            fitBg(bgBase[k], S, W0, H0, W, H);
        }
        if (bgs.length) {
            var hideParts = []; for (k = 0; k < bgParts.length; k++) hideParts.push(bgParts[k].L);
            extendBg(d, bgs, S, W0, H0, W, H, hideParts, bgBase);
        }
        var bsc = Math.min(W / W0, H / H0);
        for (k = 0; k < bgParts.length; k++) {
            var pb = boxAt(bgParts[k].b, bsc, W0, H0, W, H, true);
            // v0.9.5: 줄인 뒤 bounds 를 다시 재지 않고, 줄이기 전 bounds 에서 계산한 자리로 옮김
            // (스마트 오브젝트는 줄이면 투명한 가장자리가 빠져 bounds 가 좁아져서, 다시 재면 오너먼트가 왼쪽 끝으로 밀렸음)
            var p0 = bx(bgParts[k].L);
            bgParts[k].L.resize(bsc * 100, bsc * 100, AnchorPosition.MIDDLECENTER);
            // v0.9.6: 줄이기 전·후 bounds 가 원본에서 잰 bounds 와 달라도(스마트 오브젝트의 투명한 여백이 빠지는 경우)
            // "원본 좌표 → 새 좌표" 계산으로 옮김. 캔버스는 가운데 기준으로 바뀌었으므로 (W-W0)/2, (H-H0)/2 만큼 밀려 있음
            var exl = p0.l + p0.w * (1 - bsc) / 2, ext = p0.t + p0.h * (1 - bsc) / 2;
            var ob = bgParts[k].b, wantL = pb.l + (p0.l - (W - W0) / 2 - ob.l) * bsc, wantT = pb.t + (p0.t - (H - H0) / 2 - ob.t) * bsc;
            bgParts[k].L.translate(new UnitValue(wantL - exl, 'px'), new UnitValue(wantT - ext, 'px'));
        }
        if (!bgs.length) R.info.push('[' + S.id + '] 배경 그룹 없음 → 빈 곳은 투명/배경색으로 남음');
        // 나머지: 크기는 sc배, 위치는 가까운 가장자리 기준으로 유지
        for (k = 0; k < rec.length; k++) {
            var nbx = boxAt(rec[k].b, sc, W0, H0, W, H);
            if (Math.abs(sc - 1) > 0.005) rec[k].L.resize(sc * 100, sc * 100, AnchorPosition.MIDDLECENTER);
            var c = bx(rec[k].L);
            rec[k].L.translate(new UnitValue(nbx.l - c.l, 'px'), new UnitValue(nbx.t - c.t, 'px'));
        }
        for (k = 0; k < followers.length; k++) {
            var fo = followers[k], ib = boxAt(fo.item.b, sc, W0, H0, W, H);
            var tl = ib.l + (fo.b.l - fo.item.b.l) * sc, tt = ib.t + (fo.b.t - fo.item.b.t) * sc, cur = bx(fo.L);
            if (cur.w >= 1) fo.L.resize(fo.b.w * sc / cur.w * 100, fo.b.h * sc / cur.h * 100, AnchorPosition.MIDDLECENTER);
            cur = bx(fo.L);
            fo.L.translate(new UnitValue(tl - cur.l, 'px'), new UnitValue(tt - cur.t, 'px'));
        }
        if (followers.length) R.info.push('[' + S.id + '] 꾸밈 ' + followers.length + '개가 가까운 요소를 따라감 (간격 유지)');
        if (sc < 0.5) R.auto.push('[' + S.id + '] 전체가 ' + Math.round(sc * 100) + '%로 줄어듦 → 작은 글씨가 읽히는지 확인');
        if (sc > 1.15) R.auto.push('[' + S.id + '] 전체가 ' + Math.round(sc * 100) + '%로 커짐 → 상품 이미지가 흐려졌는지 확인');
        if (rec.length && hasFxAny(rec)) R.auto.push('[' + S.id + '] 그림자·테두리 같은 레이어 스타일은 두께가 그대로예요 → 확인');
    }
    // 배경 맞추기: 레이어 크기가 아니라 "대표 배너 캔버스"를 기준으로 키우고 줄임
    // (빛 효과처럼 캔버스 밖으로 삐져나온 부분이 있어도 배경이 작아지지 않게)
    // resizeCanvas(가운데 기준) 다음에 불러야 함
    function fitBg(L, S, W0, H0, W, H) {
        var b = bx(L); if (b.w < 1 || b.h < 1) return;
        var sx = W / W0, sy = H / H0, A = BGA;
        if (BGMODE == 'cover') { sx = sy = Math.max(sx, sy); }
        // 맞춰 넣기: 잘리지 않게 작은 쪽 배율. 위아래가 남으면 바닥에 붙이고, 양옆이 남으면 가운데
        if (BGMODE == 'fit') { sx = sy = Math.min(sx, sy); A = [0.5, 0.5]; }
        // 지킬 쪽의 대표 배너 캔버스 위치(px, py)가 새 캔버스의 같은 위치(tx, ty)로 오게
        var px = (W - W0) / 2 + A[0] * W0, py = (H - H0) / 2 + A[1] * H0, tx = A[0] * W, ty = A[1] * H;
        var mx = b.l + b.w / 2, my = b.t + b.h / 2;
        L.resize(sx * 100, sy * 100, AnchorPosition.MIDDLECENTER);
        L.translate(new UnitValue(tx - (mx + (px - mx) * sx), 'px'), new UnitValue(ty - (my + (py - my) * sy), 'px'));
        if (BGMODE != 'stretch' && sx > 1.3) R.auto.push('[' + S.id + '] 배경을 ' + Math.round(sx * 100) + '%로 키움 → 사진 배경이면 흐려졌는지 확인');
    }
    // 맞춰 넣기 후 남는 빈 곳을 배경 끝 1px 줄을 늘려서 채움 (배경 그룹 바로 아래 새 레이어)
    // 글씨·뱃지 등은 잠시 숨기고 배경만 보이는 상태에서 복사함
    // 맞춰 넣기: 배경 이미지를 캔버스보다 크게(여유분) 만들어 두면, 캔버스 밖에 숨어 있던 부분이 빈 곳을 채움
    // 여유분이 모자라면 리포트에 몇 px 더 필요한지 알려 줌 (대표 배너 기준 px)
    function extendBg(d, bgs, S, W0, H0, W, H, extraHide, baseList) {
        if (BGMODE != 'fit') return;
        var s = Math.min(W / W0, H / H0), list = baseList || bgs, best = null, i, b;
        for (i = 0; i < list.length; i++) {
            if (list[i].isBackgroundLayer) continue;
            b = bx(list[i]); if (b.w < 1 || b.h < 1) continue;
            if (!best || b.w * b.h > best.w * best.h) best = b;
        }
        if (!best) return;
        var need = {
            '위': best.t, '아래': H - (best.t + best.h), '왼쪽': best.l, '오른쪽': W - (best.l + best.w)
        }, msg = [];
        for (var k in need) if (need[k] > 0.5) msg.push(k + ' ' + Math.ceil(need[k] / s) + 'px');
        if (msg.length) R.err.push('[' + S.id + '] 배경 이미지 여유분이 모자라서 빈 곳이 생김 → 대표 배너에서 배경 이미지를 ' + msg.join(', ') + ' 더 크게 만들어 주세요');
        else R.info.push('[' + S.id + '] 배경을 안 자르고 맞춰 넣음 (캔버스 밖 여유분으로 빈 곳 채움)');
    }
    // 앞쪽 여백 a, 뒤쪽 여백 z (대표 배너 기준) → 새 시작 위치
    function anchor(a, z, len0, len1, n, sc, part, axis) {
        // 맞춰 넣기: 가장자리에서 15% 넘게 떨어진 요소(예: 제품 위에 얹힌 뱃지)는 가장자리가 아니라
        // 배경(제품)과 같은 자리를 따라감. 배경 꾸밈 중 캔버스 밖으로 삐져나온 것도 배경을 따라감
        if (MX) {
            var n0 = len0 - a - z, floating = Math.min(a, z) > len0 * 0.15, overflow = a < 0 || z < 0;
            // 캔버스 밖으로 삐져나온 꾸밈(위에 매달린 오너먼트 등)은 삐져나온 쪽 가장자리에 붙여 둠 (v0.5.2와 같은 위치)
            // v0.9.6: 위·아래로 나간 꾸밈(매달린 오너먼트 등)만 나간 쪽 가장자리에 붙이고,
            // 좌우로 나간 꾸밈(빛 등)은 배경과 같은 자리를 따라감 (빛 속 점이 오너먼트와 겹치지 않게)
            if (part && overflow && axis != 'x') return a < 0 ? a * sc : len1 - z * sc - n;
            if (floating || (part && overflow)) return MX * (a + n0 / 2 - len0 / 2) + len1 / 2 - n / 2;
        }
        if (Math.abs(a - z) < len0 * 0.05) return (len1 - n) / 2;       // 가운데 정렬
        var v = a <= z ? a * sc : len1 - z * sc - n;                     // 가까운 쪽 가장자리 기준
        // 캔버스 밖으로 나가지 않게 (원래부터 잘려 있던 건 그대로)
        if (a >= 0 && v < 0) v = 0;
        if (z >= 0 && v + n > len1) v = len1 - n;
        return v;
    }
    function boxAt(o, sc, W0, H0, W, H, part) {
        var nw = o.w * sc, nh = o.h * sc, mx = MX || sc;
        var x = anchor(o.l, W0 - o.l - o.w, W0, W, nw, mx, part, 'x'), y = anchor(o.t, H0 - o.t - o.h, H0, H, nh, sc, part, 'y');
        return { l: x, t: y, w: nw, h: nh };
    }
    function boxDist(a, b) {
        var dx = Math.max(0, Math.max(a.l, b.l) - Math.min(a.l + a.w, b.l + b.w));
        var dy = Math.max(0, Math.max(a.t, b.t) - Math.min(a.t + a.h, b.t + b.h));
        return Math.sqrt(dx * dx + dy * dy);
    }
    function collectLeaves(L, out) {
        if (!L.visible) return;
        if (L.typename == 'LayerSet') { for (var i = 0; i < L.layers.length; i++) collectLeaves(L.layers[i], out); }
        else { unlock(L); out.push(L); }
    }
    function overlap(a, b) { return a.l < b.l + b.w && b.l < a.l + a.w && a.t < b.t + b.h && b.t < a.t + a.h; }
    function planOk(rec, sc, W0, H0, W, H) {
        var nb = [];
        for (var i = 0; i < rec.length; i++) {
            var o = rec[i].b, n = boxAt(o, sc, W0, H0, W, H);
            var inside0 = o.l >= 0 && o.t >= 0 && o.l + o.w <= W0 && o.t + o.h <= H0;
            if (inside0 && (n.w > W || n.h > H)) return false;
            nb.push(n);
        }
        for (var a = 0; a < rec.length; a++) for (var b = a + 1; b < rec.length; b++)
            if (!overlap(rec[a].b, rec[b].b) && overlap(nb[a], nb[b])) return false;
        return true;
    }
    function hasFxAny(rec) { for (var i = 0; i < rec.length; i++) if (hasFx(rec[i].L)) return true; return false; }

    // 그룹을 상자 안에 맞춰 넣기 (비율 유지, 최대 CFG.maxUp배까지만 키움)
    function fit(S, L, box, align, label) {
        if (!L) return;
        var b = bx(L);
        if (b.w < 1 || b.h < 1) { R.info.push('[' + S.id + '] ' + label + ' 그룹이 비어 있음'); return; }
        var bw = box[2] - box[0], bh = box[3] - box[1];
        var sc = Math.min(bw / b.w, bh / b.h);
        if (sc > CFG.maxUp) sc = CFG.maxUp;
        if (Math.abs(sc - 1) > 0.005) {
            L.resize(sc * 100, sc * 100, AnchorPosition.MIDDLECENTER);
            if (hasFx(L)) R.auto.push('[' + S.id + '] ' + label + '에 그림자·테두리 같은 레이어 스타일이 있어요 → 크기는 그대로라 두께 확인');
        }
        if (sc < 0.6) R.auto.push('[' + S.id + '] ' + label + ' ' + Math.round(sc * 100) + '%로 작아짐 → 읽히는지 확인');
        if (label == '상품' && sc > 1.15) R.auto.push('[' + S.id + '] 상품 ' + Math.round(sc * 100) + '%로 커짐 → 일반 이미지면 흐려졌는지 확인');
        place(L, box, align);
    }
    function place(L, box, align) {
        var b = bx(L), x, y;
        var bw = box[2] - box[0], bh = box[3] - box[1];
        if (align.charAt(0) == 'l') x = box[0]; else x = box[0] + (bw - b.w) / 2;
        if (align.charAt(1) == 't') y = box[1]; else if (align.charAt(1) == 'b') y = box[3] - b.h; else y = box[1] + (bh - b.h) / 2;
        L.translate(new UnitValue(x - b.l, 'px'), new UnitValue(y - b.t, 'px'));
    }
    function scaleAround(L, sc, cx, cy) {
        var b = bx(L); if (b.w < 1 || b.h < 1) return;
        var mx = b.l + b.w / 2, my = b.t + b.h / 2;
        L.resize(sc * 100, sc * 100, AnchorPosition.MIDDLECENTER);
        var tx = cx + (mx - cx) * sc - mx, ty = cy + (my - cy) * sc - my;
        L.translate(new UnitValue(tx, 'px'), new UnitValue(ty, 'px'));
    }

    // ---------- 역할 찾기 ----------
    function rolesOf(doc) {
        var F = { other: [] };
        for (var i = 0; i < doc.layers.length; i++) {
            var L = doc.layers[i], key = KEYMAP[String(L.name).replace(/^\s*#/, '').replace(/\s+/g, '').toLowerCase()];
            if (key && !F[key]) F[key] = L;
            else if (key) { F.other.push(L); if (doc == src && !L.isBackgroundLayer) R.err.push('같은 역할 이름이 또 있어요: "' + L.name + '" → 배경처럼 처리'); }
            else { F.other.push(L); if (doc == src) R.info.push('"' + L.name + '" 레이어: 대표 배치 유지에서는 제자리 유지, 자동 재배치에서는 배경처럼 따라감'); }
        }
        return F;
    }

    // ---------- 사이즈 목록 읽기 ----------
    function parseSizes(s) {
        var out = [], seen = {}, objs = s.match(/\{[^{}]*\}/g), m, i;
        if (objs) {
            for (i = 0; i < objs.length; i++) {
                var id = objs[i].match(/"id"\s*:\s*"([^"]*)"/), ww = objs[i].match(/"w"\s*:\s*(\d+)/), hh = objs[i].match(/"h"\s*:\s*(\d+)/);
                if (/"on"\s*:\s*false/.test(objs[i])) continue;
                var ff = objs[i].match(/"(?:fmt|format)"\s*:\s*"(\w+)"/);
                if (id && ww && hh) add(id[1], +ww[1], +hh[1], ff && ff[1]);
            }
        } else {
            var lines = s.split(/[\r\n]+/);
            for (i = 0; i < lines.length; i++) {
                m = lines[i].match(/^\s*(\S+)\s+(\d+)\s*[xX×*]\s*(\d+)(?:\s+(png|jpg|jpeg))?/i);
                if (m) add(m[1], +m[2], +m[3], m[4]);
            }
        }
        function add(id, w, h, fmt) {
            if (!w || !h) return; var n = id.toLowerCase();
            if (seen[n]) { R.err.push('채널 이름이 겹쳐요: ' + id + ' → 첫 번째 것만 사용'); return; }
            seen[n] = 1; out.push({ id: id, w: w, h: h, fmt: String(fmt || 'jpg').toLowerCase() == 'png' ? 'png' : 'jpg' });
        }
        return out;
    }

    // 대표 배너 원본을 미리보기용 JPG로 (합쳐서 내보내고 바로 닫음, 원본 PSD는 그대로)
    function exportSource(dir) {
        app.activeDocument = src;
        var t = src.duplicate(prefix + '_src_tmp', true);
        openDocs.push(t);
        app.activeDocument = t;
        if (t.mode != DocumentMode.RGB) t.changeMode(ChangeMode.RGB);
        if (t.bitsPerChannel != BitsPerChannelType.EIGHT) t.bitsPerChannel = BitsPerChannelType.EIGHT;
        var opt = new ExportOptionsSaveForWeb(); opt.format = SaveDocumentType.JPEG; opt.quality = 60; opt.optimized = true;
        t.exportDocument(new File(dir + '/' + prefix + '__src_' + SW + 'x' + SH + '.jpg'), ExportType.SAVEFORWEB, opt);
        t.close(SaveOptions.DONOTSAVECHANGES); openDocs.pop();
        app.activeDocument = src;
    }

    // ---------- 미리보기 확인 화면 (preview 폴더의 모든 미리보기를 모아 HTML로) ----------
    var DASH_LOOKED = [];
    function buildReview(dir) {
        // 지금 폴더 + 예전에 미리보기를 만든 폴더들(다른 대표 PSD가 다른 폴더에 있어도 모아 보기)
        var memo = new File(Folder.userData + '/osmu_preview_dirs.txt'), dirs = [String(dir.fsName)], old = readText(memo).split(/[\r\n]+/);
        for (var q = 0; q < old.length; q++) if (old[q] && old[q] != dirs[0]) dirs.push(old[q]);
        writeText(memo, dirs.slice(0, 12).join('\n'));
        var ids = []; for (var z = 0; z < ALL_SIZES.length; z++) ids.push(ALL_SIZES[z][0]);
        var items = [], srcs = [], seenSrc = {}, dfiles = [], dabs = [];
        for (var di = 0; di < dirs.length && di < 12; di++) {
            var pv = new Folder(dirs[di]); if (!pv.exists) continue;
            var ex = new Folder(pv.parent + '/export'), sets = [[pv, 'pv'], [ex, 'final']];
            for (var si = 0; si < sets.length; si++) {
                var F0 = sets[si][0]; if (!F0.exists) continue;
                var fs = imgsIn(F0, si == 1);   // export 는 기획전별 하위 폴더까지
                for (var i = 0; i < fs.length; i++) {
                    var nmx = decodeURI(fs[i].name), url = di == 0 && si == 0 ? fs[i].name : fileUrl(fs[i]);
                    // 대시보드(PSD 폴더의 b_dashboard.html)가 바로 읽을 수 있게 PSD 폴더 기준 주소도 기록
                    var sub = String(fs[i].parent.fsName) != String(F0.fsName) ? fs[i].parent.name + '/' : '';
                    var durl = di == 0 ? 'variations/' + (si == 0 ? 'preview/' : 'export/') + sub + fs[i].name : fileUrl(fs[i]);
                    dfiles.push('{"name":' + jstr(nmx) + ',"kind":"' + sets[si][1] + '","url":' + jstr(durl) + ',"ms":' + fs[i].modified.getTime() + '}');
                    dabs.push('{"name":' + jstr(nmx) + ',"kind":"' + sets[si][1] + '","url":' + jstr(fileUrl(fs[i])) + ',"ms":' + fs[i].modified.getTime() + '}');
                    var sm = nmx.match(/^(.+)__src_(\d+)x(\d+)\.jpe?g$/i);
                    if (sm) { var sk = sm[2] + 'x' + sm[3]; if (!seenSrc[sk] || fs[i].modified > seenSrc[sk].m) seenSrc[sk] = { m: fs[i].modified, u: url }; continue; }
                    var m = nmx.match(/^(.+)_(\d+)x(\d+)__(\d+)x(\d+)\.(jpe?g|png)$/i) || nmx.match(/^(.+)_(\d+)x(\d+)()()\.(jpe?g|png)$/i);
                    if (!m) continue;
                    var head = m[1], id = '';
                    for (var k = 0; k < ids.length; k++) if (head == ids[k] || head.slice(-(ids[k].length + 1)) == '_' + ids[k]) { id = ids[k]; break; }
                    if (!id) id = head.indexOf(prefix + '_') == 0 ? head.slice(prefix.length + 1) : head;
                    var kind = sets[si][1] == 'final' ? 'final' : (m[4] ? 'pv' : 'old');
                    items.push('{"id":' + jstr(id) + ',"w":' + m[2] + ',"h":' + m[3] + ',"from":"' + (m[4] ? m[4] + 'x' + m[5] : '') + '","kind":"' + kind + '","file":' + jstr(url) + ',"at":' + jstr(stamp(fs[i].modified)) + ',"ms":' + fs[i].modified.getTime() + '}');
                }
            }
        }
        for (var sk2 in seenSrc) srcs.push('"' + sk2 + '":' + jstr(seenSrc[sk2].u));
        var d = '{"prefix":' + jstr(prefix) + ',"when":' + jstr(new Date().toLocaleString()) + ',"t":' + new Date().getTime() + ',"items":[' + items.join(',') + '],"srcs":{' + srcs.join(',') + '}}';
        var f = new File(dir + '/미리보기_확인.html'); f.encoding = 'UTF-8'; f.open('w');
        f.write(RV_HEAD + RV_BODY + '<script>const D=' + d + ';\n' + RV_JS + '</script></body></html>');
        f.close();
        // 대시보드용 데이터: variations/osmu_review_data.js
        var dj = new File(dir.parent + '/osmu_review_data.js'); dj.encoding = 'UTF-8'; dj.open('w');
        dj.write('window.OSMU_REVIEW={"prefix":' + jstr(prefix) + ',"t":' + new Date().getTime() + ',"when":' + jstr(new Date().toLocaleString()) + ',"files":[' + dfiles.join(',') + ']};');
        dj.close();
        // v0.9.2: 대시보드 찾기. PSD 폴더 → 한 칸 위 → 두 칸 위 순서로 b_dashboard*.html 을 찾음
        // (PSD가 하위 폴더에 있거나 "b_dashboard (1).html"처럼 이름이 바뀐 경우도 찾게)
        DASH_LOOKED = [];
        var dash = null, pdir = BASE;
        for (var up = 0; up < 3 && pdir && !dash; up++) {
            DASH_LOOKED.push(decodeURI(pdir.fsName));
            try {
                var exact = new File(pdir + '/b_dashboard.html');
                if (exact.exists) dash = exact;
                else { var cand = pdir.getFiles(function (x) { return x instanceof File && /^b_dashboard.*\.html?$/i.test(decodeURI(x.name)); }); if (cand.length) dash = cand[0]; }
            } catch (e) {}
            pdir = pdir.parent;
        }
        if (!dash) return f;
        // 대시보드가 PSD 폴더가 아닌 곳에 있으면, 그 옆 variations/ 에도 데이터 파일을 씀 (이미지 주소는 전체 경로)
        if (String(dash.parent.fsName) != String(BASE.fsName)) {
            var vd = new Folder(dash.parent + '/variations'); if (!vd.exists) vd.create();
            var dj2 = new File(vd + '/osmu_review_data.js'); dj2.encoding = 'UTF-8'; dj2.open('w');
            dj2.write('window.OSMU_REVIEW={"prefix":' + jstr(prefix) + ',"t":' + new Date().getTime() + ',"when":' + jstr(new Date().toLocaleString()) + ',"files":[' + dabs.join(',') + ']};');
            dj2.close();
        }
        return dash;
    }
    function imgsIn(F, deep) {
        var a = F.getFiles(), o = [];
        for (var i = 0; i < a.length; i++) {
            if (a[i] instanceof Folder) { if (deep) o = o.concat(imgsIn(a[i], false)); }
            else if (/\.(jpe?g|png)$/i.test(a[i].name)) o.push(a[i]);
        }
        return o;
    }
    function fileUrl(f) { return 'file:///' + encodeURI(String(f.fsName).replace(/\\/g, '/')).replace(/#/g, '%23'); }
    function stamp(dt) { function z(n) { return (n < 10 ? '0' : '') + n; } return (dt.getMonth() + 1) + '/' + dt.getDate() + ' ' + z(dt.getHours()) + ':' + z(dt.getMinutes()); }
    function jstr(s) { return '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/</g, '\\u003c').replace(/[\r\n]/g, ' ') + '"'; }
    // 1단계용 작업 계획 찾기: 다운로드 폴더 등에서 가장 최근 osmu_plan_*.txt (첫 줄 #prefix 이름, 다음 줄부터 "채널 가로x세로 @대표가로x대표세로")
    function loadPlan() {
        // 다른 기획전 plan이 더 최근일 수 있어서: 이 대표 사이즈(@가로x세로) 줄이 있는 plan만 후보로 하고,
        // 그중 프로모션명이 PSD 파일 이름에 들어 있는 plan을 먼저, 그다음 가장 최근 것을 고름
        var dirs = [Folder('~/Downloads'), Folder(Folder.myDocuments.parent + '/Downloads'), Folder(Folder.myDocuments + '/Downloads'), Folder(src.path)];
        var all = [], seen = {}, psdName = decodeURI(src.name).toLowerCase(), tag = new RegExp('@' + SW + 'x' + SH + '\\s*$');
        for (var i = 0; i < dirs.length; i++) {
            try {
                if (!dirs[i].exists) continue;
                var fs = dirs[i].getFiles(function (f) { return f instanceof File && /^osmu_plan_.*\.txt$/i.test(decodeURI(f.name)); });
                for (var j = 0; j < fs.length; j++) { var key = String(fs[j].fsName); if (!seen[key]) { seen[key] = 1; all.push(fs[j]); } }
            } catch (e) {}
        }
        if (!all.length) return { none: true, total: 0 };
        var best = null;
        for (var a = 0; a < all.length; a++) {
            var lines = readText(all[a]).split(/[\r\n]+/), out = [], pf = '';
            for (var k = 0; k < lines.length; k++) {
                var l = lines[k].replace(/^\uFEFF/, ''), m = l.match(/^#prefix\s+(\S+)/);
                if (m) { pf = m[1]; continue; }
                if (/^\s*#/.test(l)) continue;
                if (tag.test(l)) out.push(l.replace(/\s*@\d+x\d+\s*$/, ''));
            }
            if (!out.length) continue;
            var c = { text: out.join('\n'), n: out.length, name: decodeURI(all[a].name), prefix: pf, when: stamp(all[a].modified), m: all[a].modified, hit: pf && psdName.indexOf(pf.toLowerCase()) >= 0 };
            if (!best || (c.hit && !best.hit) || (c.hit == best.hit && c.m > best.m)) best = c;
        }
        if (!best) return { none: true, total: all.length };
        return best;
    }

    // 자동 모드: 도우미가 넘긴 파일 하나에서 이 대표(@가로x세로) 줄만
    function tagFile(f) {
        if (!f.exists) return { none: true, total: 0 };
        var lines = readText(f).split(/[\r\n]+/), out = [], pf = '', tag = new RegExp('@' + SW + 'x' + SH + '\\s*$');
        for (var k = 0; k < lines.length; k++) {
            var l = lines[k].replace(/^\uFEFF/, ''), m = l.match(/^#prefix\s+(\S+)/);
            if (m) { pf = m[1]; continue; }
            if (/^\s*#/.test(l)) continue;
            if (tag.test(l)) out.push(l.replace(/\s*@\d+x\d+\s*$/, ''));
        }
        if (!out.length) return { none: true, total: 1 };
        return { text: out.join('\n'), n: out.length, name: decodeURI(f.name), prefix: pf, when: stamp(f.modified) };
    }

    // 2단계용 OK 목록 찾기 (v0.9.3): 다운로드 폴더 등의 osmu_confirm_*.txt 중 이 대표(@가로x세로) 줄이 있는 것만 후보.
    // 프로모션명(대시보드 #prefix 줄 또는 파일 이름)이 지금 파일 이름 앞부분과 같은 것을 먼저, 그다음 가장 최근 것을 고름
    function loadConfirm(pf) {
        var dirs = [Folder('~/Downloads'), Folder(Folder.myDocuments.parent + '/Downloads'), Folder(Folder.myDocuments + '/Downloads'), Folder(BASE + '/variations/preview')];
        var all = [], seen = {}, tag = '@' + SW + 'x' + SH, want = String(pf || '').toLowerCase();
        for (var i = 0; i < dirs.length; i++) {
            try {
                if (!dirs[i].exists) continue;
                var fs = dirs[i].getFiles(function (f) { return f instanceof File && /^osmu_confirm_.*\.txt$/i.test(decodeURI(f.name)); });
                for (var j = 0; j < fs.length; j++) { var key = String(fs[j].fsName); if (!seen[key]) { seen[key] = 1; all.push(fs[j]); } }
            } catch (e) {}
        }
        if (!all.length) return { n: 0, total: 0 };
        var best = null;
        for (var a = 0; a < all.length; a++) {
            var nmf = decodeURI(all[a].name), lines = readText(all[a]).split(/[\r\n]+/), out = [], fp = '';
            var mm = nmf.match(/^osmu_confirm_(.+?)(\s*\(\d+\))?\.txt$/i); if (mm) fp = mm[1];
            for (var k = 0; k < lines.length; k++) {
                var l = lines[k].replace(/^\uFEFF/, ''), mp = l.match(/^#prefix\s+(\S+)/);
                if (mp) { fp = mp[1]; continue; }
                if (/^\s*#/.test(l)) continue;
                if (l.indexOf(tag) >= 0 && /@\d+x\d+\s*$/.test(l) && l.replace(/^.*@/, '@').replace(/\s+$/, '') == tag) out.push(l.replace(/\s*@\d+x\d+\s*$/, ''));
            }
            if (!out.length) continue;
            var c = { text: out.join('\n'), n: out.length, name: nmf, prefix: fp, m: all[a].modified, hit: want && String(fp).toLowerCase() == want };
            if (!best || (c.hit && !best.hit) || (c.hit == best.hit && c.m > best.m)) best = c;
        }
        if (!best) return { n: 0, total: all.length };
        return best;
    }

    // ---------- 리포트 (대시보드에 그대로 붙여넣기 가능) ----------
    function writeReport(dir) {
        var f = new File(dir + '/report.txt'); f.encoding = 'UTF-8'; f.open('w');
        f.writeln(prefix + ' 사이즈 변형 리포트' + (PREVIEW ? ' (1단계 미리보기)' : ' (2단계 확정)') + '   ' + new Date().toLocaleString());
        f.writeln('내보낸 파일 ' + outs.length + '종');
        for (var i = 0; i < outs.length; i++) f.writeln('  - ' + decodeURI(outs[i].file.name) + '  ' + outs[i].kb + 'KB');
        sec('확인 필요', R.err); sec('자동 처리됨 (확인만)', R.auto); sec('참고', R.info);
        f.close();
        function sec(t, a) { f.writeln(''); f.writeln('■ ' + t + ' ' + a.length + '건'); for (var j = 0; j < a.length; j++) f.writeln('  ' + a[j]); }
    }

    // ---------- 유틸 ----------
    // 그룹 크기 재기: 이름이 ~ 로 시작하는 레이어(꾸밈 효과 등)는 빼고 잼. 그 레이어도 그룹과 함께 움직임
    // 위치는 그림자·테두리 같은 레이어 스타일을 뺀 실제 모양 기준으로 잼
    // (스타일 두께는 줄어들지 않아서, 포함하면 여백이 어긋남)
    function lb(L) { var b; try { b = L.boundsNoEffects; } catch (e) { b = null; } if (!b) b = L.bounds; return b; }
    function bx(L) {
        var u = L.typename == 'LayerSet' ? unionBox(L) : null;
        if (u) return u;
        var b = lb(L), l = b[0].as('px'), t = b[1].as('px'); return { l: l, t: t, w: b[2].as('px') - l, h: b[3].as('px') - t };
    }
    function isDeco(L) { return /^\s*~/.test(String(L.name)); }
    function unionBox(S) {
        var u = null, skipped = false;
        (function walk(G) {
            for (var i = 0; i < G.layers.length; i++) {
                var c = G.layers[i];
                if (isDeco(c)) { skipped = true; continue; }
                if (!c.visible) continue;
                if (c.typename == 'LayerSet') { walk(c); continue; }
                var b = lb(c), l = b[0].as('px'), t = b[1].as('px'), r = b[2].as('px'), d = b[3].as('px');
                if (r - l < 1 || d - t < 1) continue;
                if (!u) u = { l: l, t: t, r: r, d: d };
                else { u.l = Math.min(u.l, l); u.t = Math.min(u.t, t); u.r = Math.max(u.r, r); u.d = Math.max(u.d, d); }
            }
        })(S);
        if (!u) return null;
        return { l: u.l, t: u.t, w: u.r - u.l, h: u.d - u.t };
    }
    function safe(s) { return String(s).replace(/^\s+|\s+$/g, '').replace(/[\\\/:*?"<>|\s]+/g, '_'); }
    function ensure(p) { var d = new Folder(p); if (!d.exists) d.create(); return d; }
    function readText(f) { try { if (!f.exists) return ''; f.encoding = 'UTF-8'; f.open('r'); var s = f.read(); f.close(); return s; } catch (e) { return ''; } }
    function writeText(f, s) { try { f.encoding = 'UTF-8'; f.open('w'); f.write(s); f.close(); } catch (e) {} }
    function restore() { app.preferences.rulerUnits = saved.ru; app.preferences.typeUnits = saved.tu; app.displayDialogs = saved.dd; }
    // 이번 실행에서 만든 복제본만 닫기 (원본 PSD는 절대 닫지 않음)
    function closeExtra() { while (openDocs.length) { var x = openDocs.pop(); try { x.close(SaveOptions.DONOTSAVECHANGES); } catch (e) {} } }
    function unlock(L) { try { if (L.allLocked) L.allLocked = false; } catch (e) {} try { if (L.typename == 'ArtLayer' && L.positionLocked) L.positionLocked = false; } catch (e) {} }
    function hasFx(L) {
        try {
            if (L.typename == 'ArtLayer') return layerHasFx(L);
            for (var i = 0; i < L.artLayers.length; i++) if (layerHasFx(L.artLayers[i])) return true;
            for (var j = 0; j < L.layerSets.length; j++) if (hasFx(L.layerSets[j])) return true;
        } catch (e) {}
        return false;
    }
    function layerHasFx(L) {
        try {
            app.activeDocument.activeLayer = L;
            var ref = new ActionReference();
            ref.putEnumerated(charIDToTypeID('Lyr '), charIDToTypeID('Ordn'), charIDToTypeID('Trgt'));
            var d = executeActionGet(ref), k = stringIDToTypeID('layerEffects');
            return d.hasKey(k);
        } catch (e) { return false; }
    }
    function isArtboard(doc, set) {
        try {
            doc.activeLayer = set;
            var ref = new ActionReference();
            ref.putEnumerated(charIDToTypeID('Lyr '), charIDToTypeID('Ordn'), charIDToTypeID('Trgt'));
            var d = executeActionGet(ref), k = stringIDToTypeID('artboardEnabled');
            return d.hasKey(k) && d.getBoolean(k);
        } catch (e) { return false; }
    }
})();
