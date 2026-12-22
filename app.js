const box=document.getElementById("quizBox");
let quiz=null;

function japanDayNumber(){
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Tokyo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
  const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));
  return Math.floor(Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day))/86400000);
}
// 日付と問題IDで順序を決める。同じ日は再読込しても同じ順序。
function shuffleDailyOptions(q,day){
  let seed=2166136261;
  for(const c of day+":"+q.id)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
  const next=()=>{seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;}
  const options=q.options.map(x=>[...x]);
  for(let i=options.length-1;i>0;i--){const j=Math.floor(next()*(i+1));[options[i],options[j]]=[options[j],options[i]];}
  return options;
}
let displayedOptions=[];
function renderQuiz(){
  if(!quiz){box.innerHTML='<p class="quiz-loading">今日の問題を読み込んでいます…</p>';return}
  box.innerHTML='<div class="quiz-meta"><span>'+esc(quiz.type)+'</span><span>'+esc(quiz.category)+'</span></div><p class="quiz-question">'+esc(quiz.question)+'</p><div class="quiz-options">'+displayedOptions.map(([v,l],i)=>'<button class="quiz-option" data-value="'+esc(v)+'"><b>'+(i+1)+'.</b> '+esc(l)+'</button>').join("")+'</div>';
  box.querySelectorAll(".quiz-option").forEach(b=>b.addEventListener("click",()=>answerQuiz(b.dataset.value)));
}
function answerQuiz(value){
  if(box.querySelector(".quiz-result"))return;
  const ok=value===quiz.answer;
  box.querySelectorAll(".quiz-option").forEach(b=>{
    b.disabled=true;
    if(b.dataset.value===quiz.answer){b.classList.add("quiz-correct");b.setAttribute("aria-label",b.textContent+"（正解）");}
    if(b.dataset.value===value){b.classList.add("quiz-selected");b.setAttribute("aria-label",b.textContent+(ok?"（選択した正解）":"（選択した回答）"));}
  });
  const correctIndex=displayedOptions.findIndex(([v])=>v===quiz.answer);
  const result=document.createElement("div");
  result.className="quiz-result";
  result.setAttribute("aria-live","polite");
  result.innerHTML='<strong>'+(ok?'正解です。':'ここが今日の発見です。')+'</strong><p>正解は <b>'+(correctIndex+1)+'「'+esc(displayedOptions[correctIndex][1])+'」</b>。</p><h3>選択肢ごとの解説</h3><ol class="quiz-rationales">'+displayedOptions.map(([v,l],i)=>'<li class="'+(v===quiz.answer?'is-correct':'is-incorrect')+'"><div class="quiz-reason-title"><b>'+(i+1)+'. '+esc(l)+'</b><span class="quiz-verdict">'+(v===quiz.answer?'正解':'不正解')+(v===value?'・あなたの回答':'')+'</span></div><p>'+esc(quiz.rationales?.[v]??(v===quiz.answer?quiz.explain:"この選択肢の説明は準備中です。"))+'</p></li>').join("")+'</ol><p class="quiz-takeaway"><b>今日覚えること：</b>'+esc(quiz.takeaway)+'</p>';
  box.appendChild(result);
}
async function loadDailyQuiz(){
  renderQuiz();
  try{
    const res=await fetch("data/quizzes.json",{cache:"no-store"});
    if(!res.ok)throw new Error("quiz data unavailable");
    const data=await res.json();
    if(!data.items?.length)throw new Error("quiz pool empty");
    const day=japanDayNumber();
    quiz=data.items[day%data.items.length];
    displayedOptions=shuffleDailyOptions(quiz,day);
    renderQuiz();
  }catch(e){
    box.innerHTML='<p class="quiz-loading">今日の問題を読み込めませんでした。少し時間をおいて再読み込みしてください。</p>';
  }
}
loadDailyQuiz();

