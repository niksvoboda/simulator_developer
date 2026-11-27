(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const r of document.querySelectorAll('link[rel="modulepreload"]'))s(r);new MutationObserver(r=>{for(const o of r)if(o.type==="childList")for(const i of o.addedNodes)i.tagName==="LINK"&&i.rel==="modulepreload"&&s(i)}).observe(document,{childList:!0,subtree:!0});function n(r){const o={};return r.integrity&&(o.integrity=r.integrity),r.referrerPolicy&&(o.referrerPolicy=r.referrerPolicy),r.crossOrigin==="use-credentials"?o.credentials="include":r.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function s(r){if(r.ep)return;r.ep=!0;const o=n(r);fetch(r.href,o)}})();const T="sa-trainer:v1",C={repo:"",branch:"main",path:"content",useLocal:!0,quizSize:6};function z(){return{version:1,config:{...C},runs:[],localLessons:[],lessonCache:null}}function ee(){try{const e=localStorage.getItem(T);if(!e)return z();const t=JSON.parse(e);return{...z(),...t,config:{...C,...t.config||{}},runs:Array.isArray(t.runs)?t.runs:[],localLessons:Array.isArray(t.localLessons)?t.localLessons:[]}}catch(e){return console.warn("store: сброс состояния",e),z()}}const a=ee();let O=0;function te(){clearTimeout(O),O=setTimeout(b,300)}function b(){clearTimeout(O);try{localStorage.setItem(T,JSON.stringify(a))}catch{a.runs=a.runs.slice(-Math.max(20,Math.floor(a.runs.length/2)));try{localStorage.setItem(T,JSON.stringify(a))}catch(t){console.warn("store: сохранить не удалось",t)}}}function ne(e){a.runs.push(e),a.runs.length>400&&(a.runs=a.runs.slice(-400)),b()}const _=e=>a.runs.filter(t=>t.lessonId===e);function se(){return JSON.stringify({exportedAt:new Date().toISOString(),...a},null,2)}function re(e){const t=JSON.parse(e);if(!t||typeof t!="object")throw new Error("это не JSON-объект");Array.isArray(t.runs)&&(a.runs=t.runs),t.config&&(a.config={...C,...t.config}),Array.isArray(t.localLessons)&&(a.localLessons=t.localLessons),b()}function oe(){a.runs=[],b()}const ie="https://raw.githubusercontent.com",I=(e,t)=>`${e.replace(/\/+$/,"")}/${String(t).replace(/^\/+/,"")}`;function k(e){return typeof e=="string"?{text:e.trim(),why:""}:e&&typeof e=="object"?{text:String(e.text??e.value??"").trim(),why:String(e.why??e.explanation??"").trim()}:{text:"",why:""}}function ae(e,t){const n=e||{},s=String(n.front??n.question??n.prompt??"").trim();if(!s)throw new Error(`карточка #${t+1}: пустое поле front`);const r=(n.points??n.mustHavePoints??[]).map(l=>String(l).trim()).filter(Boolean),o=String(n.answer??n.modelAnswer??"").trim();let i=n.quiz??null;!i&&Array.isArray(n.options)&&(i={correct:n.options.filter(l=>l&&l.correct).map(k),incorrect:n.options.filter(l=>l&&!l.correct).map(k)});let c=null;if(i){const l=(i.correct??[]).map(k).filter(p=>p.text),f=(i.incorrect??[]).map(k).filter(p=>p.text);l.length&&f.length&&(c={question:String(i.question??"").trim(),correct:l,incorrect:f,show:Number(i.show)||0})}return{id:String(n.id||`c${t+1}`).trim(),title:String(n.title||"").trim(),front:s,points:r,answer:o,sourceTimestamp:Number(n.sourceTimestamp)||0,quiz:c}}function R(e,t=""){if(!e||typeof e!="object")throw new Error("урок — не объект");const n=String(e.id||e.slug||"").trim();if(!n)throw new Error("у урока нет id");const s=(Array.isArray(e.cards)?e.cards:[]).map(ae);if(!s.length)throw new Error(`урок ${n}: нет карточек`);const r=new Set;for(const o of s)r.has(o.id)&&(o.id=`${o.id}-${r.size}`),r.add(o.id);return{id:n,title:String(e.title||n).trim(),sourceUrl:String(e.sourceUrl||"").trim(),topic:String(e.topic||"").trim(),tags:(e.tags||[]).map(String),description:String(e.description||"").trim(),cards:s,source:t}}async function V(e){const t=await fetch(e,{cache:"no-store"});if(!t.ok)throw new Error(`HTTP ${t.status}`);return t.json()}async function le(e,t){const n=await V(I(e,"manifest.json")),s=n.lessons||n.files||[];if(!Array.isArray(s)||!s.length)throw new Error("manifest.json пуст");const r=[];for(const o of s)try{r.push(R(await V(I(e,o)),I(e,o)))}catch(i){t.push(`${o}: ${i.message}`)}return r}async function ce(e){const t=[],n=[];e.useLocal&&n.push("./content"),e.repo&&n.push(`${ie}/${e.repo}/${e.branch}/${e.path}`);let s=null;for(const r of n)try{const o=await le(r,t);if(o.length){s=o;break}}catch(o){t.push(`${r}: ${o.message}`)}if(s)a.lessonCache={at:Date.now(),lessons:s},te();else if(a.lessonCache&&a.lessonCache.lessons&&a.lessonCache.lessons.length)t.push("взят офлайн-кэш от "+new Date(a.lessonCache.at).toLocaleString("ru-RU")),s=a.lessonCache.lessons;else throw new Error(t.join(" · ")||"контент не найден: укажи repo в настройках");for(const r of a.localLessons)try{const o=R(r,"local");s=s.filter(i=>i.id!==o.id).concat([o])}catch(o){t.push(`local: ${o.message}`)}return s.sort((r,o)=>r.title.localeCompare(o.title,"ru")),{lessons:s,warnings:t}}function B(e){const t=e.slice();for(let n=t.length-1;n>0;n--){const s=Math.floor(Math.random()*(n+1));[t[n],t[s]]=[t[s],t[n]]}return t}const A=(e,t)=>B(e).slice(0,Math.max(0,Math.min(t,e.length))),de=(e,t,n)=>Math.max(t,Math.min(n,e));function Q(e,t=[],n=6){let s=[],r=[];const o=e.quiz&&e.quiz.question||e.front;let i=!1;if(e.quiz)s=e.quiz.correct.map(m=>({text:m.text,why:m.why||"",correct:!0})),r=e.quiz.incorrect.map(m=>({text:m.text,why:m.why||"",correct:!1}));else{const m=(e.points||[]).slice(0,4);if(m.length<2)return null;const H=[];for(const $ of t)if($.id!==e.id)for(const F of $.points||[])m.includes(F)||H.push(F);const J=[...new Set(H)];if(J.length<2)return null;s=m.map($=>({text:$,why:"",correct:!0})),r=A(J,4).map($=>({text:$,why:"",correct:!1})),i=!0}if(!s.length||!r.length)return null;const c=e.quiz&&e.quiz.show||n||6,l=Math.min(c+(Math.random()<.5?1:0),s.length+r.length),f=s.length/(s.length+r.length),p=de(Math.round(l*f+(Math.random()*.6-.3)),1,Math.min(s.length,l-1)),S=Math.min(l-p,r.length);return p+S<4?null:{question:o,options:B([...A(s,p),...A(r,S)]),auto:i,correctCount:p}}function K(e,t){const n=new Set(t);let s=0,r=0,o=0;e.forEach((c,l)=>{const f=n.has(l);c.correct&&f?s++:c.correct?r++:f&&o++});const i=e.filter(c=>c.correct).length;return{hits:s,max:i,missedN:r,wrongN:o,ok:r===0&&o===0}}let v=null,G=0;document.addEventListener("visibilitychange",()=>{document.hidden?v=performance.now():v!==null&&(G+=performance.now()-v,v=null)});function g(){const e=performance.now(),t=v!==null?e-v:0;return Math.round(e-G-t)}function y(e){const t=Math.max(0,Math.round((e||0)/1e3));if(t<60)return`${t} с`;const n=Math.floor(t/60),s=t%60;return n<60?s?`${n}:${String(s).padStart(2,"0")}`:`${n} мин`:`${Math.floor(n/60)} ч ${n%60} мин`}const h=document.getElementById("app"),u={lessons:[],warnings:[],error:"",loading:!0,loadedAt:0};let W=!1,x=0;const ue={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"},d=e=>String(e??"").replace(/[&<>"']/g,t=>ue[t]);function fe(e){if(!e)return"";const t=r=>r.replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/`([^`]+?)`/g,"<code>$1</code>"),n=[];let s=null;for(const r of String(e).split(/\r?\n/)){const o=d(r),i=/^\s*[-*•]\s+(.*)$/.exec(o);if(i){(s||(s=[])).push(`<li>${t(i[1])}</li>`);continue}s&&(n.push(`<ul>${s.join("")}</ul>`),s=null),o.trim()&&n.push(`<p>${t(o)}</p>`)}return s&&n.push(`<ul>${s.join("")}</ul>`),n.join("")}const D=e=>{const t=new Date(e);return Number.isNaN(t.getTime())?"":t.toLocaleString("ru-RU",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})},pe={read:"чтение",rt:"читать → тест",test:"только тесты"},U=e=>pe[e]||e,me=(e,t)=>e?t?`${e}${e.includes("?")?"&":"?"}t=${Math.floor(t)}s`:e:"",E=(e,t)=>`<div class="topbar"><a class="btn ghost sm" href="${t}">${e}</a></div>`;function he(){return(location.hash||"#/").replace(/^#/,"").split("?")[0].split("/").filter(Boolean).map(decodeURIComponent)}function j(e){location.hash===e?M():location.hash=e}function M(){if(!W)return;clearInterval(x);const[e,t,n]=he();if(window.scrollTo(0,0),!e)return N();if(e==="results")return xe();if(e==="settings")return Me();if(e==="lesson"&&t){const s=u.lessons.find(r=>r.id===t);if(!s)return N();if(!n)return Y(s);if(n==="read")return L(s,"read");if(n==="rt")return L(s,"rt");if(n==="test")return L(s,"test")}N()}const ge=e=>{h.innerHTML=`<div class="splash">${d(e)}</div>`};function N(){const e=u.lessons.reduce((t,n)=>t+n.cards.length,0);h.innerHTML=`
    <header class="hdr">
      <h1>СА-тренажёр</h1>
      <div class="hdr-actions">
        <a class="btn ghost sm" href="#/results">результаты</a>
        <a class="btn ghost sm" href="#/settings">⚙</a>
      </div>
    </header>

    <div class="summary">
      <span>${u.lessons.length} уроков</span>
      <span>${e} карточек</span>
      <span>${a.runs.length} прохождений</span>
    </div>

    ${u.error?`<div class="alert bad">Контент не загружен: ${d(u.error)}</div>`:""}
    ${u.warnings.length?`<details class="warnbox"><summary>предупреждений: ${u.warnings.length}</summary><ul>${u.warnings.map(t=>`<li>${d(t)}</li>`).join("")}</ul></details>`:""}

    ${u.lessons.length?`<ul class="lessons">${u.lessons.map($e).join("")}</ul>`:'<div class="empty">Нет уроков.<br>Положи <code>content/manifest.json</code> в <code>public/</code> или укажи репозиторий в настройках.</div>'}
  `}function $e(e){const t=_(e.id),n=t[t.length-1],s=e.cards.filter(r=>r.quiz).length;return`
    <li><a class="lesson" href="#/lesson/${encodeURIComponent(e.id)}">
      <div class="l-title"><b>${d(e.title)}</b>${e.source==="local"?'<span class="badge">локальный</span>':""}</div>
      <div class="l-meta">${e.cards.length} карточек · с тестом: ${s}</div>
      ${n?`<div class="l-meta">был: ${U(n.mode)}${n.scorePct!=null?` · ${n.scorePct}%`:""} · ${D(n.endedAt)}</div>`:""}
      ${t.length>1?`<div class="l-meta dim">прохождений: ${t.length}</div>`:""}
    </a></li>`}function Y(e){const t=_(e.id).slice().reverse(),n=e.cards.some(o=>o.quiz||o.points.length>=2),s=`#/lesson/${encodeURIComponent(e.id)}`,r=(o,i,c)=>n?`<a class="mode" href="${s}/${o}"><b>${i}</b><span>${c}</span></a>`:`<div class="mode disabled"><b>${i}</b><span>нужны варианты ответов в JSON</span></div>`;h.innerHTML=`
    ${E("← все уроки","#/")}
    <h2 class="lesson-title">${d(e.title)}</h2>
    <div class="l-meta">${e.cards.length} карточек${e.topic?` · ${d(e.topic)}`:""}</div>
    ${e.sourceUrl?`<a class="src" href="${d(e.sourceUrl)}" target="_blank" rel="noopener">источник ↗</a>`:""}
    ${e.description?`<p class="dim small">${d(e.description)}</p>`:""}

    <div class="modes">
      ${r("read","Чтение","пролистать карточки, ничего не отвечая")}
      ${r("rt","Читать → тест","карточка, потом вопросы по ней")}
      ${r("test","Только тесты","без чтения, карточки вперемешку")}
    </div>

    ${t.length?`<h3>история</h3><ul class="runs">${t.slice(0,12).map(o=>Z(o)).join("")}</ul>`:""}
  `}function L(e,t){const n=e.cards.filter(o=>o.quiz||o.points.length>=2),s=t==="test"?B(n):e.cards;if(!s.length)return Y(e);const r={lesson:e,mode:t,order:s,i:0,startedAt:new Date().toISOString(),t0:g(),cardT0:g(),results:[],phase:"read",revealed:!1,q:null,picked:[],answered:!1};P(r)}function P(e){if(e.i>=e.order.length)return ke(e);e.cardT0=g(),e.picked=[],e.answered=!1,e.revealed=!1,e.q=null,e.phase=e.mode==="test"?"quiz":"read",e.phase==="quiz"&&(e.q=Q(e.order[e.i],e.lesson.cards,a.config.quizSize)),e.phase==="quiz"&&!e.q&&(e.phase="read"),ve(e)}function ve(e){clearInterval(x);const t=`#/lesson/${encodeURIComponent(e.lesson.id)}`;h.innerHTML=`
    <div class="topbar">
      <a class="btn ghost sm" href="${t}" data-exit>← выйти</a>
      <span class="grow"></span>
      <span class="pill">${U(e.mode)}</span>
      <span class="timer" id="timer">0:00</span>
    </div>
    <div class="bar"><i style="width:${Math.round(e.i/e.order.length*100)}%"></i></div>
    <div class="progress-line">${e.i+1} из ${e.order.length}</div>
    <div id="body"></div>
  `;const n=()=>e.i>0||e.results.length>0||e.revealed||e.answered;h.querySelector("[data-exit]").addEventListener("click",r=>{n()&&!confirm("Выйти? Текущий заход не сохранится.")&&r.preventDefault()});const s=()=>{const r=document.getElementById("timer");r&&(r.textContent=y(g()-e.t0))};s(),x=setInterval(s,1e3),w(e)}function w(e){const t=e.order[e.i],n=document.getElementById("body");n&&(n.innerHTML=e.phase==="quiz"?ye(e):be(e,t),e.phase==="quiz"?Se(e,t):we(e,t))}function be(e,t){const n=me(e.lesson.sourceUrl,t.sourceTimestamp),s=e.i===e.order.length-1;return`
    <div class="card-front">
      ${t.title?`<div class="kicker">${d(t.title)}</div>`:""}
      <div class="front">${d(t.front)}</div>
    </div>

    ${e.revealed?`<div class="card-answer">
          ${t.points.length?`<ol class="points">${t.points.map(r=>`<li>${d(r)}</li>`).join("")}</ol>`:""}
          ${t.answer?`<div class="md">${fe(t.answer)}</div>`:""}
          ${n?`<a class="src" href="${d(n)}" target="_blank" rel="noopener">смотреть момент ↗</a>`:""}
        </div>`:""}

    <div class="actions">
      ${e.revealed?`<button class="btn primary" id="next">${e.mode==="rt"&&t.quiz?"К тесту":s?"Завершить":"Дальше"}</button>`:'<button class="btn primary" id="reveal">Вспомнил и проверил</button>'}
    </div>`}function we(e,t){const n=document.getElementById("reveal");if(n){n.addEventListener("click",()=>{e.revealed=!0,w(e)});return}const s=document.getElementById("next");s&&s.addEventListener("click",()=>{if(e.mode==="rt"&&t.quiz){const r=Q(t,e.lesson.cards,a.config.quizSize);if(r)return e.q=r,e.phase="quiz",e.picked=[],e.answered=!1,w(e)}e.mode==="read"&&e.results.push({cardId:t.id,front:t.front.slice(0,180),ms:g()-e.cardT0,ok:null}),e.i+=1,P(e)})}function ye(e,t){const n=e.q,s=new Set(e.picked),r=n.options.map((c,l)=>{let f="opt",p="";e.answered?c.correct&&s.has(l)?(f+=" ok",p="✓"):c.correct?(f+=" missed",p="○"):s.has(l)?(f+=" bad",p="✗"):f+=" dim":s.has(l)&&(f+=" sel");const S=e.answered&&c.why?`<span class="why">${d(c.why)}</span>`:"";return`<li><button class="${f}" data-opt="${l}" ${e.answered?"disabled":""}>
      <span class="mk">${p}</span><span class="tx">${d(c.text)}</span>${S}</button></li>`}).join("");let o='<div class="hint">отметь все верные утверждения</div>';if(e.answered){const c=K(n.options,e.picked),l=[c.missedN?`пропустил ${c.missedN}`:"",c.wrongN?`лишних ${c.wrongN}`:""].filter(Boolean).join(" · ");o=`<div class="alert ${c.ok?"good":"warn"}">${c.ok?"всё верно":`верно ${c.hits} из ${c.max}${l?` · ${l}`:""}`}</div>`}const i=e.i===e.order.length-1;return`
    <div class="card-front">
      ${n.auto?'<div class="badge warn">варианты собраны автоматически</div>':""}
      <div class="front">${d(n.question)}</div>
    </div>
    <ul class="opts">${r}</ul>
    ${o}
    <div class="actions">
      ${e.answered?`<button class="btn primary" id="next">${i?"Завершить":"Дальше"}</button>`:`<button class="btn primary" id="submit" ${e.picked.length?"":"disabled"}>Ответить</button>`}
    </div>`}function Se(e,t){h.querySelectorAll("[data-opt]").forEach(r=>{r.addEventListener("click",()=>{const o=Number(r.dataset.opt),i=e.picked.indexOf(o);i>=0?e.picked.splice(i,1):e.picked.push(o),w(e)})});const n=document.getElementById("submit");if(n){n.addEventListener("click",()=>{const r=K(e.q.options,e.picked);e.answered=!0,e.results.push({cardId:t.id,front:t.front.slice(0,180),ms:g()-e.cardT0,ok:r.ok,hits:r.hits,max:r.max,picked:e.q.options.filter((o,i)=>e.picked.includes(i)&&!o.correct).map(o=>o.text).slice(0,6),missed:e.q.options.filter((o,i)=>!e.picked.includes(i)&&o.correct).map(o=>o.text).slice(0,6)}),w(e)});return}const s=document.getElementById("next");s&&s.addEventListener("click",()=>{e.i+=1,P(e)})}function ke(e){clearInterval(x);const t=g()-e.t0,n=e.mode!=="read",s=e.results.reduce((l,f)=>l+(f.hits||0),0),r=e.results.reduce((l,f)=>l+(f.max||0),0),o=n&&r?Math.round(s/r*100):null,i={id:`r${Date.now()}`,lessonId:e.lesson.id,lessonTitle:e.lesson.title,mode:e.mode,startedAt:e.startedAt,endedAt:new Date().toISOString(),durationMs:t,totalCards:e.order.length,answered:e.results.length,correctCards:e.results.filter(l=>l.ok).length,hits:s,max:r,scorePct:o,cards:e.results};ne(i);const c=`#/lesson/${encodeURIComponent(e.lesson.id)}`;h.innerHTML=`
    ${E("← к уроку",c)}
    <div class="finish">
      <div class="big">${o!=null?o+"%":"✓"}</div>
      <div class="dim">${y(t)} · ${e.results.length} карточек${r?` · ${s} из ${r} попаданий`:""}</div>
    </div>
    <div class="actions row">
      <button class="btn" id="again">ещё раз</button>
      <a class="btn primary" href="${c}">к уроку</a>
    </div>
    <ul class="runs"><li class="run">${X(i)}</li></ul>
  `,document.getElementById("again").addEventListener("click",()=>L(e.lesson,e.mode)),window.scrollTo(0,0)}function X(e){const t=e.scorePct!=null;return`
    <details>
      <summary>
        <span class="dot ${t?e.scorePct>=75?"ok":e.scorePct>=50?"warn":"bad":"none"}"></span>
        <span class="run-main">${U(e.mode)}${t?` · ${e.scorePct}%`:""}</span>
        <span class="run-meta">${D(e.endedAt)} · ${y(e.durationMs)}</span>
      </summary>
      <div class="run-body">
        <div class="run-meta">${d(e.lessonTitle)} · карточек верно: ${e.correctCards}/${e.answered}</div>
        <ol class="cards">${(e.cards||[]).map(Le).join("")}</ol>
      </div>
    </details>`}const Z=e=>`<li class="run">${X(e)}</li>`;function Le(e){const t=e.ok==null?"·":e.ok?"✓":"✗";return`
    <li class="${e.ok==null?"":e.ok?"ok":"bad"}">
      <div class="cr-head"><b>${t}</b> ${d(e.front)}</div>
      <div class="run-meta">${e.max!=null?`попаданий ${e.hits}/${e.max} · `:""}${y(e.ms)}</div>
      ${(e.missed||[]).length?`<div class="small"><span class="tag warn">пропустил</span> ${e.missed.map(d).join("; ")}</div>`:""}
      ${(e.picked||[]).length?`<div class="small"><span class="tag bad">выбрал зря</span> ${e.picked.map(d).join("; ")}</div>`:""}
    </li>`}function qe(){const e=new Map;for(const t of a.runs)for(const n of t.cards||[]){if(n.max==null)continue;const s=`${t.lessonId}/${n.cardId}`,r=e.get(s)||{front:n.front,n:0,bad:0};r.n+=1,n.ok||(r.bad+=1),e.set(s,r)}return[...e.values()].filter(t=>t.bad>0).sort((t,n)=>n.bad/n.n-t.bad/t.n||n.bad-t.bad).slice(0,12)}function xe(){const e=a.runs.slice().reverse(),t=e.reduce((o,i)=>o+(i.durationMs||0),0),n=e.filter(o=>o.scorePct!=null),s=n.length?Math.round(n.reduce((o,i)=>o+i.scorePct,0)/n.length):null,r=qe();h.innerHTML=`
    ${E("← на главную","#/")}
    <h2>Результаты</h2>
    <div class="summary">
      <span>${e.length} заходов</span>
      <span>${y(t)} всего</span>
      ${s!=null?`<span>средний тест: ${s}%</span>`:""}
    </div>

    ${r.length?`<details class="warnbox" open>
          <summary>слабые места</summary>
          <ul class="cards">${r.map(o=>`<li class="bad"><div class="cr-head">${d(o.front)}</div>
            <div class="run-meta">провалено ${o.bad} из ${o.n}</div></li>`).join("")}</ul>
        </details>`:""}

    ${e.length?`<h3>заходы</h3><ul class="runs">${e.map(Z).join("")}</ul>`:'<div class="empty">Пока пусто — пройди любой урок.</div>'}
  `}function Me(){const e=a.config;h.innerHTML=`
    ${E("← на главную","#/")}
    <h2>Настройки</h2>

    <form id="cfg" class="form">
      <label>Репозиторий с контентом (owner/repo)
        <input name="repo" value="${d(e.repo)}" placeholder="nickname/sa-content" autocapitalize="off" spellcheck="false">
      </label>
      <div class="row2">
        <label>ветка<input name="branch" value="${d(e.branch)}"></label>
        <label>папка<input name="path" value="${d(e.path)}"></label>
      </div>
      <label class="check"><input type="checkbox" name="useLocal" ${e.useLocal?"checked":""}> сначала искать ./content рядом с приложением</label>
      <label>вариантов в тесте<input name="quizSize" type="number" min="4" max="10" value="${d(e.quizSize)}"></label>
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
    <div class="small dim">загружено: ${u.loadedAt?D(new Date(u.loadedAt).toISOString()):"—"}</div>
    ${u.warnings.length?`<ul class="small dim">${u.warnings.map(n=>`<li>${d(n)}</li>`).join("")}</ul>`:""}
    <div class="small dim">${a.runs.length} заходов · ${a.localLessons.length} локальных уроков</div>
  `,document.getElementById("cfg").addEventListener("submit",async n=>{n.preventDefault();const s=new FormData(n.target);a.config={repo:String(s.get("repo")||"").trim(),branch:String(s.get("branch")||"main").trim()||"main",path:String(s.get("path")||"content").trim()||"content",useLocal:s.get("useLocal")==="on",quizSize:Math.min(10,Math.max(4,Number(s.get("quizSize"))||6))},b(),await q(),j("#/")}),document.getElementById("export").addEventListener("click",()=>{const n=new Blob([se()],{type:"application/json"}),s=document.createElement("a");s.href=URL.createObjectURL(n),s.download=`sa-trainer-${new Date().toISOString().slice(0,10)}.json`,s.click(),URL.revokeObjectURL(s.href)});const t=(n,s)=>document.getElementById(n).addEventListener("change",async r=>{const o=r.target.files&&r.target.files[0];if(o)try{await s(await o.text())}catch(i){alert("Не получилось: "+i.message)}});t("import",async n=>{re(n),await q(),alert("Импортировано. Заходов: "+a.runs.length),j("#/")}),t("lessonFile",async n=>{const s=JSON.parse(n),r=Array.isArray(s)?s:[s];for(const o of r)R(o,"local");a.localLessons=a.localLessons.filter(o=>!r.some(i=>i.id===o.id)).concat(r),b(),await q(),alert("Урок добавлен и сохранён в браузере."),j("#/")}),document.getElementById("clear").addEventListener("click",()=>{confirm("Удалить всю историю прохождений? Настройки и контент останутся.")&&(oe(),M())})}async function q(){u.loading=!0;try{const{lessons:e,warnings:t}=await ce(a.config);u.lessons=e,u.warnings=t,u.error="",u.loadedAt=Date.now()}catch(e){u.lessons=u.lessons||[],u.error=e.message||String(e)}u.loading=!1}(async function(){ge("загружаю контент…"),await q(),W=!0,location.hash||(location.hash="#/"),window.addEventListener("hashchange",M),M(),navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{})})();
