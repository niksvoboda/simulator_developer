(function(){const n=document.createElement("link").relList;if(n&&n.supports&&n.supports("modulepreload"))return;for(const o of document.querySelectorAll('link[rel="modulepreload"]'))s(o);new MutationObserver(o=>{for(const r of o)if(r.type==="childList")for(const i of r.addedNodes)i.tagName==="LINK"&&i.rel==="modulepreload"&&s(i)}).observe(document,{childList:!0,subtree:!0});function e(o){const r={};return o.integrity&&(r.integrity=o.integrity),o.referrerPolicy&&(r.referrerPolicy=o.referrerPolicy),o.crossOrigin==="use-credentials"?r.credentials="include":o.crossOrigin==="anonymous"?r.credentials="omit":r.credentials="same-origin",r}function s(o){if(o.ep)return;o.ep=!0;const r=e(o);fetch(o.href,r)}})();const N="sa-trainer:v1",z={repo:"",branch:"main",path:"content",useLocal:!0,quizSize:6,perCard:1};function I(){return{version:1,config:{...z},runs:[],localLessons:[],lessonCache:null}}function Y(){try{const t=localStorage.getItem(N);if(!t)return I();const n=JSON.parse(t);return{...I(),...n,config:{...z,...n.config||{}},runs:Array.isArray(n.runs)?n.runs:[],localLessons:Array.isArray(n.localLessons)?n.localLessons:[]}}catch(t){return console.warn("store: сброс состояния",t),I()}}const c=Y();let T=0;function X(){clearTimeout(T),T=setTimeout($,300)}function $(){clearTimeout(T);try{localStorage.setItem(N,JSON.stringify(c))}catch{c.runs=c.runs.slice(-Math.max(20,Math.floor(c.runs.length/2)));try{localStorage.setItem(N,JSON.stringify(c))}catch(n){console.warn("store: сохранить не удалось",n)}}}function Z(t){c.runs.push(t),c.runs.length>400&&(c.runs=c.runs.slice(-400)),$()}const H=t=>c.runs.filter(n=>n.lessonId===t);function tt(){return JSON.stringify({exportedAt:new Date().toISOString(),...c},null,2)}function et(t){const n=JSON.parse(t);if(!n||typeof n!="object")throw new Error("это не JSON-объект");Array.isArray(n.runs)&&(c.runs=n.runs),n.config&&(c.config={...z,...n.config}),Array.isArray(n.localLessons)&&(c.localLessons=n.localLessons),$()}function nt(){c.runs=[],$()}const st="https://raw.githubusercontent.com",A=(t,n)=>`${t.replace(/\/+$/,"")}/${String(n).replace(/^\/+/,"")}`;function D(t){return typeof t=="string"?{text:t.trim(),why:""}:t&&typeof t=="object"?{text:String(t.text??t.value??t.label??"").trim(),why:String(t.why??t.explanation??t.comment??"").trim()}:{text:"",why:""}}function rt(t,n){const e=t||{},s=String(e.question??e.text??e.prompt??e.title??"").trim(),o=(e.correct??e.right??e.answers??[]).map(D).filter(i=>i.text),r=(e.incorrect??e.wrong??e.distractors??[]).map(D).filter(i=>i.text);return!s||!o.length||!r.length?null:{id:String(e.id||`q${n+1}`),text:s,correct:o,incorrect:r,show:Number(e.show)||0}}function ot(t,n){const e=t||{},s=String(e.body??e.text??e.content??e.info??e.material??"").trim(),o=String(e.answer??e.modelAnswer??"").trim(),r=String(e.front??e.question??e.prompt??"").trim(),i=s||o||r;if(!i)throw new Error(`карточка #${n+1}: пустое поле body`);const a=(e.points??e.mustHavePoints??[]).map(f=>String(f).trim()).filter(Boolean);let l=e.questions??e.quizzes??e.tests??e.quiz;!l&&Array.isArray(e.options)&&(l=[{question:r,correct:e.options.filter(f=>f&&f.correct),incorrect:e.options.filter(f=>f&&!f.correct)}]);const E=(l?Array.isArray(l)?l:[l]:[]).map(rt).filter(Boolean);return{id:String(e.id||`c${n+1}`).trim(),title:String(e.title||r||i.split(`
`)[0]).slice(0,90).trim(),body:i,points:a,sourceTimestamp:Number(e.sourceTimestamp)||0,questions:E,legacy:!s}}function O(t,n=""){if(!t||typeof t!="object")throw new Error("урок — не объект");const e=String(t.id||t.slug||"").trim();if(!e)throw new Error("у урока нет id");const s=(Array.isArray(t.cards)?t.cards:[]).map(ot);if(!s.length)throw new Error(`урок ${e}: нет карточек`);const o=new Set;for(const r of s)o.has(r.id)&&(r.id=`${r.id}-${o.size}`),o.add(r.id);return{id:e,title:String(t.title||e).trim(),sourceUrl:String(t.sourceUrl||"").trim(),topic:String(t.topic||"").trim(),tags:(t.tags||[]).map(String),description:String(t.description||"").trim(),cards:s,source:n}}async function U(t,n){const e=`${t}${t.includes("?")?"&":"?"}_=${Date.now()}`,s=await fetch(e,{cache:"no-store"});if(!s.ok)throw new Error(`HTTP ${s.status}`);return s.json()}async function it(t,n){const e=await U(A(t,"manifest.json")),s=e.lessons||e.files||[];if(!Array.isArray(s)||!s.length)throw new Error("manifest.json пуст");const o=[];for(const r of s)try{o.push(O(await U(A(t,r),!0),A(t,r)))}catch(i){n.push(`${r}: ${i.message}`)}return o}async function at(t){const n=[],e=[];t.useLocal&&e.push("./content"),t.repo&&e.push(`${st}/${t.repo}/${t.branch}/${t.path}`);let s=null;for(const o of e)try{const r=await it(o,n);if(r.length){s=r;break}}catch(r){n.push(`${o}: ${r.message}`)}if(s)c.lessonCache={at:Date.now(),lessons:s},X();else if(c.lessonCache&&c.lessonCache.lessons&&c.lessonCache.lessons.length)n.push("взят офлайн-кэш от "+new Date(c.lessonCache.at).toLocaleString("ru-RU")),s=c.lessonCache.lessons;else throw new Error(n.join(" · ")||"контент не найден: укажи repo в настройках");for(const o of c.localLessons)try{const r=O(o,"local");s=s.filter(i=>i.id!==r.id).concat([r])}catch(r){n.push(`local: ${r.message}`)}return s.sort((o,r)=>o.title.localeCompare(r.title,"ru")),{lessons:s,warnings:n}}function b(t){const n=t.slice();for(let e=n.length-1;e>0;e--){const s=Math.floor(Math.random()*(e+1));[n[e],n[s]]=[n[s],n[e]]}return n}const P=(t,n)=>b(t).slice(0,Math.max(0,Math.min(n,t.length))),ct=(t,n,e)=>Math.max(n,Math.min(e,t));function F(t,n=6){if(!t||!t.correct?.length||!t.incorrect?.length)return null;const e=t.correct.map(u=>({text:u.text,why:u.why||"",correct:!0})),s=t.incorrect.map(u=>({text:u.text,why:u.why||"",correct:!1})),o=t.show||n||6,r=Math.min(o+(Math.random()<.5?1:0),e.length+s.length),i=e.length/(e.length+s.length),a=ct(Math.round(r*i+(Math.random()*.6-.3)),1,Math.min(e.length,r-1)),l=Math.min(r-a,s.length);return a+l<4?null:{id:t.id,text:t.text,options:b([...P(e,a),...P(s,l)]),correctCount:a}}function J(t,n){const e=new Set(n);let s=0,o=0,r=0;t.forEach((a,l)=>{const u=e.has(l);a.correct&&u?s++:a.correct?o++:u&&r++});const i=t.filter(a=>a.correct).length;return{hits:s,max:i,missedN:o,wrongN:r,ok:o===0&&r===0}}let g=null,Q=0;document.addEventListener("visibilitychange",()=>{document.hidden?g=performance.now():g!==null&&(Q+=performance.now()-g,g=null)});function h(){const t=performance.now(),n=g!==null?t-g:0;return Math.round(t-Q-n)}function v(t){const n=Math.max(0,Math.round((t||0)/1e3));if(n<60)return`${n} с`;const e=Math.floor(n/60),s=n%60;return e<60?s?`${e}:${String(s).padStart(2,"0")}`:`${e} мин`:`${Math.floor(e/60)} ч ${e%60} мин`}const p=document.getElementById("app"),m={lessons:[],warnings:[],error:"",loadedAt:0};let _=!1,S=0;const lt={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"},d=t=>String(t??"").replace(/[&<>"']/g,n=>lt[n]);function dt(t){if(!t)return"";const n=r=>r.replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/`([^`]+?)`/g,"<code>$1</code>"),e=[];let s=null;const o=()=>{s&&(e.push(`<ul>${s.join("")}</ul>`),s=null)};for(const r of String(t).split(/\r?\n/)){const i=d(r);if(!i.trim()){o();continue}const a=/^\s*[-*•]\s+(.*)$/.exec(i);if(a){(s||(s=[])).push(`<li>${n(a[1])}</li>`);continue}o();const l=/^(#{1,4})\s+(.*)$/.exec(i);if(l){e.push(`<h4>${n(l[2])}</h4>`);continue}e.push(`<p>${n(i)}</p>`)}return o(),e.join("")}const B=t=>{const n=new Date(t);return Number.isNaN(n.getTime())?"":n.toLocaleString("ru-RU",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})},ut={read:"чтение",rt:"читать → тест",test:"только тесты"},R=t=>ut[t]||t,mt=(t,n)=>t?n?`${t}${t.includes("?")?"&":"?"}t=${Math.floor(n)}s`:t:"",L=(t,n)=>`<div class="topbar"><a class="btn ghost sm" href="${n}">${t}</a></div>`;function pt(){return(location.hash||"#/").replace(/^#/,"").split("?")[0].split("/").filter(Boolean).map(decodeURIComponent)}function C(t){location.hash===t?k():location.hash=t}function k(){if(!_)return;clearInterval(S);const[t,n,e]=pt();if(window.scrollTo(0,0),!t)return j();if(t==="results")return xt();if(t==="settings")return Lt();if(t==="lesson"&&n){const s=m.lessons.find(o=>o.id===n);if(!s)return j();if(!e)return K(s);if(e==="read")return w(s,"read");if(e==="rt")return w(s,"rt");if(e==="test")return w(s,"test")}j()}const ft=t=>{p.innerHTML=`<div class="splash">${d(t)}</div>`},q=t=>t.correct.length+t.incorrect.length>=4,V=t=>t.cards.reduce((n,e)=>n+e.questions.filter(q).length,0);function j(){const t=m.lessons.reduce((n,e)=>n+e.cards.length,0);p.innerHTML=`
    <header class="hdr">
      <h1>СА-тренажёр</h1>
      <div class="hdr-actions">
        <a class="btn ghost sm" href="#/results">результаты</a>
        <a class="btn ghost sm" href="#/settings">⚙</a>
      </div>
    </header>

    <div class="summary">
      <span>${m.lessons.length} уроков</span>
      <span>${t} карточек</span>
      <span>${c.runs.length} прохождений</span>
    </div>

    ${m.error?`<div class="alert bad">Контент не загружен: ${d(m.error)}</div>`:""}
    ${m.warnings.length?`<details class="warnbox"><summary>предупреждений: ${m.warnings.length}</summary><ul>${m.warnings.map(n=>`<li>${d(n)}</li>`).join("")}</ul></details>`:""}

    ${m.lessons.length?`<ul class="lessons">${m.lessons.map(ht).join("")}</ul>`:'<div class="empty">Нет уроков.<br>Положи <code>content/manifest.json</code> в <code>public/</code> или укажи репозиторий в настройках.</div>'}
  `}function ht(t){const n=H(t.id),e=n[n.length-1],s=V(t);return`
    <li><a class="lesson" href="#/lesson/${encodeURIComponent(t.id)}">
      <div class="l-title"><b>${d(t.title)}</b>${t.source==="local"?'<span class="badge">локальный</span>':""}</div>
      <div class="l-meta">${t.cards.length} карточек · ${s} тестов</div>
      ${e?`<div class="l-meta">был: ${R(e.mode)}${e.scorePct!=null?` · ${e.scorePct}%`:""} · ${B(e.endedAt)}</div>`:""}
      ${n.length>1?`<div class="l-meta dim">прохождений: ${n.length}</div>`:""}
    </a></li>`}function K(t){const n=H(t.id).slice().reverse(),e=t.cards.filter(a=>a.questions.length).length,s=V(t),o=s===0,r=`#/lesson/${encodeURIComponent(t.id)}`,i=(a,l,u)=>o&&a!=="read"?`<div class="mode disabled"><b>${l}</b><span>у карточек нет тестов</span></div>`:`<a class="mode" href="${r}/${a}"><b>${l}</b><span>${u}</span></a>`;p.innerHTML=`
    ${L("← все уроки","#/")}
    <h2 class="lesson-title">${d(t.title)}</h2>
    <div class="l-meta">${t.cards.length} карточек · ${s} тестов · с тестами: ${e}</div>
    ${t.sourceUrl?`<a class="src" href="${d(t.sourceUrl)}" target="_blank" rel="noopener">источник ↗</a>`:""}
    ${t.description?`<p class="dim small">${d(t.description)}</p>`:""}

    <div class="modes">
      ${i("read","Чтение","прочитать материал подряд")}
      ${i("rt","Читать → тест","карточка, затем случайный вопрос по ней")}
      ${i("test","Только тесты","вопросы вперемешку, без чтения")}
    </div>

    ${n.length?`<h3>история</h3><ul class="runs">${n.slice(0,12).map(a=>W(a)).join("")}</ul>`:""}
  `}function w(t,n){let e;if(n==="test"){const o=Number(c.config.perCard),r=o>0?o:1/0,i=[];for(const a of t.cards){const l=a.questions.filter(q);if(l.length)for(const u of b(l).slice(0,r))i.push({card:a,question:u})}e=b(i)}else e=t.cards.map(o=>({card:o,question:null}));if(!e.length)return K(t);const s={lesson:t,mode:n,order:e,i:0,startedAt:new Date().toISOString(),t0:h(),cardT0:h(),results:[],phase:"read",q:null,picked:[],answered:!1};M(s)}function M(t){if(t.i>=t.order.length)return yt(t);const n=t.order[t.i];if(t.cardT0=h(),t.picked=[],t.answered=!1,t.q=null,t.phase=t.mode==="test"?"quiz":"read",t.phase==="quiz"&&(t.q=F(n.question,c.config.quizSize),!t.q))return t.i+=1,M(t);gt(t)}function gt(t){clearInterval(S);const n=`#/lesson/${encodeURIComponent(t.lesson.id)}`;p.innerHTML=`
    <div class="topbar">
      <a class="btn ghost sm" href="${n}" data-exit>← выйти</a>
      <span class="grow"></span>
      <span class="pill">${R(t.mode)}</span>
      <span class="timer" id="timer">0:00</span>
    </div>
    <div class="bar"><i style="width:${Math.round(t.i/t.order.length*100)}%"></i></div>
    <div class="progress-line">${t.i+1} из ${t.order.length}</div>
    <div id="body"></div>
  `;const e=()=>t.i>0||t.results.length>0||t.answered;p.querySelector("[data-exit]").addEventListener("click",o=>{e()&&!confirm("Выйти? Текущий заход не сохранится.")&&o.preventDefault()});const s=()=>{const o=document.getElementById("timer");o&&(o.textContent=v(h()-t.t0))};s(),S=setInterval(s,1e3),x(t)}function x(t){const n=t.order[t.i],e=document.getElementById("body");e&&(e.innerHTML=t.phase==="quiz"?vt(t):$t(t,n),t.phase==="quiz"?wt(t,n):bt(t,n))}function $t(t,n){const e=n.card,s=mt(t.lesson.sourceUrl,e.sourceTimestamp),o=t.i===t.order.length-1,r=e.questions.some(q),i=t.mode==="rt"&&r?"К тесту":o?"Завершить":"Дальше";return`
    <div class="card-body">
      ${e.title?`<div class="kicker">${d(e.title)}</div>`:""}
      ${e.points.length?`<ul class="points">${e.points.map(a=>`<li>${d(a)}</li>`).join("")}</ul>`:""}
      <div class="md">${dt(e.body)}</div>
      ${s?`<a class="src" href="${d(s)}" target="_blank" rel="noopener">смотреть момент ↗</a>`:""}
    </div>

    <div class="actions">
      <button class="btn primary" id="next">${i}</button>
    </div>`}function bt(t,n){const e=n.card,s=document.getElementById("next");s&&s.addEventListener("click",()=>{if(t.mode==="rt"&&e.questions.length){const o=b(e.questions.filter(q)),r=o.length?F(o[0],c.config.quizSize):null;if(r)return t.q=r,t.phase="quiz",t.picked=[],t.answered=!1,x(t)}t.mode==="read"&&t.results.push({cardId:e.id,title:e.title,ms:h()-t.cardT0,ok:null}),t.i+=1,M(t)})}function vt(t){const n=t.q,e=new Set(t.picked),s=n.options.map((i,a)=>{let l="opt",u="";t.answered?i.correct&&e.has(a)?(l+=" ok",u="✓"):i.correct?(l+=" missed",u="○"):e.has(a)?(l+=" bad",u="✗"):l+=" dim":e.has(a)&&(l+=" sel");const E=t.answered&&i.why?`<span class="why">${d(i.why)}</span>`:"";return`<li><button class="${l}" data-opt="${a}" ${t.answered?"disabled":""}>
      <span class="mk">${u}</span><span class="tx">${d(i.text)}</span>${E}</button></li>`}).join("");let o='<div class="hint">отметь все верные утверждения</div>';if(t.answered){const i=J(n.options,t.picked),a=[i.missedN?`пропустил ${i.missedN}`:"",i.wrongN?`лишних ${i.wrongN}`:""].filter(Boolean).join(" · ");o=`<div class="alert ${i.ok?"good":"warn"}">${i.ok?"всё верно":`верно ${i.hits} из ${i.max}${a?` · ${a}`:""}`}</div>`}const r=t.i===t.order.length-1;return`
    <div class="card-front">
      <div class="kicker">тест</div>
      <div class="front">${d(n.text)}</div>
    </div>
    <ul class="opts">${s}</ul>
    ${o}
    <div class="actions">
      ${t.answered?`<button class="btn primary" id="next">${r?"Завершить":"Дальше"}</button>`:`<button class="btn primary" id="submit" ${t.picked.length?"":"disabled"}>Ответить</button>`}
    </div>`}function wt(t,n){const e=n.card;p.querySelectorAll("[data-opt]").forEach(r=>{r.addEventListener("click",()=>{const i=Number(r.dataset.opt),a=t.picked.indexOf(i);a>=0?t.picked.splice(a,1):t.picked.push(i),x(t)})});const s=document.getElementById("submit");if(s){s.addEventListener("click",()=>{const r=J(t.q.options,t.picked);t.answered=!0,t.results.push({cardId:e.id,questionId:t.q.id,title:e.title,question:t.q.text,ms:h()-t.cardT0,ok:r.ok,hits:r.hits,max:r.max,picked:t.q.options.filter((i,a)=>t.picked.includes(a)&&!i.correct).map(i=>i.text).slice(0,6),missed:t.q.options.filter((i,a)=>!t.picked.includes(a)&&i.correct).map(i=>i.text).slice(0,6)}),x(t)});return}const o=document.getElementById("next");o&&o.addEventListener("click",()=>{t.i+=1,M(t)})}function yt(t){clearInterval(S);const n=h()-t.t0,e=t.mode!=="read",s=t.results.reduce((l,u)=>l+(u.hits||0),0),o=t.results.reduce((l,u)=>l+(u.max||0),0),r=e&&o?Math.round(s/o*100):null,i={id:`r${Date.now()}`,lessonId:t.lesson.id,lessonTitle:t.lesson.title,mode:t.mode,startedAt:t.startedAt,endedAt:new Date().toISOString(),durationMs:n,totalCards:t.order.length,answered:t.results.length,correctCards:t.results.filter(l=>l.ok).length,hits:s,max:o,scorePct:r,cards:t.results};Z(i);const a=`#/lesson/${encodeURIComponent(t.lesson.id)}`;p.innerHTML=`
    ${L("← к уроку",a)}
    <div class="finish">
      <div class="big">${r!=null?r+"%":"✓"}</div>
      <div class="dim">${v(n)} · ${t.results.length} ${e?"вопросов":"карточек"}${o?` · ${s} из ${o} попаданий`:""}</div>
    </div>
    <div class="actions row">
      <button class="btn" id="again">ещё раз</button>
      <a class="btn primary" href="${a}">к уроку</a>
    </div>
    <ul class="runs"><li class="run">${G(i)}</li></ul>
  `,document.getElementById("again").addEventListener("click",()=>w(t.lesson,t.mode)),window.scrollTo(0,0)}function G(t){const n=t.scorePct!=null;return`
    <details>
      <summary>
        <span class="dot ${n?t.scorePct>=75?"ok":t.scorePct>=50?"warn":"bad":"none"}"></span>
        <span class="run-main">${R(t.mode)}${n?` · ${t.scorePct}%`:""}</span>
        <span class="run-meta">${B(t.endedAt)} · ${v(t.durationMs)}</span>
      </summary>
      <div class="run-body">
        <div class="run-meta">${d(t.lessonTitle)} · ${n?`верно: ${t.correctCards}/${t.answered}`:`карточек: ${t.answered}`}</div>
        <ol class="cards">${(t.cards||[]).map(St).join("")}</ol>
      </div>
    </details>`}const W=t=>`<li class="run">${G(t)}</li>`;function St(t){const n=t.ok==null?"·":t.ok?"✓":"✗",e=t.ok==null?"":t.ok?"ok":"bad",s=t.question||t.title||t.front||"—";return`
    <li class="${e}">
      <div class="cr-head"><b>${n}</b> ${d(s)}</div>
      ${t.title&&t.question?`<div class="run-meta">${d(t.title)}</div>`:""}
      <div class="run-meta">${t.max!=null?`попаданий ${t.hits}/${t.max} · `:""}${v(t.ms)}</div>
      ${(t.missed||[]).length?`<div class="small"><span class="tag warn">пропустил</span> ${t.missed.map(d).join("; ")}</div>`:""}
      ${(t.picked||[]).length?`<div class="small"><span class="tag bad">выбрал зря</span> ${t.picked.map(d).join("; ")}</div>`:""}
    </li>`}function kt(){const t=new Map;for(const n of c.runs)for(const e of n.cards||[]){if(e.max==null)continue;const s=`${n.lessonId}/${e.questionId||e.cardId}`,o=t.get(s)||{label:e.question||e.title||e.front||"—",n:0,bad:0};o.n+=1,e.ok||(o.bad+=1),t.set(s,o)}return[...t.values()].filter(n=>n.bad>0).sort((n,e)=>e.bad/e.n-n.bad/n.n||e.bad-n.bad).slice(0,12)}function xt(){const t=c.runs.slice().reverse(),n=t.reduce((r,i)=>r+(i.durationMs||0),0),e=t.filter(r=>r.scorePct!=null),s=e.length?Math.round(e.reduce((r,i)=>r+i.scorePct,0)/e.length):null,o=kt();p.innerHTML=`
    ${L("← на главную","#/")}
    <h2>Результаты</h2>
    <div class="summary">
      <span>${t.length} заходов</span>
      <span>${v(n)} всего</span>
      ${s!=null?`<span>средний тест: ${s}%</span>`:""}
    </div>

    ${o.length?`<details class="warnbox" open>
          <summary>слабые места</summary>
          <ul class="cards">${o.map(r=>`<li class="bad"><div class="cr-head">${d(r.label)}</div>
            <div class="run-meta">провалено ${r.bad} из ${r.n}</div></li>`).join("")}</ul>
        </details>`:""}

    ${t.length?`<h3>заходы</h3><ul class="runs">${t.map(W).join("")}</ul>`:'<div class="empty">Пока пусто — пройди любой урок.</div>'}
  `}function Lt(){const t=c.config;p.innerHTML=`
    ${L("← на главную","#/")}
    <h2>Настройки</h2>

    <form id="cfg" class="form">
      <label>Репозиторий с контентом (owner/repo)
        <input name="repo" value="${d(t.repo)}" placeholder="nickname/sa-content" autocapitalize="off" spellcheck="false">
      </label>
      <div class="row2">
        <label>ветка<input name="branch" value="${d(t.branch)}"></label>
        <label>папка<input name="path" value="${d(t.path)}"></label>
      </div>
      <label class="check"><input type="checkbox" name="useLocal" ${t.useLocal?"checked":""}> сначала искать ./content рядом с приложением</label>
      <div class="row2">
        <label>вариантов в тесте<input name="quizSize" type="number" min="4" max="10" value="${d(t.quizSize)}"></label>
        <label>вопросов на карточку (0 = все)<input name="perCard" type="number" min="0" max="10" value="${d(t.perCard)}"></label>
      </div>
      <button class="btn primary" type="submit">Сохранить и перезагрузить</button>
    </form>

    <h3>данные</h3>
    <div class="actions row wrap">
      <button class="btn" id="export">Экспорт JSON</button>
      <label class="btn">Импорт прогресса<input type="file" id="import" accept="application/json" hidden></label>
      <label class="btn">Добавить урок файлом<input type="file" id="lessonFile" accept="application/json" hidden></label>
      <button class="btn danger" id="clear">Очистить историю</button>
    </div>

    <h3>контент</h3>
    <div class="small dim">загружено: ${m.loadedAt?B(new Date(m.loadedAt).toISOString()):"—"}</div>
    ${m.warnings.length?`<ul class="small dim">${m.warnings.map(e=>`<li>${d(e)}</li>`).join("")}</ul>`:""}
    <div class="small dim">${c.runs.length} заходов · ${c.localLessons.length} локальных уроков</div>
  `,document.getElementById("cfg").addEventListener("submit",async e=>{e.preventDefault();const s=new FormData(e.target);c.config={repo:String(s.get("repo")||"").trim(),branch:String(s.get("branch")||"main").trim()||"main",path:String(s.get("path")||"content").trim()||"content",useLocal:s.get("useLocal")==="on",quizSize:Math.min(10,Math.max(4,Number(s.get("quizSize"))||6)),perCard:Math.min(10,Math.max(0,Number(s.get("perCard"))||0))},$(),await y(),C("#/")}),document.getElementById("export").addEventListener("click",()=>{const e=new Blob([tt()],{type:"application/json"}),s=document.createElement("a");s.href=URL.createObjectURL(e),s.download=`sa-trainer-${new Date().toISOString().slice(0,10)}.json`,s.click(),URL.revokeObjectURL(s.href)});const n=(e,s)=>document.getElementById(e).addEventListener("change",async o=>{const r=o.target.files&&o.target.files[0];if(r)try{await s(await r.text())}catch(i){alert("Не получилось: "+i.message)}});n("import",async e=>{et(e),await y(),alert("Импортировано. Заходов: "+c.runs.length),C("#/")}),n("lessonFile",async e=>{const s=JSON.parse(e),o=Array.isArray(s)?s:[s];for(const r of o)O(r,"local");c.localLessons=c.localLessons.filter(r=>!o.some(i=>i.id===r.id)).concat(o),$(),await y(),alert("Урок добавлен и сохранён в браузере."),C("#/")}),document.getElementById("clear").addEventListener("click",()=>{confirm("Удалить всю историю прохождений? Настройки и контент останутся.")&&(nt(),k())})}async function y(){try{const{lessons:t,warnings:n}=await at(c.config);m.lessons=t,m.warnings=n,m.error="",m.loadedAt=Date.now()}catch(t){m.lessons=m.lessons||[],m.error=t.message||String(t)}}(async function(){ft("загружаю контент…"),await y(),_=!0,location.hash||(location.hash="#/"),window.addEventListener("hashchange",k),k(),navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{})})();
