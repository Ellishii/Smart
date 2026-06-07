import { useState, useEffect, useRef } from "react";

// ── Цвета ─────────────────────────────────────────────────────────────────────
const C = {
  bg:"#0b0d12", surface:"#13161f", card:"#1a1e2a", border:"#252a38",
  accent:"#00e5a0", danger:"#ff4d6d", warn:"#ffb347", blue:"#4da6ff",
  purple:"#b47fff", text:"#e8ecf4", muted:"#5c6480", dim:"#8a93b2",
};

const fmt = (n) =>
  new Intl.NumberFormat("ru-RU",{maximumFractionDigits:0}).format(Math.max(0,n)) + " ₽";

const nowTime = () =>
  new Date().toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"});

const todayStr = () =>
  new Date().toLocaleDateString("ru-RU",{day:"numeric",month:"long",weekday:"long"});

const dateLabel = (iso) => {
  const d = new Date(iso);
  const t = new Date();
  const diff = Math.floor((t - d) / 86400000);
  if (diff === 0) return "Сегодня";
  if (diff === 1) return "Вчера";
  return d.toLocaleDateString("ru-RU",{day:"numeric",month:"long"});
};

// ── localStorage helper ───────────────────────────────────────────────────────
function useLS(key, init) {
  const [val, setVal] = useState(() => {
    try {
      const s = localStorage.getItem(key);
      return s ? JSON.parse(s) : (typeof init === "function" ? init() : init);
    } catch { return typeof init === "function" ? init() : init; }
  });
  const set = (v) => {
    setVal(prev => {
      const next = typeof v === "function" ? v(prev) : v;
      try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
      return next;
    });
  };
  return [val, set];
}

// ── Дефолтные категории ───────────────────────────────────────────────────────
const DEFAULT_CATS = [
  {id:"food",      icon:"🛒", name:"Продукты",    color:C.accent },
  {id:"transport", icon:"🚕", name:"Транспорт",   color:C.blue   },
  {id:"cafe",      icon:"☕", name:"Кафе",         color:C.warn   },
  {id:"health",    icon:"💊", name:"Здоровье",    color:"#ff8fab"},
  {id:"shopping",  icon:"🛍️", name:"Шопинг",      color:C.purple },
  {id:"fun",       icon:"🎮", name:"Развлечения", color:"#ff9f43"},
  {id:"home",      icon:"🏠", name:"Жильё/ЖКХ",  color:"#a8e6cf"},
  {id:"save",      icon:"🏦", name:"Копилка",     color:"#ffd93d"},
];

const CAT_ICONS = ["🍕","🚗","✈️","🎬","📚","👗","💄","🐾","🎁","💻","🏋️","🎵","🌿","🏥","⚡","🛠️","🍺","🎯","🧴","🎀","🧸","🏪","🎪","🌸"];