const scenes={
 vdi:{title:"仮想デスクトップに接続できない",text:"通常通信、接続アプリ、認証、遠隔画面、校務アプリのどこで止まるかを確認します。原因を断定したり管理設定を変更したりせず、確認した事実を担当者へ渡します。",link:"vdi.html#diagnose",label:"VDI・AVDの一次切り分けへ"},
 wifi:{title:"Wi-Fiにつながらない",text:"まず『誰に・どこで・何が・いつから』を確認します。電波、接続、IP設定、DNS、サービス、認証を一括りにせず、正常な端末と比較して原因範囲を絞ります。",link:"network.html",label:"ネットワークの基礎へ"},
 app:{title:"新しいアプリを使いたい",text:"見るだけか、登録するか、ダウンロードするか、データを送るかを分けます。利用規約、年齢条件、要求権限、入力情報、学校の承認手続を確認します。",link:"account.html",label:"アカウント・クラウドの基礎へ"},
 ai:{title:"生成AIを授業で使いたい",text:"『使える』と『使ってよい』を分けます。サービス条件、入力する個人情報・著作物、出力の確認、学校や設置者のルールを順に見ます。",link:"policy.html",label:"教育ICT・一次情報の基礎へ"},
 account:{title:"新年度になった",text:"進級・卒業・転出入・異動で、アカウント、所属、権限、共有設定、端末の紐付けが変わります。作成から停止・削除までを一つのライフサイクルとして確認します。",link:"account.html",label:"アカウント・クラウドの基礎へ"},
 photo:{title:"子どもの写真を扱いたい",text:"目的、公開範囲、利用サービス、写真に含まれる情報を分けます。個人情報・プライバシー・肖像に関する利益・著作権等を一つの問題として片付けません。",link:"privacy.html",label:"個人情報・教育データの基礎へ"},
 unknown:{title:"ICT担当になった・基礎から学びたい",text:"ネットワーク、セキュリティ、アカウント・クラウド、個人情報・教育データ、著作権、教育ICT・一次情報の6領域を薄く一周します。その後、12問診断で曖昧なところを見つけます。",link:"#learn",label:"6つの基礎を見る"}
};
const answer=document.getElementById("sceneAnswer");
document.querySelectorAll(".scene-card").forEach(b=>b.addEventListener("click",()=>{const s=scenes[b.dataset.scene];answer.innerHTML="<h3>"+s.title+"</h3><p>"+s.text+"</p><a class=\"button\" href=\""+s.link+"\">"+s.label+" →</a>";answer.hidden=false;answer.scrollIntoView({behavior:"smooth",block:"nearest"})}));

function esc(s){return String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]))}
function formatRadarDate(value){
  if(!value)return "日付不明";
  const d=new Date(value);
  if(Number.isNaN(d.getTime()))return value;
  return new Intl.DateTimeFormat("ja-JP",{timeZone:"Asia/Tokyo",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"}).format(d);
}
async function loadRadar(){
  const items=document.getElementById("radarItems"),meta=document.getElementById("radarMeta");
  if(!items||!meta)return;
  try{
    const res=await fetch("data/radar.json?"+Date.now(),{cache:"no-store"});
    if(!res.ok)throw new Error("radar data unavailable");
    const data=await res.json();
    if(!data.items?.length){
      meta.textContent="自動収集の初回実行待ちです。";
      items.innerHTML='<div class="radar-empty">GitHub Actionsが最初の巡回を終えると、ここに新着見出しが並びます。</div>';
      return;
    }
    meta.textContent="最終巡回: "+formatRadarDate(data.generated_at)+" ／ "+data.items.length+"件を表示";
    items.innerHTML=data.items.map(x=>{
      const tags=(x.keywords||[]).map(k=>'<span>'+esc(k)+'</span>').join("");
      return '<article class="radar-item"><div class="radar-item-meta"><b>'+esc(x.source)+'</b><time>'+esc(formatRadarDate(x.published))+'</time></div><a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.title)+'</a><div class="radar-keywords">'+tags+'</div></article>';
    }).join("");
  }catch(e){
    meta.textContent="新着データを読み込めませんでした。";
    items.innerHTML='<div class="radar-empty">参考メディア一覧と一次情報レーダーは引き続き利用できます。</div>';
  }
}
loadRadar();