// ── Глобальные стили ──────────────────────────────────────────────────────────
const GS = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&family=JetBrains+Mono:wght@500;700&display=swap');
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0;}
    html,body{background:${C.bg};color:${C.text};font-family:'Nunito',sans-serif;min-height:100vh;-webkit-tap-highlight-color:transparent;}
    input,textarea,select{font-family:'Nunito',sans-serif;background:${C.card};border:1.5px solid ${C.border};color:${C.text};border-radius:14px;padding:12px 16px;font-size:15px;width:100%;outline:none;transition:border-color .2s;}
    input:focus,textarea:focus,select:focus{border-color:${C.accent};}
    select option{background:${C.card};}
    button{font-family:'Nunito',sans-serif;cursor:pointer;border:none;-webkit-tap-highlight-color:transparent;}
    input[type=range]{-webkit-appearance:none;appearance:none;height:6px;border-radius:3px;border:none;padding:0;cursor:pointer;}
    input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:20px;height:20px;border-radius:50%;background:${C.accent};border:2px solid ${C.bg};box-shadow:0 0 8px ${C.accent}88;}
    ::-webkit-scrollbar{width:3px;}
    ::-webkit-scrollbar-thumb{background:${C.border};border-radius:2px;}
    @keyframes fadeUp{from{opacity:0;transform:translateY(12px);}to{opacity:1;transform:translateY(0);}}
    @keyframes slideUp{from{opacity:0;transform:translateY(100%);}to{opacity:1;transform:translateY(0);}}
    .fu{animation:fadeUp .3s ease both;}
  `}</style>
);

// ── Навигация ─────────────────────────────────────────────────────────────────
function Nav({ screen, go }) {
  const tabs = [
    {id:"today",   icon:"💳", label:"Сегодня"  },
    {id:"history", icon:"📋", label:"История"  },
    {id:"setup",   icon:"⚙️",  label:"Категории"},
    {id:"feedback",icon:"💬", label:"Отзыв"   },
  ];
  return (
    <nav style={{
      position:"fixed",bottom:0,left:0,right:0,
      background:C.surface,borderTop:`1px solid ${C.border}`,
      display:"flex",justifyContent:"space-around",
      padding:"10px 0 18px",zIndex:100,
    }}>
      {tabs.map(t=>(
        <button key={t.id} onClick={()=>go(t.id)} style={{
          background:"none",display:"flex",flexDirection:"column",
          alignItems:"center",gap:3,padding:"2px 14px",
          color:screen===t.id ? C.accent:C.muted,transition:"color .2s",
        }}>
          <span style={{fontSize:21}}>{t.icon}</span>
          <span style={{fontSize:10,fontWeight:700,letterSpacing:".3px"}}>{t.label}</span>
        </button>
      ))}
    </nav>
  );
}

// ── Модалка: ДОХОД ────────────────────────────────────────────────────────────
function PlusModal({ cats, sliders, onClose, onConfirm }) {
  const [amount, setAmount] = useState("");
  const ref = useRef(null);
  useEffect(()=>{ setTimeout(()=>ref.current?.focus(),100); },[]);

  const preview = cats.map(cat => ({
    ...cat,
    pct: sliders[cat.id]??0,
    val: amount ? Math.floor((+amount*(sliders[cat.id]??0))/100) : 0,
  }));

  const confirm = () => { if(+amount>0) onConfirm(+amount); };

  return (
    <div style={{
      position:"fixed",inset:0,background:"#000c",
      display:"flex",alignItems:"flex-end",justifyContent:"center",
      zIndex:200,backdropFilter:"blur(6px)",
    }} onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div style={{
        background:C.surface,borderRadius:"24px 24px 0 0",
        padding:"24px 20px 44px",width:"100%",maxWidth:480,
        border:`1px solid ${C.border}`,borderBottom:"none",
        animation:"slideUp .3s ease",maxHeight:"90vh",overflowY:"auto",
      }}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
          <h3 style={{fontSize:18,fontWeight:800,color:C.accent}}>➕ Сколько заработала?</h3>
          <button onClick={onClose} style={{background:C.card,borderRadius:10,padding:"5px 11px",color:C.muted,fontSize:18,fontWeight:700}}>×</button>
        </div>

        <input ref={ref} type="number" placeholder="0" value={amount}
          onChange={e=>setAmount(e.target.value)}
          onKeyDown={e=>e.key==="Enter"&&confirm()}
          style={{fontSize:42,fontWeight:900,textAlign:"center",fontFamily:"'JetBrains Mono',monospace",color:C.accent,marginBottom:16,letterSpacing:"-1px"}}/>

        {amount&&+amount>0 && (
          <div style={{background:C.card,borderRadius:16,padding:16,marginBottom:16,border:`1px solid ${C.border}`}}>
            <p style={{fontSize:11,color:C.muted,marginBottom:12,fontWeight:700,textTransform:"uppercase",letterSpacing:".5px"}}>Распределится:</p>
            <div style={{display:"flex",flexDirection:"column",gap:8}}>
              {preview.map(cat=>(
                <div key={cat.id} style={{display:"flex",alignItems:"center",gap:10}}>
                  <span style={{fontSize:18}}>{cat.icon}</span>
                  <div style={{flex:1}}>
                    <div style={{display:"flex",justifyContent:"space-between",marginBottom:3}}>
                      <span style={{fontSize:13,fontWeight:600}}>{cat.name}</span>
                      <span style={{fontSize:13,fontWeight:700,fontFamily:"'JetBrains Mono',monospace",color:cat.color}}>+{fmt(cat.val)}</span>
                    </div>
                    <div style={{height:4,background:C.border,borderRadius:2,overflow:"hidden"}}>
                      <div style={{height:"100%",borderRadius:2,width:`${cat.pct}%`,background:cat.color}}/>
                    </div>
                  </div>
                  <span style={{fontSize:11,color:C.muted,fontFamily:"'JetBrains Mono',monospace",width:28,textAlign:"right"}}>{cat.pct}%</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <button onClick={confirm} disabled={!amount||+amount<=0} style={{
          width:"100%",padding:16,borderRadius:14,fontWeight:800,fontSize:16,
          background:`linear-gradient(135deg, ${C.accent}, #0099ff)`,
          color:C.bg,boxShadow:`0 4px 20px ${C.accent}44`,
          opacity:(!amount||+amount<=0)?.5:1,
        }}>Распределить {amount?fmt(+amount):""}</button>
      </div>
    </div>
  );
}

// ── Модалка: РАСХОД ───────────────────────────────────────────────────────────
function MinusModal({ cats, balances, onClose, onConfirm }) {
  const [step,   setStep]   = useState("cat");
  const [selCat, setSelCat] = useState(null);
  const [amount, setAmount] = useState("");
  const [note,   setNote]   = useState("");
  const ref = useRef(null);
  useEffect(()=>{ if(step==="amount") setTimeout(()=>ref.current?.focus(),100); },[step]);

  const bal = selCat ? (balances[selCat.id]??0) : 0;

  return (
    <div style={{
      position:"fixed",inset:0,background:"#000c",
      display:"flex",alignItems:"flex-end",justifyContent:"center",
      zIndex:200,backdropFilter:"blur(6px)",
    }} onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div style={{
        background:C.surface,borderRadius:"24px 24px 0 0",
        padding:"24px 20px 44px",width:"100%",maxWidth:480,
        border:`1px solid ${C.border}`,borderBottom:"none",
        animation:"slideUp .3s ease",maxHeight:"90vh",overflowY:"auto",
      }}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
          <h3 style={{fontSize:18,fontWeight:800,color:C.danger}}>
            {step==="cat" ? "➖ Из какой категории?" : `➖ ${selCat.icon} ${selCat.name}`}
          </h3>
          <button onClick={onClose} style={{background:C.card,borderRadius:10,padding:"5px 11px",color:C.muted,fontSize:18,fontWeight:700}}>×</button>
        </div>

        {step==="cat" && (
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {cats.map(cat=>{
              const b = balances[cat.id]??0;
              return (
                <button key={cat.id} onClick={()=>{setSelCat(cat);setStep("amount");}} style={{
                  display:"flex",alignItems:"center",justifyContent:"space-between",
                  padding:"14px 18px",borderRadius:16,textAlign:"left",
                  background:b>0 ? C.card:`${C.danger}14`,
                  border:`1.5px solid ${b>0 ? C.border:C.danger+"44"}`,
                  opacity:b<=0?.55:1,
                }}>
                  <div style={{display:"flex",alignItems:"center",gap:12}}>
                    <span style={{fontSize:24}}>{cat.icon}</span>
                    <div>
                      <p style={{fontWeight:700,fontSize:15,color:C.text}}>{cat.name}</p>
                      <p style={{fontSize:12,fontFamily:"'JetBrains Mono',monospace",fontWeight:600,color:b>0?cat.color:C.danger,marginTop:2}}>
                        {b>0 ? `Остаток: ${fmt(b)}` : "Нет средств"}
                      </p>
                    </div>
                  </div>
                  <span style={{color:C.dim,fontSize:20}}>›</span>
                </button>
              );
            })}
          </div>
        )}

        {step==="amount" && selCat && (
          <div style={{display:"flex",flexDirection:"column",gap:14}}>
            <div style={{
              padding:"16px 18px",borderRadius:16,
              background:`${selCat.color}18`,border:`1.5px solid ${selCat.color}44`,
              display:"flex",alignItems:"center",gap:12,
            }}>
              <span style={{fontSize:28}}>{selCat.icon}</span>
              <div style={{flex:1}}>
                <p style={{fontWeight:700,fontSize:15}}>{selCat.name}</p>
                <p style={{fontFamily:"'JetBrains Mono',monospace",fontWeight:800,fontSize:18,color:selCat.color,marginTop:2}}>
                  Доступно: {fmt(bal)}
                </p>
              </div>
              <button onClick={()=>{setStep("cat");setAmount("");}} style={{background:C.card,borderRadius:10,padding:"5px 12px",color:C.dim,fontSize:12,fontWeight:700}}>← Назад</button>
            </div>

            <input ref={ref} type="number" placeholder="0" value={amount}
              onChange={e=>setAmount(e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&(+amount>0&&onConfirm({cat:selCat,amount:+amount,note}))}
              style={{fontSize:38,fontWeight:900,textAlign:"center",fontFamily:"'JetBrains Mono',monospace",color:C.danger}}/>

            {amount&&+amount>0 && (
              <div style={{display:"flex",justifyContent:"space-between",padding:"10px 16px",background:C.card,borderRadius:12,border:`1px solid ${C.border}`}}>
                <span style={{fontSize:13,color:C.muted}}>Останется:</span>
                <span style={{fontFamily:"'JetBrains Mono',monospace",fontWeight:700,fontSize:14,color:(bal-+amount)>=0?selCat.color:C.danger}}>
                  {fmt(bal-+amount)}{(bal-+amount)<0&&" ⚠"}
                </span>
              </div>
            )}

            <input placeholder="Заметка (необязательно)" value={note} onChange={e=>setNote(e.target.value)}/>

            <button onClick={()=>+amount>0&&onConfirm({cat:selCat,amount:+amount,note})}
              disabled={!amount||+amount<=0} style={{
                padding:16,borderRadius:14,fontWeight:800,fontSize:16,
                background:`linear-gradient(135deg, ${C.danger}, #cc0033)`,
                color:"#fff",boxShadow:`0 4px 20px ${C.danger}44`,
                opacity:(!amount||+amount<=0)?.5:1,
              }}>Списать {amount?fmt(+amount):""}</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Экран «Сегодня» ───────────────────────────────────────────────────────────
function TodayScreen({ cats, sliders, balances, setBalances, allTxs, setAllTxs }) {
  const [modal, setModal] = useState(null);

  const todayTxs = allTxs.filter(t => t.date === new Date().toISOString().slice(0,10));
  const total = cats.reduce((s,c)=>s+(balances[c.id]??0),0);

  const addIncome = (amount) => {
    const dist = {};
    let left = amount;
    cats.forEach((cat,i)=>{
      if(i===cats.length-1) dist[cat.id]=left;
      else { const share=Math.floor((amount*(sliders[cat.id]??0))/100); dist[cat.id]=share; left-=share; }
    });
    setBalances(prev=>{
      const next={...prev};
      cats.forEach(c=>{ next[c.id]=(next[c.id]??0)+dist[c.id]; });
      return next;
    });
    setAllTxs(prev=>[{
      id:Date.now(), type:"plus", amount, dist,
      date:new Date().toISOString().slice(0,10), time:nowTime(),
    },...prev]);
    setModal(null);
  };

  const spend = ({cat,amount,note}) => {
    setBalances(prev=>({...prev,[cat.id]:(prev[cat.id]??0)-amount}));
    setAllTxs(prev=>[{
      id:Date.now(), type:"minus", cat, amount, note,
      date:new Date().toISOString().slice(0,10), time:nowTime(),
    },...prev]);
    setModal(null);
  };

  return (
    <div className="fu" style={{padding:"24px 20px 100px"}}>
      <p style={{color:C.muted,fontSize:12,textTransform:"capitalize",marginBottom:2}}>{todayStr()}</p>
      <h2 style={{fontSize:22,fontWeight:900,marginBottom:20}}>Сегодня</h2>

      {/* Общий баланс */}
      <div style={{
        borderRadius:24,padding:"24px 24px 20px",marginBottom:18,
        background:`linear-gradient(135deg, #0d2a1f 0%, ${C.surface} 100%)`,
        border:`1px solid ${total>=0 ? C.accent+"44":C.danger+"44"}`,
        boxShadow:`0 8px 40px ${total>=0 ? C.accent+"14":C.danger+"14"}`,
      }}>
        <p style={{color:C.muted,fontSize:12,marginBottom:6}}>Всего в кармане</p>
        <p style={{fontSize:46,fontWeight:900,letterSpacing:"-2px",fontFamily:"'JetBrains Mono',monospace",color:total>=0?C.accent:C.danger}}>
          {fmt(total)}
        </p>
        {total===0 && <p style={{color:C.muted,fontSize:13,marginTop:6}}>Нажми «+» чтобы добавить доход</p>}
      </div>

      {/* Кнопки */}
      <div style={{display:"flex",gap:14,marginBottom:20}}>
        {[
          {type:"minus",label:"Расход",sym:"−",bg:`linear-gradient(135deg,${C.danger},#cc003388)`,col:"#fff",glow:C.danger},
          {type:"plus", label:"Доход", sym:"+",bg:`linear-gradient(135deg,${C.accent},#0099ff)`,  col:C.bg,   glow:C.accent},
        ].map(btn=>(
          <button key={btn.type} onClick={()=>setModal(btn.type)} style={{
            flex:1,padding:"18px 0",borderRadius:20,fontWeight:900,
            background:btn.bg,color:btn.col,
            display:"flex",flexDirection:"column",alignItems:"center",gap:4,
            boxShadow:`0 6px 28px ${btn.glow}44`,transition:"transform .1s",
          }}
            onMouseDown={e=>e.currentTarget.style.transform="scale(.95)"}
            onMouseUp={e=>e.currentTarget.style.transform="scale(1)"}
            onTouchStart={e=>e.currentTarget.style.transform="scale(.95)"}
            onTouchEnd={e=>e.currentTarget.style.transform="scale(1)"}
          >
            <span style={{fontSize:32,lineHeight:1}}>{btn.sym}</span>
            <span style={{fontSize:12,fontWeight:700}}>{btn.label}</span>
          </button>
        ))}
      </div>

      {/* Балансы по категориям */}
      <div style={{background:C.surface,borderRadius:20,padding:18,marginBottom:16,border:`1px solid ${C.border}`}}>
        <h4 style={{fontWeight:800,fontSize:14,marginBottom:14,color:C.dim}}>По категориям</h4>
        <div style={{display:"flex",flexDirection:"column",gap:8}}>
          {cats.map(cat=>{
            const b=balances[cat.id]??0;
            return (
              <div key={cat.id} style={{
                display:"flex",alignItems:"center",justifyContent:"space-between",
                padding:"11px 14px",borderRadius:14,
                background:b<0?`${C.danger}14`:C.card,
                border:`1px solid ${b<0?C.danger+"33":C.border}`,
              }}>
                <div style={{display:"flex",alignItems:"center",gap:10}}>
                  <span style={{fontSize:20}}>{cat.icon}</span>
                  <div>
                    <p style={{fontWeight:700,fontSize:14}}>{cat.name}</p>
                    <p style={{color:C.muted,fontSize:11}}>{sliders[cat.id]??0}% от дохода</p>
                  </div>
                </div>
                <span style={{fontFamily:"'JetBrains Mono',monospace",fontWeight:700,fontSize:16,color:b>=0?cat.color:C.danger}}>
                  {fmt(b)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* История сегодня */}
      <div style={{background:C.surface,borderRadius:20,padding:18,border:`1px solid ${C.border}`}}>
        <h4 style={{fontWeight:800,fontSize:14,marginBottom:14,color:C.dim}}>Операции сегодня</h4>
        {todayTxs.length===0
          ? <p style={{color:C.muted,fontSize:14,textAlign:"center",padding:"16px 0"}}>Операций пока нет</p>
          : <TxList txs={todayTxs} cats={cats}/>
        }
      </div>

      {modal==="plus"  && <PlusModal  cats={cats} sliders={sliders} onClose={()=>setModal(null)} onConfirm={addIncome}/>}
      {modal==="minus" && <MinusModal cats={cats} balances={balances} onClose={()=>setModal(null)} onConfirm={spend}/>}
    </div>
  );
}

// ── Компонент записи в истории ─────────────────────────────────────────────────
function TxList({ txs, cats }) {
  return (
    <div style={{display:"flex",flexDirection:"column",gap:8}}>
      {txs.map(t=>(
        <div key={t.id} style={{
          padding:"12px 14px",background:C.card,borderRadius:14,
          border:`1px solid ${C.border}`,animation:"fadeUp .25s ease",
        }}>
          {t.type==="plus" ? (
            <div>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <span style={{fontSize:18}}>💰</span>
                  <span style={{fontWeight:700,fontSize:14}}>Доход распределён</span>
                </div>
                <div style={{textAlign:"right"}}>
                  <span style={{fontFamily:"'JetBrains Mono',monospace",fontWeight:700,fontSize:14,color:C.accent}}>+{fmt(t.amount)}</span>
                  <p style={{color:C.muted,fontSize:10}}>{t.time}</p>
                </div>
              </div>
              <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
                {cats.map(cat=>(
                  t.dist&&t.dist[cat.id]>0 && (
                    <span key={cat.id} style={{
                      fontSize:11,padding:"3px 8px",borderRadius:8,
                      background:`${cat.color}22`,color:cat.color,
                      fontWeight:700,fontFamily:"'JetBrains Mono',monospace",
                    }}>{cat.icon} +{fmt(t.dist[cat.id])}</span>
                  )
                ))}
              </div>
            </div>
          ) : (
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <span style={{fontSize:20}}>{t.cat?.icon}</span>
                <div>
                  <p style={{fontWeight:700,fontSize:14}}>{t.cat?.name}</p>
                  {t.note&&<p style={{color:C.muted,fontSize:11}}>{t.note}</p>}
                </div>
              </div>
              <div style={{textAlign:"right"}}>
                <p style={{fontFamily:"'JetBrains Mono',monospace",fontWeight:700,fontSize:14,color:C.danger}}>−{fmt(t.amount)}</p>
                <p style={{color:C.muted,fontSize:10}}>{t.time}</p>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

// ── Экран «История» ───────────────────────────────────────────────────────────
function HistoryScreen({ allTxs, cats, setAllTxs, balances, setBalances }) {
  const [filter, setFilter] = useState("all"); // all | plus | minus
  const [confirm, setConfirm] = useState(false);

  const filtered = allTxs.filter(t=> filter==="all" || t.type===filter);

  // Группировка по дате
  const grouped = filtered.reduce((acc, t) => {
    const key = t.date ?? "—";
    if (!acc[key]) acc[key] = [];
    acc[key].push(t);
    return acc;
  }, {});
  const days = Object.keys(grouped).sort((a,b)=>b.localeCompare(a));

  // Сводка
  const totalIn  = allTxs.filter(t=>t.type==="plus").reduce((s,t)=>s+t.amount,0);
  const totalOut = allTxs.filter(t=>t.type==="minus").reduce((s,t)=>s+t.amount,0);

  const clearAll = () => {
    setAllTxs([]);
    // сбрасываем балансы
    setBalances(prev=>{
      const fresh={};
      Object.keys(prev).forEach(k=>{fresh[k]=0;});
      return fresh;
    });
    setConfirm(false);
  };

  return (
    <div className="fu" style={{padding:"24px 20px 100px"}}>
      <h2 style={{fontSize:22,fontWeight:900,marginBottom:20}}>История</h2>

      {/* Сводка */}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:20}}>
        <div style={{background:C.surface,borderRadius:18,padding:16,border:`1px solid ${C.border}`}}>
          <p style={{color:C.muted,fontSize:12,marginBottom:4}}>Всего доходов</p>
          <p style={{fontFamily:"'JetBrains Mono',monospace",fontWeight:800,fontSize:18,color:C.accent}}>+{fmt(totalIn)}</p>
        </div>
        <div style={{background:C.surface,borderRadius:18,padding:16,border:`1px solid ${C.border}`}}>
          <p style={{color:C.muted,fontSize:12,marginBottom:4}}>Всего расходов</p>
          <p style={{fontFamily:"'JetBrains Mono',monospace",fontWeight:800,fontSize:18,color:C.danger}}>−{fmt(totalOut)}</p>
        </div>
      </div>

      {/* Фильтры */}
      <div style={{display:"flex",background:C.surface,borderRadius:14,padding:4,marginBottom:18,border:`1px solid ${C.border}`}}>
        {[{id:"all",label:"Все"},{id:"plus",label:"💰 Доходы"},{id:"minus",label:"💸 Расходы"}].map(f=>(
          <button key={f.id} onClick={()=>setFilter(f.id)} style={{
            flex:1,padding:"9px 4px",borderRadius:11,fontWeight:700,fontSize:13,
            background:filter===f.id ? C.accent:"none",
            color:filter===f.id ? C.bg:C.muted,transition:"all .2s",
          }}>{f.label}</button>
        ))}
      </div>

      {allTxs.length===0 ? (
        <div style={{textAlign:"center",padding:"48px 20px",color:C.muted}}>
          <p style={{fontSize:40,marginBottom:12}}>📋</p>
          <p style={{fontSize:15}}>История пока пуста</p>
        </div>
      ) : (
        days.map(day=>(
          <div key={day} style={{marginBottom:20}}>
            <p style={{
              fontSize:12,fontWeight:700,color:C.dim,
              textTransform:"uppercase",letterSpacing:".5px",
              marginBottom:10,
            }}>{dateLabel(day)}</p>
            <TxList txs={grouped[day]} cats={cats}/>
          </div>
        ))
      )}

      {allTxs.length>0 && (
        <div style={{marginTop:24}}>
          {!confirm ? (
            <button onClick={()=>setConfirm(true)} style={{
              width:"100%",padding:14,borderRadius:14,fontWeight:700,fontSize:14,
              background:"transparent",color:C.muted,
              border:`1.5px solid ${C.border}`,
            }}>🗑 Очистить всю историю</button>
          ) : (
            <div style={{
              background:`${C.danger}14`,borderRadius:16,padding:18,
              border:`1.5px solid ${C.danger}44`,
            }}>
              <p style={{fontWeight:700,fontSize:14,marginBottom:12,color:C.text}}>
                Удалить всю историю и сбросить балансы?
              </p>
              <div style={{display:"flex",gap:10}}>
                <button onClick={()=>setConfirm(false)} style={{
                  flex:1,padding:12,borderRadius:12,fontWeight:700,
                  background:C.card,color:C.dim,border:`1px solid ${C.border}`,
                }}>Отмена</button>
                <button onClick={clearAll} style={{
                  flex:1,padding:12,borderRadius:12,fontWeight:700,
                  background:C.danger,color:"#fff",
                }}>Да, удалить</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Настройка категорий ───────────────────────────────────────────────────────
function SetupScreen({ cats, setCats, sliders, setSliders }) {
  const [newName, setNewName] = useState("");
  const [newIcon, setNewIcon] = useState("🎯");
  const [showPicker, setShowPicker] = useState(false);
  const [saved, setSaved] = useState(false);

  const total = Object.values(sliders).reduce((s,v)=>s+v,0);

  const updateSlider = (id, val) => {
    val = Math.max(0,Math.min(100,val));
    const others = Object.keys(sliders).filter(k=>k!==id);
    const rem = 100-val;
    const sumOthers = others.reduce((s,k)=>s+sliders[k],0);
    const upd = {[id]:val};
    if(sumOthers>0){
      let left=rem;
      others.forEach((k,i)=>{
        if(i===others.length-1) upd[k]=left;
        else{ const s=Math.round((sliders[k]/sumOthers)*rem); upd[k]=s; left-=s; }
      });
    } else { const p=Math.floor(rem/others.length); others.forEach(k=>{upd[k]=p;}); }
    setSliders(prev=>({...prev,...upd}));
  };

  const addCat = () => {
    if(!newName.trim()) return;
    const id="c_"+Date.now();
    const colors=[C.accent,C.blue,C.warn,C.purple,"#ff8fab","#a8e6cf","#ffd93d"];
    setCats(prev=>[...prev,{id,icon:newIcon,name:newName.trim(),color:colors[cats.length%colors.length],custom:true}]);
    setSliders(prev=>{
      const keys=Object.keys(prev);
      const per=Math.floor(100/(keys.length+1));
      const ns={}; keys.forEach(k=>{ns[k]=per;}); ns[id]=100-per*keys.length;
      return ns;
    });
    setNewName(""); setNewIcon("🎯"); setShowPicker(false);
  };

  const removeCat = (id) => {
    if(cats.length<=1) return;
    setCats(prev=>prev.filter(c=>c.id!==id));
    setSliders(prev=>{
      const next={...prev}; delete next[id];
      const keys=Object.keys(next);
      const sum=keys.reduce((s,k)=>s+next[k],0);
      if(sum>0){const f=100/sum; keys.forEach(k=>{next[k]=Math.round(next[k]*f);});}
      return next;
    });
  };

  return (
    <div className="fu" style={{padding:"24px 20px 100px"}}>
      <h2 style={{fontSize:22,fontWeight:900,marginBottom:4}}>Категории</h2>
      <p style={{color:C.muted,fontSize:13,marginBottom:16}}>
        Настрой % — при вводе дохода система сама разделит по ним
      </p>

      <div style={{
        background:`${C.accent}14`,border:`1px solid ${C.accent}33`,
        borderRadius:14,padding:"12px 16px",marginBottom:18,fontSize:13,
      }}>
        <span style={{color:C.accent,fontWeight:700}}>Пример: </span>
        <span style={{color:C.dim}}>ввела 1200 ₽ → на продукты 10% = 120 ₽, транспорт 5% = 60 ₽...</span>
      </div>

      <div style={{
        textAlign:"center",marginBottom:14,padding:"10px 20px",
        borderRadius:12,
        background:total===100?`${C.accent}18`:`${C.danger}18`,
        border:`1px solid ${total===100?C.accent+"44":C.danger+"44"}`,
        color:total===100?C.accent:C.danger,fontWeight:800,fontSize:14,
      }}>
        {total===100 ? "✓ 100% распределено" : `Итого: ${total}% — нужно ровно 100%`}
      </div>

      {cats.map((cat,i)=>{
        const pct=sliders[cat.id]??0;
        return (
          <div key={cat.id} className="fu" style={{
            background:C.surface,borderRadius:18,padding:"16px 18px",
            marginBottom:10,border:`1px solid ${C.border}`,animationDelay:`${i*.04}s`,
          }}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <span style={{fontSize:22}}>{cat.icon}</span>
                <span style={{fontWeight:700,fontSize:15}}>{cat.name}</span>
              </div>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <span style={{fontFamily:"'JetBrains Mono',monospace",fontWeight:700,fontSize:20,color:cat.color}}>{pct}%</span>
                {cat.custom && (
                  <button onClick={()=>removeCat(cat.id)} style={{
                    background:`${C.danger}22`,color:C.danger,
                    borderRadius:8,padding:"3px 8px",fontSize:13,fontWeight:700,
                  }}>✕</button>
                )}
              </div>
            </div>
            <input type="range" min={0} max={100} value={pct}
              onChange={e=>updateSlider(cat.id,+e.target.value)}
              style={{background:`linear-gradient(to right, ${cat.color} ${pct}%, ${C.border} ${pct}%)`}}/>
          </div>
        );
      })}

      {/* Добавить свою */}
      <div style={{background:C.surface,borderRadius:18,padding:18,border:`1.5px dashed ${C.border}`,marginBottom:14}}>
        <p style={{fontWeight:700,fontSize:14,marginBottom:12,color:C.dim}}>+ Своя категория</p>
        <div style={{display:"flex",gap:10,marginBottom:10}}>
          <button onClick={()=>setShowPicker(!showPicker)} style={{
            background:C.card,borderRadius:12,padding:"10px 14px",fontSize:22,
            border:`1.5px solid ${C.border}`,flexShrink:0,
          }}>{newIcon}</button>
          <input placeholder="Название" value={newName}
            onChange={e=>setNewName(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&addCat()}/>
        </div>
        {showPicker && (
          <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:12,padding:14,background:C.card,borderRadius:14}}>
            {CAT_ICONS.map(ico=>(
              <button key={ico} onClick={()=>{setNewIcon(ico);setShowPicker(false);}} style={{
                fontSize:22,background:newIcon===ico?C.accent+"33":"none",
                borderRadius:8,padding:"4px 6px",
                border:`1px solid ${newIcon===ico?C.accent:"transparent"}`,
              }}>{ico}</button>
            ))}
          </div>
        )}
        <button onClick={addCat} disabled={!newName.trim()} style={{
          width:"100%",padding:12,borderRadius:12,fontWeight:700,fontSize:14,
          background:newName.trim()?C.card:"transparent",
          color:newName.trim()?C.accent:C.muted,
          border:`1.5px solid ${newName.trim()?C.accent:C.border}`,transition:"all .2s",
        }}>Добавить</button>
      </div>

      <button onClick={()=>{if(total===100){setSaved(true);setTimeout(()=>setSaved(false),2000);}}}
        disabled={total!==100} style={{
          width:"100%",padding:16,borderRadius:16,fontWeight:800,fontSize:16,
          background:total===100?`linear-gradient(135deg,${C.accent},#0099ff)`:C.border,
          color:total===100?C.bg:C.muted,
          boxShadow:total===100?`0 4px 24px ${C.accent}44`:"none",transition:"all .2s",
        }}>
        {saved?"✓ Сохранено!":total===100?"Сохранить":`Нужно ещё ${100-total}%`}
      </button>
    </div>
  );
}

// ── Обратная связь ────────────────────────────────────────────────────────────
function FeedbackScreen() {
  const [type, setType] = useState("bug");
  const [text, setText] = useState("");
  const [done, setDone] = useState(false);

  if(done) return (
    <div className="fu" style={{minHeight:"60vh",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:32}}>
      <div style={{fontSize:56,marginBottom:14}}>✅</div>
      <h3 style={{fontWeight:900,marginBottom:8}}>Отправлено!</h3>
      <p style={{color:C.muted,textAlign:"center",marginBottom:24}}>Спасибо, читаем каждое сообщение.</p>
      <button onClick={()=>setDone(false)} style={{padding:"12px 28px",borderRadius:14,fontWeight:700,background:C.accent,color:C.bg}}>Отправить ещё</button>
    </div>
  );

  return (
    <div className="fu" style={{padding:"24px 20px 100px"}}>
      <h2 style={{fontSize:22,fontWeight:900,marginBottom:4}}>Обратная связь</h2>
      <p style={{color:C.muted,fontSize:13,marginBottom:22}}>Помоги сделать SmartBudget лучше</p>
      <div style={{background:C.surface,borderRadius:18,padding:18,border:`1px solid ${C.border}`,marginBottom:14}}>
        <p style={{fontSize:13,color:C.muted,marginBottom:10}}>Тип</p>
        <div style={{display:"flex",gap:10}}>
          {[{id:"bug",label:"🔴 Баг"},{id:"idea",label:"🟢 Идея"}].map(t=>(
            <button key={t.id} onClick={()=>setType(t.id)} style={{
              flex:1,padding:"11px 8px",borderRadius:12,fontWeight:700,fontSize:13,
              background:type===t.id?C.card:"transparent",
              color:type===t.id?C.text:C.muted,
              border:`2px solid ${type===t.id?C.accent:C.border}`,transition:"all .2s",
            }}>{t.label}</button>
          ))}
        </div>
      </div>
      <div style={{background:C.surface,borderRadius:18,padding:18,border:`1px solid ${C.border}`,marginBottom:18}}>
        <p style={{fontSize:13,color:C.muted,marginBottom:10}}>Сообщение</p>
        <textarea value={text} onChange={e=>setText(e.target.value)} rows={5}
          placeholder="Опиши подробно..." style={{resize:"vertical",minHeight:110}}/>
      </div>
      <button onClick={()=>text.trim()&&setDone(true)} disabled={!text.trim()} style={{
        width:"100%",padding:16,borderRadius:16,fontWeight:800,fontSize:16,
        background:text.trim()?`linear-gradient(135deg,${C.accent},#0099ff)`:C.border,
        color:text.trim()?C.bg:C.muted,transition:"all .2s",
      }}>Отправить →</button>
    </div>
  );
}

// ── Root ──────────────────────────────────────────────────────────────────────
export default function App() {
  const [screen,  setScreen]  = useState("today");

  const [cats, setCats] = useLS("sb_cats", DEFAULT_CATS);

  const [sliders, setSliders] = useLS("sb_sliders", () => {
    const init={};
    const per=Math.floor(100/DEFAULT_CATS.length);
    DEFAULT_CATS.forEach(c=>{init[c.id]=per;});
    const sum=Object.values(init).reduce((s,v)=>s+v,0);
    if(sum<100) init[DEFAULT_CATS[DEFAULT_CATS.length-1].id]+=100-sum;
    return init;
  });

  const [balances, setBalances] = useLS("sb_balances", () => {
    const init={};
    DEFAULT_CATS.forEach(c=>{init[c.id]=0;});
    return init;
  });

  const [allTxs, setAllTxs] = useLS("sb_txs", []);

  // Синхронизировать новые категории в balances
  useEffect(()=>{
    setBalances(prev=>{
      let changed=false;
      const next={...prev};
      cats.forEach(c=>{if(!(c.id in next)){next[c.id]=0;changed=true;}});
      return changed?next:prev;
    });
  },[cats]);

  return (
    <>
      <GS/>
      <div style={{maxWidth:480,margin:"0 auto",minHeight:"100vh"}}>
        {screen==="today"    && <TodayScreen   cats={cats} sliders={sliders} balances={balances} setBalances={setBalances} allTxs={allTxs} setAllTxs={setAllTxs}/>}
        {screen==="history"  && <HistoryScreen allTxs={allTxs} cats={cats} setAllTxs={setAllTxs} balances={balances} setBalances={setBalances}/>}
        {screen==="setup"    && <SetupScreen   cats={cats} setCats={setCats} sliders={sliders} setSliders={setSliders}/>}
        {screen==="feedback" && <FeedbackScreen/>}
        <Nav screen={screen} go={setScreen}/>
      </div>
    </>
  );
}
