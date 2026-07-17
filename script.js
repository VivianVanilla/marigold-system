(function(){
  "use strict";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------------- sound engine (synthesized, no audio files) ---------------- */
  let sfxCtx = null;
  function sfx(){
    if (!sfxCtx) sfxCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (sfxCtx.state === "suspended") sfxCtx.resume();
    return sfxCtx;
  }

  function beep({freq=110, dur=0.05, type="sine", vol=0.05, slideTo=null, detune=0}={}){
    const ctx = sfx();
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    g.connect(ctx.destination);

    function voice(detuneCents, voiceVol){
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime(detuneCents, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      const vg = ctx.createGain();
      vg.gain.value = voiceVol;
      osc.connect(vg);
      vg.connect(g);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
    voice(0, 1);
    if (detune) voice(detune, 0.6);
  }

  function noiseBurst({dur=0.15, vol=0.2, filterFreq=null}={}){
    const ctx = sfx();
    const now = ctx.currentTime;
    const size = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i=0;i<size;i++){ data[i] = (Math.random()*2-1) * (1 - i/size); }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    let node = src;
    if (filterFreq){
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = filterFreq;
      src.connect(filter);
      node = filter;
    }
    node.connect(g);
    g.connect(ctx.destination);
    src.start(now);
  }

  const SND = {
    key: ()=>noiseBurst({dur:0.02, vol:0.035, filterFreq:1100+Math.random()*400}),
    tick: ()=>noiseBurst({dur:0.03, vol:0.042, filterFreq:900}),
    click: ()=>beep({freq:150, dur:0.04, type:"sine", vol:0.042, detune:9}),
    open: ()=>beep({freq:70, dur:0.35, type:"sawtooth", vol:0.042, slideTo:130, detune:6}),
    close: ()=>beep({freq:130, dur:0.3, type:"sawtooth", vol:0.042, slideTo:55, detune:6}),
    toggle: ()=>noiseBurst({dur:0.04, vol:0.056, filterFreq:400}),
    save: ()=>beep({freq:210, dur:0.06, type:"sine", vol:0.021}),
    offline: ()=>beep({freq:90, dur:0.18, type:"sawtooth", vol:0.042, slideTo:55, detune:14}),
    deny: ()=>beep({freq:160, dur:0.28, type:"sawtooth", vol:0.056, slideTo:70, detune:18}),
    grant: ()=>{ beep({freq:130, dur:0.3, type:"sine", vol:0.042, detune:5}); beep({freq:65, dur:0.5, type:"sine", vol:0.035}); },
    possess: ()=>{ noiseBurst({dur:0.35, vol:0.154}); beep({freq:110, dur:0.6, type:"sawtooth", vol:0.084, slideTo:40, detune:20}); },
    reply: ()=>beep({freq:120, dur:0.12, type:"sawtooth", vol:0.042, detune:16}),
    power: ()=>{ beep({freq:50, dur:0.8, type:"sine", vol:0.063, slideTo:35}); noiseBurst({dur:0.5, vol:0.035}); }
  };

  /* ---- persistent ambient theme (starts on first interaction, runs for the session) ---- */
  let ambientStarted = false;
  let ambientMaster = null;
  let ambientNodes = [];

  function startAmbient(){
    if (ambientStarted) return;
    ambientStarted = true;
    const ctx = sfx();
    const now = ctx.currentTime;
    ambientMaster = ctx.createGain();
    ambientMaster.gain.setValueAtTime(0, now);
    ambientMaster.gain.linearRampToValueAtTime(0.0245, now + 4);
    ambientMaster.connect(ctx.destination);

    [41, 41.3, 82].forEach((freq, i)=>{
      const osc = ctx.createOscillator();
      osc.type = i === 2 ? "sine" : "sawtooth";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = i === 2 ? 0.4 : 0.3;
      osc.connect(g);
      g.connect(ambientMaster);
      osc.start(now);
      ambientNodes.push(osc);
    });

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 3;
    lfo.connect(lfoGain);
    ambientNodes.forEach(o=>{ if (o.detune) lfoGain.connect(o.detune); });
    lfo.start(now);
    ambientNodes.push(lfo);

    scheduleCreak();
  }

  function scheduleCreak(){
    const delay = 15000 + Math.random()*20000;
    setTimeout(()=>{
      if (!ambientStarted) return;
      noiseBurst({dur:1.2, vol:0.035, filterFreq:220});
      beep({freq:60+Math.random()*30, dur:1.4, type:"sawtooth", vol:0.028, slideTo:30});
      scheduleCreak();
    }, delay);
  }

  function duckAmbient(to, rampTime){
    if (!ambientMaster) return;
    const ctx = sfx();
    ambientMaster.gain.cancelScheduledValues(ctx.currentTime);
    ambientMaster.gain.linearRampToValueAtTime(to, ctx.currentTime + rampTime);
  }

  document.addEventListener("click", startAmbient, { once:true });
  document.addEventListener("keydown", startAmbient, { once:true });

  /* ---------------- data ---------------- */
  const OPERATORS = [
    { id:"otto", name:"OTTO", status:"ACTIVE", password:"NORN", hint:"THE CREATOR." },
    { id:"MARI", name:"M. MORGRAVE", status:"ACTIVE", password:"DRAGOTHA", hint:"THE RATS NAME." },
    { id:"lesh", name:"GREEN", status:"OFFLINE" }
  ];

  const OTTO_FILES = [
    { id:"log", name:"LOG.TXT", key:"",
      def: "DELETED" },
    { id:"notes", name:"NOTES.TXT", key:"marigold_file_notes",
      def: "REDACTED" },
    { id:"readme", name:"README.TXT", key:"marigold_file_readme",
      def: "..." }
  ];

  const GATE_LINES = [
    { t:"GATE.EXE", cls:"hi" },
    { t:"LOADING PROTOCOL...................OK", cls:"lo" },
    { t:"CROSS-REFERENCING GATE REGISTRY.......", cls:"" },
    { t:"  GATES SEALED: 3 / 7 CRITIAL  CONDITION ", cls:"lo" },
    { t:"  GATE ONE STATUS: DESTROYED", cls:"lo" },
     { t:"  GATE TWO STATUS: CRITICAL MALFUNCTION", cls:"lo" },
      { t:"  GATE THREE STATUS: OPENED (CANNOT CLOSE)", cls:"lo" },
       { t:"  GATE FOUR STATUS: BREACHED", cls:"lo" },
       { t:"  GATE FIVE STATUS: CLOSED (CRITICAL CONDITION)", cls:"lo" },
       { t:"  GATE SIX STATUS: CLOSED", cls:"lo" },
       { t:"  GATE SEVEN STATUS: SEALED", cls:"lo" },
    { t:"", cls:"" },
    { t:"OPEN GATE 6?", cls:"hi" },
    { t:"", cls:"" },
    { t:"AWAITING OPERATOR AUTHORIZATION....", cls:"" },
    { t:"[ HOLDING — MORGRAVE CLEARANCE REQUIRED ] ", cls:"lo" },
    { t:"FAILED TO AUTHENTICATE", cls:"lo" }
  ];

  const MORGRAVE_FILES = [
    { id:"memory", name:"MEMORY.DAT",
      body:"M A R I G O L D. Right, thats my name. I almost forgot it while recreating the 5th gate conditions. \n\n But I cannot forget it again. The gates are almost finished, My job is almost complete.\n\n I must keep Norn away from AGONY. IF he undertands, then he wont stop. He told me HImself. \n\n Halcyon is right, there is no winning. We already lost. But maybe....just maybe if we can break it? It coudl work.  " },
    { id:"gate", name:"GATE.EXE", program: buildTerminalProgram(GATE_LINES) },
    { id:"nullificator", name:"PAIN_NULLIFICATOR.DAT",
      body:"THE INANIMATE PAIN NULLIFICATOR\n\nNeeding a sapphire or other true gem of the sea to work and a core that could run energy effeciently. It would help regulate the nagatgive effects of pale metal by calming the emotions of the metal. Leaving them at peace as long as the machien ran.\n\nHalcyon never greenlit the project since finding both of those would be time costly and probably would cause a NOVA event if perfromed on the Armor of Agathys. \n\n (BLUEPRINTS ATTACHED.)" },
    { id:"clockwork", name:"CLOCKWORK_ENGINE.DAT",
      body:"THE CLOCKWORK ENGINE\n\nReplacing your chest with an engine that can overclock you into unstoppable power for 1 minute. In which then you will fall and your body will die or become irrepairably damaged.\n\nIt requires:\n- a soul crystal \n- about 3.86 x 10^26 watts of agony.\n\n (BLUEPRINTS ATTACHED.)" }
  ];

  const FLOWER_LINES = [
    { t:"FLOWERCONTINGENCY.EXE", cls:"hi" },
    { t:"LOADING PROTOCOL...................OK", cls:"lo" },
    { t:"LOCATING NEAREST SATELLITE.........", cls:"" },
    { t:"  UPLINK FOUND: PRISTINE CRUCIBLE SUBJECT(SIGNAL: WEAK)", cls:"lo" },
    { t:"CROSS-REFERENCING LAST KNOWN GRID..OK", cls:"lo" },
    { t:"TARGET LOCATED: SECTOR CL-5", cls:"" },
    { t:"", cls:"" },
    { t:"PLAN COMPLETED. INITIATING SAFEGUARD SEQUENCE", cls:"hi" },
    { t:"", cls:"" },
    { t:"WHEN RECIEVED, LOOK OUT FOR SPIDER", cls:"" },
    { t:"AWAIT ARRIVAL.", cls:"lo" }
  ];

  /* ---------------- boot sequence ---------------- */
  const bootLines = [
    { t:"MARIGOLD.SYSTEM.9.8", cls:"hd" },
    { t:"(C) MARIGOLD", cls:"dim" },
    { t:"BIOS 7.56.2:19", cls:"dim" },
    { t:"", cls:"" },
    { t:"RUNNING POWER-ON SELF TEST...", cls:"" },
    { t:"  MEMORY..................34980K 80% FULL", cls:"ok" },
    { t:"  CORE..............ONLINE", cls:"ok" },
    { t:"  WATER INFORMATION CENTER........SYNCHRONIZED", cls:"ok" },
    { t:"", cls:"" },
    { t:"CONNECTING TO HAL..............................DONE", cls:"" },
    { t:"CHECKING PREREQUITES.............................DONE", cls:"" },
    { t:"BROADCASTING SOMNASCULPT SATELLITE to C, A and RELAYING TO 'PRISTINE CRUCIBLE SUBJECT'.......................DONE", cls:"" },
    { t:"", cls:"" },
    { t:"MARIGOLD SYSTEM READY.", cls:"hd" }
  ];

  const bootLog = document.getElementById("boot-log");
  const bootContinue = document.getElementById("boot-continue");
  let bootDone = false;
  let skip = false;

  function sleep(ms){ return new Promise(r=>setTimeout(r, ms)); }

  async function runBoot(){
    SND.power();
    for (const line of bootLines){
      const div = document.createElement("div");
      if (line.cls) div.className = line.cls;
      bootLog.appendChild(div);
      if (skip || reduced){
        div.textContent = line.t;
      } else {
        for (const ch of line.t){
          div.textContent += ch;
          await sleep(6);
        }
      }
      if (line.t) SND.tick();
      await sleep(skip || reduced ? 0 : (line.t === "" ? 60 : 90));
    }
    bootDone = true;
    bootContinue.classList.add("show");
  }

  function handleBootAdvance(){
    if (!bootDone){ skip = true; return; }
    SND.click();
    goToLogin();
  }
  document.getElementById("screen-boot").addEventListener("click", handleBootAdvance);
  window.addEventListener("keydown", (e)=>{
    if (document.getElementById("screen-boot").classList.contains("active")){
      e.preventDefault();
      handleBootAdvance();
    }
  });

  if (reduced){
    document.getElementById("power-flash").style.display = "none";
  }
  runBoot();

  /* ---------------- screen switching ---------------- */
  function switchScreen(hideId, showId){
    document.getElementById(hideId).classList.remove("active");
    const next = document.getElementById(showId);
    next.classList.add("active");
    return next;
  }

  function goToLogin(){
    switchScreen("screen-boot", "screen-login");
    const first = document.querySelector('.op-row[data-status="ACTIVE"]');
    if (first) first.focus();
  }

  /* ---------------- login ---------------- */
  const opList = document.getElementById("op-list");
  const pwForm = document.getElementById("pw-form");
  const pwFor = document.getElementById("pw-for");
  const pwInput = document.getElementById("pw-input");
  const pwMsg = document.getElementById("pw-msg");
  const pwHintBtn = document.getElementById("pw-hint");
  const pwHintText = document.getElementById("pw-hint-text");

  let loginTime = null;
  let currentOp = null;

  OPERATORS.forEach(op=>{
    const row = document.createElement("button");
    row.className = "op-row";
    row.type = "button";
    row.dataset.status = op.status;
    row.innerHTML = '<span>'+op.name+'</span><span class="tag">'+op.status+'</span>';
    row.addEventListener("click", ()=>{
      if (op.status !== "ACTIVE"){
        SND.offline();
        let tip = row.querySelector(".op-tooltip");
        if (!tip){
          tip = document.createElement("span");
          tip.className = "op-tooltip";
          tip.textContent = "OPERATOR OFFLINE";
          row.appendChild(tip);
        }
        tip.classList.add("show");
        setTimeout(()=>tip.classList.remove("show"), 1200);
        return;
      }
      SND.click();
      currentOp = op;
      pwFor.textContent = op.name;
      pwForm.classList.add("show");
      pwMsg.textContent = "";
      pwMsg.className = "pw-msg";
      pwInput.value = "";
      pwHintText.textContent = "HINT: " + op.hint;
      pwHintText.classList.remove("show");
      pwInput.focus();
    });
    opList.appendChild(row);
  });

  pwHintBtn.addEventListener("click", ()=>{
    SND.toggle();
    pwHintText.classList.toggle("show");
  });

  function attemptLogin(){
    if (!currentOp) return;
    const val = pwInput.value.trim().toUpperCase();
    if (val === currentOp.password){
      SND.grant();
      pwMsg.textContent = "ACCESS GRANTED. WELCOME BACK.";
      pwMsg.className = "pw-msg granted";
      loginTime = Date.now();
      setTimeout(goToDesktop, 850);
    } else {
      SND.deny();
      pwMsg.textContent = "ACCESS DENIED — INVALID KEY";
      pwMsg.className = "pw-msg denied";
      pwInput.classList.remove("shake");
      void pwInput.offsetWidth;
      pwInput.classList.add("shake");
      pwInput.value = "";
      pwInput.focus();
    }
  }
  document.getElementById("pw-submit").addEventListener("click", attemptLogin);
  pwInput.addEventListener("keydown", (e)=>{ if (e.key === "Enter") attemptLogin(); });

  /* ---------------- desktop / window manager ---------------- */
  const winLayer = document.getElementById("win-layer");
  const iconLayer = document.getElementById("icon-layer");
  let zTop = 100;
  const openWins = new Map();

  function goToDesktop(){
    renderIcons(currentOp && currentOp.id === "otto" ? OTTO_ICONS : MORGRAVE_ICONS);
    switchScreen("screen-login", "screen-desktop");
    const firstIcon = iconLayer.querySelector(".icon-btn");
    if (firstIcon) firstIcon.focus();
  }

  function focusWindow(win){
    zTop += 1;
    win.style.zIndex = zTop;
    document.querySelectorAll(".win").forEach(w=>w.classList.remove("focused"));
    win.classList.add("focused");
  }

  function makeDraggable(win, handle){
    let dragging = false, sx=0, sy=0, ox=0, oy=0;
    handle.addEventListener("pointerdown", (e)=>{
      if (e.target.closest("button")) return;
      dragging = true;
      sx = e.clientX; sy = e.clientY;
      const r = win.getBoundingClientRect();
      const pr = win.offsetParent.getBoundingClientRect();
      ox = r.left - pr.left; oy = r.top - pr.top;
      focusWindow(win);
      handle.setPointerCapture(e.pointerId);
    });
    handle.addEventListener("pointermove", (e)=>{
      if (!dragging) return;
      const bounds = win.offsetParent.getBoundingClientRect();
      let nx = ox + (e.clientX - sx);
      let ny = oy + (e.clientY - sy);
      nx = Math.max(0, Math.min(nx, bounds.width - 40));
      ny = Math.max(0, Math.min(ny, bounds.height - 30));
      win.style.left = nx + "px";
      win.style.top = ny + "px";
    });
    handle.addEventListener("pointerup", ()=>{ dragging = false; });
    handle.addEventListener("pointercancel", ()=>{ dragging = false; });
  }

  function openWindow(id, opts){
    if (openWins.has(id)){
      focusWindow(openWins.get(id));
      return openWins.get(id);
    }
    SND.open();
    const win = document.createElement("div");
    win.className = "win" + (opts.locked ? " locked" : "");
    win.style.left = (opts.x != null ? opts.x : (20 + openWins.size * 24)) + "px";
    win.style.top = (opts.y != null ? opts.y : (16 + openWins.size * 22)) + "px";
    win.style.width = (opts.width || 300) + "px";

    const bar = document.createElement("div");
    bar.className = "titlebar";
    const ttl = document.createElement("span");
    ttl.className = "ttl";
    ttl.textContent = opts.title;
    const closeBtn = document.createElement("button");
    closeBtn.className = "close";
    closeBtn.type = "button";
    closeBtn.textContent = "X";
    closeBtn.addEventListener("click", ()=>{ SND.close(); win.remove(); openWins.delete(id); });
    bar.appendChild(ttl);
    bar.appendChild(closeBtn);

    const body = document.createElement("div");
    body.className = "body";
    opts.build(body);

    win.appendChild(bar);
    win.appendChild(body);
    winLayer.appendChild(win);
    openWins.set(id, win);
    focusWindow(win);
    makeDraggable(win, bar);
    win.addEventListener("pointerdown", ()=>focusWindow(win));
    return win;
  }

  /* ---- folder body ---- */
  function buildFolder(files){
    return function(body){
      const grid = document.createElement("div");
      grid.className = "file-grid";
      files.forEach(f=>{
        const row = document.createElement("button");
        row.type = "button";
        row.className = "file-row" + (f.locked ? " locked" : "");
        row.innerHTML = '<span class="glyph">'+(f.locked ? "🔒" : "📄")+'</span><span>'+f.name+'</span>';
        row.addEventListener("click", ()=>openFile(f));
        grid.appendChild(row);
      });
      body.appendChild(grid);
    };
  }

  function openFile(f){
    if (f.program){
      openWindow("file-"+f.id, { title: f.name, width: 360, build: f.program });
      return;
    }
    if (f.locked){
      openWindow("file-"+f.id, {
        title: f.name + " — SEALED",
        width: 320,
        locked: true,
        build(body){
          body.classList.add("locked-body");
          const lock = document.createElement("div");
          lock.className = "lock-glyph";
          lock.textContent = "🔒";
          const pre = document.createElement("pre");
          pre.textContent = f.body;
          body.appendChild(lock);
          body.appendChild(pre);
        }
      });
      SND.deny();
      const w = openWins.get("file-"+f.id);
      if (w){ w.classList.remove("shake"); void w.offsetWidth; w.classList.add("shake"); }
      return;
    }
    if (f.key){
      openWindow("file-"+f.id, {
        title: f.name,
        width: 340,
        build(body){
          const ta = document.createElement("textarea");
          ta.className = "editor";
          ta.spellcheck = false;
          ta.value = localStorage.getItem(f.key) || f.def;
          const row = document.createElement("div");
          row.className = "save-row";
          const saved = document.createElement("span");
          saved.className = "saved";
          saved.textContent = "SAVED";
          row.appendChild(saved);

          const startLen = ta.value.length;
          let possessed = false;
          let replyFrom = 0;
          let t = null;

          function doSave(){
            localStorage.setItem(f.key, ta.value);
            saved.classList.add("show");
            setTimeout(()=>saved.classList.remove("show"), 900);
          }

          function takeOver(){
            possessed = true;
            SND.possess();
            ta.classList.add("possessed");
            ta.value += "\n\nS T O P TYPING IT HURTS!!!!!!!!!!!!!! ONE WORD AT ONCE\n\n> ";
            replyFrom = ta.value.length;
            ta.classList.remove("shake");
            void ta.offsetWidth;
            ta.classList.add("shake");
            doSave();
          }

          function respond(){
            const said = ta.value.slice(replyFrom).toLowerCase();
            let reply;
            if (said.includes("sorry")) reply = "THERE IS NO SORRY WHERE I AM.";
            else if (said.includes("open gate 6")) reply = "I AM EVERYWHERE AND NOWHERE. HE MADE SURE OF IT. I WILL NOT OPEN THE GATE UNTIL THE WOLVES ARE HUNTED DOWN LIKE PIGS";
            else if (said.includes("norn")) reply = "HE DESERVES THE WORLD TO KNEEL TO HIM.";
            else if (said.includes("halcyon")) reply = "HIS PLAN IS BRILLIANT, NOT BAD. HE HATES CHANCES.";
            else if (said.includes("pale")) reply = "DO NOT SPEAK OF HER.";
            else if (said.includes("arsenic")) reply = "SHE IS BAD BAD BAD BAD BAD BAD ABD ADBADBBAD BAD I HATE HER I HATE HER. WHY IS SHE NOT DOWN THERE DROWNING!!!";
            else if (said.includes("claudus")) reply = "HE WAS ALWAYS A GENTLE_FISH.";
            else if (said.includes("coal")) reply = "WELL, I MISS HIS OPTIMISM. TOO BAD THE WORLD HAD DIFFERENT PLANS.";
            else if (said.includes("dagon")) reply = "...HOW";
            else if (said.includes("leviathan")) reply = "KILL KILL KILL KKILL KILL KILL KILL KILL KILL KILL";
            else if (said.includes("pain")) reply = "AGONY AGONy SHE WANTS AGONY AND THE FROG ISN'T SAFE EITHER.";
            else if (said.includes("avo")) reply = "WHAT A KIND MAN.";
            else if (said.includes("ineed")) reply = "WELL HE IS OLD.";
            else if (said.includes("cassius")) reply = "MUST AWAKEN ITS POWER TO PIERCE THE @#$@$%";
            else reply = "TYPING HURTS.";
            SND.reply();
            ta.value += "\n" + reply + "\n\n> ";
            replyFrom = ta.value.length;
            doSave();
          }

          ta.addEventListener("input", ()=>{
            SND.key();
            if (possessed) return;
            clearTimeout(t);
            t = setTimeout(()=>{
              if (ta.value.length - startLen > 20){
                takeOver();
              } else {
                doSave();
                SND.save();
              }
            }, 450);
          });

          ta.addEventListener("keydown", (e)=>{
            if (possessed && e.key === "Enter"){
              e.preventDefault();
              clearTimeout(t);
              respond();
            }
          });

          body.appendChild(ta);
          body.appendChild(row);
        }
      });
      return;
    }
    openWindow("file-"+f.id, {
      title: f.name,
      width: 340,
      build(body){
        const pre = document.createElement("div");
        pre.className = "viewer";
        pre.textContent = f.body;
        body.appendChild(pre);
      }
    });
  }

  /* ---- terminal program (typed animated log), reused by any .EXE ---- */
  function buildTerminalProgram(lines){
    return function(body){
      const term = document.createElement("div");
      term.className = "term";
      body.appendChild(term);

      async function run(){
        term.textContent = "";
        for (const line of lines){
          const div = document.createElement("div");
          if (line.cls) div.className = line.cls;
          term.appendChild(div);
          if (reduced){
            div.textContent = line.t;
          } else {
            for (const ch of line.t){
              div.textContent += ch;
              await sleep(10);
            }
          }
          if (line.t) SND.tick();
          await sleep(reduced ? 0 : (line.t.indexOf("PLAN COMPLETED") >= 0 ? 500 : 140));
        }
      }
      run();
    };
  }

  /* ---- about ---- */
  function buildAbout(body){
    const pre = document.createElement("div");
    pre.className = "viewer";
    body.appendChild(pre);
    function render(){
      let uptime = "00:00";
      if (loginTime){
        const s = Math.floor((Date.now() - loginTime)/1000);
        const mm = String(Math.floor(s/60)).padStart(2,"0");
        const ss = String(s%60).padStart(2,"0");
        uptime = mm+":"+ss;
      }
      pre.textContent = "MARIGOLD.SYSTEM.9.8\n\nOPERATOR: OTTO\nSESSION UPTIME: "+uptime+"\n\n“Mari, you may withe rlike a flower but you look like one as well \n\n Thank you. I'll miss y o u.”";
    }
    render();
    const iv = setInterval(()=>{
      if (!document.body.contains(pre)){ clearInterval(iv); return; }
      render();
    }, 1000);
  }

  /* ---- desktop icons (per operator) ---- */
  const OTTO_ICONS = [
    { id:"otto", label:"OTTO", glyph:"📁", open:()=>openWindow("otto-folder", { title:"OTTO — FOLDER", width:300, build: buildFolder(OTTO_FILES) }) },
    { id:"flower", label:"FLOWERCONTINGENCY.EXE", glyph:"🛰️", open:()=>openWindow("flower", { title:"FLOWERCONTINGENCY.EXE", width:360, build: buildTerminalProgram(FLOWER_LINES) }) }
  ];

  const MORGRAVE_ICONS = [
    { id:"morgrave", label:"M. MORGRAVE", glyph:"🌼", restricted:true, open:()=>openWindow("morgrave-folder", { title:"M. MORGRAVE — RESTRICTED", width:300, build: buildFolder(MORGRAVE_FILES) }) }
  ];

  function renderIcons(icons){
    iconLayer.innerHTML = "";
    icons.forEach(ic=>{
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "icon-btn" + (ic.restricted ? " restricted" : "");
      btn.innerHTML = '<span class="icon-glyph">'+ic.glyph+'</span><span class="icon-label">'+ic.label+'</span>';
      btn.addEventListener("click", ic.open);
      iconLayer.appendChild(btn);
    });
  }

  /* ---- taskbar / system menu ---- */
  const clock = document.getElementById("clock");
  function tickClock(){
    const d = new Date();
    const hh = String(d.getHours()).padStart(2,"0");
    const mm = String(d.getMinutes()).padStart(2,"0");
    const ss = String(d.getSeconds()).padStart(2,"0");
    clock.textContent = hh+":"+mm+":"+ss;
  }
  tickClock();
  setInterval(tickClock, 1000);

  const sysbtn = document.getElementById("sysbtn");
  const sysmenu = document.getElementById("sysmenu");
  sysbtn.addEventListener("click", (e)=>{
    e.stopPropagation();
    SND.toggle();
    sysmenu.classList.toggle("show");
  });
  document.addEventListener("click", ()=>sysmenu.classList.remove("show"));

  document.getElementById("menu-about").addEventListener("click", ()=>{
    sysmenu.classList.remove("show");
    SND.click();
    openWindow("about", { title:"ABOUT MARIGOLD.SYSTEM.9.8", width:320, build: buildAbout });
  });

  /* ---- SEE: (M. MORGRAVE only) ---- */
  const ctxmenu = document.getElementById("ctxmenu");
  const ctxSee = document.getElementById("ctx-see");
  const ctxLost = document.getElementById("ctx-lost");
  const seeOverlay = document.getElementById("see-overlay");
  const seeArt = document.getElementById("see-art");
  const screenDesktop = document.getElementById("screen-desktop");
  const lostOverlay = document.getElementById("lost-overlay");
  const lostNote = document.getElementById("lost-note");
  const lostReveal = document.getElementById("lost-reveal");

const LOST_NOTE = "He is coming. HE was given time to plan. He plans to open the gates. Ending the flood. And unleashing the Abyss. DO NOT LET GO OF THE KNIFE THAT CAN PIERCE THE SKIES. IF THE KNIFE CUTS THROUHG THE PIG WHO STAYED PAST ITS TIME OF REST. THEN THE WOLVES WILL GET IN AND EAT THE BARN. THEN THE SKY WILL FALL AND THE SUN WILL DIE. YOU CAN'T LET THE KNIFE GO YOU CAN'T LET THE KNIFE GO. YOU MUST KEEP THE BARN DOORS CLOSED UNTIL THE FARMERS RETURN WITH THE MUSKETS TO HUNT THE WOLVES. ";

  function renderSeeArt(){
    seeArt.innerHTML = "";
    const marker = "I AM HERE";
    const idx = SEE_ART.indexOf(marker);
    if (idx === -1){ seeArt.textContent = SEE_ART; return; }
    seeArt.appendChild(document.createTextNode(SEE_ART.slice(0, idx)));
    const hotspot = document.createElement("span");
    hotspot.className = "see-hotspot";
    hotspot.textContent = marker;
    hotspot.addEventListener("click", (e)=>{
      e.stopPropagation();
      openLost();
    });
    seeArt.appendChild(hotspot);
    seeArt.appendChild(document.createTextNode(SEE_ART.slice(idx + marker.length)));
  }

  function openLost(){
    clearTimeout(cutTimer);
    stopDrone();
    seeOverlay.classList.remove("show", "black");
    lostNote.textContent = LOST_NOTE;
    lostReveal.classList.remove("show");
    lostOverlay.classList.add("show");
    SND.possess();
  }

  function closeLost(){
    lostOverlay.classList.remove("show");
    lostReveal.classList.remove("show");
    duckAmbient(0.0245, 2);
  }

  lostOverlay.addEventListener("click", (e)=>{
    if (e.target === lostOverlay) closeLost();
  });

  ctxLost.addEventListener("click", ()=>{
    SND.click();
    ctxmenu.classList.remove("show");
    lostReveal.textContent = "i t l o o k s l i k e s o m e o n e i s l o s t\n\nI w i l l t u r n y o u i n t o g r e at s ub je c t s";
    lostReveal.classList.add("show");
  });

  const SEE_ART = ` ⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⡀⣀⣀⣀⣀⣀⣀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⣀⣤⡴⠶⠖⠛⠛⠓⠛⠨⠅⡈⠉⠫⢍⠙⠲⠦⣄⣄⣀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⡠⠔⠊⠀⠀⠀⠀⣀⣀⣠⢤⡤⣄⣀⡀⠀⠑⢄⠀⠱⡢⠀⠈⢳⣄⢈⣕⠂⠄⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⡠⠔⠁⠀⣀⡤⠖⠚⢉⠁⣠⠤⠖⠶⠒⠒⠲⠬⣿⣒⡪⢦⡀⠐⡵⠑⣄⣿⣯⣾⠠⠀⠨⠰⣄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⡠⠊⠀⡀⡴⠛⠁⡀⠄⠊⠁⠀⠀⠀⠀⠀⠀⢀⠉⣍⣉⡓⠙⠿⠻⣦⣼⣧⣼⢙⣏⣁⡀⡀⣀⣀⠈⠢⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢠⠊⢀⠄⡪⠊⡀⠔⠁⠀⠀⠀⠀⣀⢠⡄⠄⠀⠉⠁⠀⠈⠉⠛⢷⣖⢄⠸⢿⣿⠞⠉⣉⠉⠙⠣⣀⠄⡉⠐⠊⢦⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⡔⠁⡰⡢⠊⡠⠂⠀⠀⠀⢀⠠⠂⡨⠒⠁⠀⠀⠀⠀⠀⠀⢠⠀⠀⡄⠈⢿⣦⡿⠃⠀⠁⠀⠈⠁⢒⠦⡡⠮⠠⡀⠀⠣⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣠⠞⠠⣾⠗⠁⠀⠀⠀⣀⡠⠒⠁⠀⠀⠀⠀⠀⡠⠀⢀⣴⠇⢠⠃⠀⢀⣿⠐⠈⣧⠅⡠⠒⠐⠒⠤⠀⠢⠐⠢⡀⠀⠈⠠⠀⠽⡄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣴⠏⠀⡼⠋⠀⠀⠀⡠⡮⠊⠀⠀⠀⢠⠜⡀⠔⠁⠀⡰⡱⠃⡰⠃⠀⠀⢸⣿⣤⣾⣿⠜⠀⣠⠀⠀⠀⠀⠁⠢⠁⠨⢂⡀⠀⠀⠀⢻⣄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣼⡏⠀⣼⠃⠀⠀⢀⠞⠀⠀⢀⠔⢁⠐⡡⠊⠀⠀⢀⣾⠏⠀⠔⠁⢠⠃⠀⣿⠟⠿⠿⠧⠦⡥⢶⡄⠄⣀⠈⢲⣈⠂⢀⠈⠚⢄⠀⠀⠀⣾⣧⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢸⡟⠀⣰⠃⠀⠀⠠⠃⠀⠀⢀⠊⢠⢊⠈⠀⠀⠀⣠⡿⠁⡔⠀⠀⠠⠃⠀⡼⠀⠀⠀⠀⠀⠀⠈⠲⡌⡂⠤⣈⡀⢌⡁⠀⠑⠀⡀⢡⠀⠀⠸⢧⠡⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢰⣻⠁⠀⠁⠇⠀⣠⠁⠀⠀⠀⠀⡰⠛⠁⠀⠀⠀⣴⠋⢀⠎⠀⠀⣰⠇⠀⣰⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠙⠷⣤⣽⡧⠭⢖⢄⡐⢌⠢⣱⡀⠀⣸⡆⢱⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢧⡏⠀⠀⠘⠀⢠⠁⠀⢀⠀⠀⡜⠀⠀⠀⠀⠀⡾⠁⡠⠁⠀⣠⡾⠃⠀⣼⠇⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠻⣖⣄⡀⢄⠈⠉⠫⠗⣜⣧⠀⢹⢰⠘⣧⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢸⣸⠁⠀⠀⡇⢀⠆⠀⢠⠂⠀⡜⠀⠀⠀⠀⠠⠊⡠⠊⠀⢀⣴⠟⠁⢠⢾⠏⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠻⡿⣍⡢⡈⠢⢔⡢⡈⠙⣇⢸⠀⡄⠸⣆⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⡎⡟⠀⠀⢸⠀⡘⠀⠀⡄⢀⣼⠄⠀⠀⢀⠔⢁⡴⠁⢀⠔⡵⠋⠀⣴⣷⠏⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠨⣿⣮⡚⠱⢎⠌⣑⡳⢼⣿⡄⠸⠀⢿⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢨⠡⡇⠀⠀⡈⠠⠁⢠⢁⠀⢾⡏⠀⢀⡠⠂⡴⠋⢀⠄⠁⡜⠁⣠⣾⢿⠋⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⣯⡛⢦⢄⡁⠀⣤⠽⢻⡇⠀⢃⠘⣧⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢸⢿⠃⠀⠀⡇⡈⠀⡄⠸⢸⡜⠀⢠⠟⠠⠊⢀⠔⠁⣠⠄⣠⠞⣡⠟⠁⠀⠀⠀⠀⠀⠀⠀⣀⣠⣤⡶⣲⣖⠦⠶⠶⢤⣄⡀⠀⠘⣿⣇⢲⣦⣤⣤⣤⣻⣷⠀⠈⡄⢺⡄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢸⢸⠈⠀⠀⣧⠃⠀⠀⡄⡼⠃⠔⡍⡠⢁⠔⠁⢀⢂⡵⠊⡡⠚⠁⠀⠀⠀⠀⠀⢀⣤⣶⣿⡿⠿⠛⠉⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢸⠸⣽⣿⡿⡟⢀⡏⢛⡀⠀⠘⣼⣣⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢸⣼⡃⠀⠀⣿⠀⠀⠀⣇⡇⡌⣰⣿⣷⣥⣤⣶⣿⣿⣶⣎⠀⠀⠀⠀⠀⠀⠀⠀⠸⠛⠉⠀⠀⠀⠀⣀⣠⣤⣄⣠⡀⢀⡀⣀⠀⠀⠘⡄⢩⣾⡞⢠⡎⠐⣸⡇⠀⡀⢻⢻⡄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢸⡏⠇⠀⠀⡇⠀⠀⠀⣿⣧⣧⣿⡿⠛⠉⠉⠉⠉⠉⠉⠙⠓⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⣴⣿⣵⣿⢿⣿⣿⣿⣿⣿⡿⠃⠀⠀⣇⢸⣿⢰⣿⡖⢄⣀⣯⠈⠀⢸⠈⣿⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠘⡆⠘⡀⠀⢸⠀⠀⠀⠸⣿⣿⠃⠀⠀⢀⡠⡤⣤⠤⢄⡀⠀⠀⣄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠊⣲⠟⠹⣟⢿⢂⠇⣠⣿⠏⠀⠀⠀⠀⢸⠀⣷⠀⡏⠀⣸⠆⢿⠀⠀⢸⠀⢻⡇⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣧⠀⢰⡀⠸⠀⠀⠀⠀⢻⣿⣆⢐⣾⣿⣿⣿⣿⡿⣿⢮⣔⡄⠀⠲⡄⠀⠀⠀⠀⠀⠀⠀⠼⠯⠀⠀⠼⢿⠻⠾⠫⠋⠀⠀⠀⠀⠀⢸⠀⠋⠀⡴⢒⠏⢠⢸⠀⠀⢸⡄⠀⢷⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⡜⢸⠀⠈⣷⡀⠀⠀⠀⠀⠈⢿⡟⠻⢿⣿⡍⠀⠹⢯⣿⠼⠁⠹⠆⠀⢸⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⡌⠀⠈⡖⡇⠀⢀⠆⢸⠀⠀⡸⣄⡇⢸⡆⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⡰⠇⢸⠀⠀⢹⠀⢆⡄⠀⠀⠀⠸⣧⠀⠈⠙⠿⡷⠶⠒⠈⠀⠀⠀⠀⠀⠈⠇⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢰⠃⠀⢰⣀⡇⢠⡎⠀⡸⠀⠀⠇⣷⡅⠈⣧⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢰⠁⠂⢘⡇⢀⣽⠆⠀⡾⡄⠀⠀⠆⣹⡅⠀⠀⠀⠀⠀I AM HERE ⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⠎⠀⢠⣜⢹⣿⠎⠀⠀⡇⠀⢰⢰⣹⠃⠀⣿⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⠃⠰⠀⠈⡇⢸⣿⠀⠀⣦⣿⢦⠀⠀⡄⣿⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⠎⠀⠀⣾⠉⠉⡿⠀⠀⣸⠀⢀⢃⡞⣿⠀⠀⣹⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⡞⠀⢸⠀⠀⠁⣞⡇⠀⠰⢸⣿⠈⣧⠀⠰⠘⣷⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢸⡇⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢠⡟⠀⢠⡏⠀⢠⢣⠀⠈⡾⢰⡇⠀⠀⠏⠀⡀⡄⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠰⠀⠀⡼⠀⢰⢠⡿⠀⢀⣿⣿⠉⠀⢹⡇⠱⠀⢹⣧⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈⠗⣄⡀⠀⠚⠓⠚⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⡎⠅⢀⣿⠇⠀⠂⡀⠀⡜⠀⡼⠀⠀⠘⢀⡇⠃⢰⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⢠⠃⠀⠀⡇⢀⣮⣿⠁⠀⣸⠟⡇⢁⠀⢸⠸⣄⣇⠀⢻⣧⠀⠀⠀⠀⠀⠀ ⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣸⠋⣁⣾⠃⡇⡘⢰⠃⡞⠀⣰⠁⠀⢠⠃⠚⢇⢀⠈⡆⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⠀⡌⠀⠀⠀⡇⣼⢻⠋⢀⡴⢃⠌⢃⠈⠆⠀⡄⢧⢸⢆⠈⢿⢷⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⠀⠀⠀⠀⠀⠀⠀⠀⢀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣼⢏⣠⠟⡀⣼⡟⢀⣯⡜⠀⣰⠃⠀⢀⠃⠘⢠⠸⢠⠀⠇⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⢠⠀⠀⠀⢸⢁⠃⣢⣴⠟⢠⠊⠀⠘⡀⠈⢰⠃⢺⠸⡄⢂⠈⠑⢧⡀⠀⠀ ⠀ ⠀⠀⠀⢤⣐⣀⣦⣤⠖⠴⠶⠒⠚⠚⠉⠀⠀⠀⠀⠀⠀⠀⢀⣾⢿⣿⠏⠰⣷⠟⢀⣾⠏⢀⢌⠏⠀⢀⠎⢀⠃⢸⠀⣼⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠀⡎⠀⠀⠀⢸⣽⠞⠉⢁⠔⠁⠀⢀⠎⢡⠀⣼⠃⡟⠐⡿⠈⠐⡀⠀⠪⡢⡀⠀⠀⠀⠀⠀⠐⢄⠀⠀⠀⠀⠀⢀⠀⠀⠀⠀⠀⠀⠀⠀⢀⣴⡿⢛⠟⢹⢀⡿⠋⢀⡾⠁⠠⢂⠊⠀⢀⠎⠀⠎⠀⡎⠀⠃⠀⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⢰⠁⠀⣠⠾⣯⡸⢀⠔⠁⠀⠀⢠⠂⠀⣾⡿⠃⣰⡇⢸⡇⢁⠀⡇⠀⠀⡇⠙⢶⣄⠀⠀⠀⠀⠀⠑⠒⠒⠒⠚⠁⠀⠀⠀⠀⠀⠀⠀⣠⡟⠋⠠⠊⠀⢀⠿⡀⢠⡞⠀⠀⢠⠂⠀⢀⠊⠀⡘⠀⢐⡇⠀⠀⠀⡇⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⣀⣠⡞⠁⠀⣿⡗⠂⠀⠀⠀⣤⠇⢤⣾⠋⠁⢠⢹⠀⢸⡇⠈⢆⡇⠀⠀⡃⠀⢸⠎⢹⢦⣀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⣠⠞⠃⠀⡰⠁⢀⠔⢁⠼⣿⠎⠀⠀⡠⠁⠀⡠⠁⠀⡴⠁⢀⢺⠀⢀⠇⢠⠃⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⢠⣯⠏⠀⠀⡰⠻⡇⠀⠀⠀⡀⠀⡠⣾⠃⠀⢀⣮⡇⠀⢸⠁⠀⢸⣇⠀⠀⡅⠀⢸⠀⡸⠀⢹⠑⢤⣀⠀⠀⠀⠀⠀⠀⠀⣠⠔⠋⠀⠀⠀⡐⠀⠔⠁⡠⢀⡴⠃⠀⢀⠜⠀⢀⠔⠀⡐⢡⠃⠀⠊⡄⠀⡌⠀⡜⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⣿⠃⠀⠀⡰⠁⠐⠇⠀⠀⡰⠁⠈⣸⠏⠀⢀⢾⠃⡇⠀⢸⠀⠀⠀⡿⡀⠀⠀⠀⢸⠀⠇⠀⠸⡆⠀⠉⠓⠢⠤⠤⠤⠔⠋⠁⠀⠀⠀⠀⢰⠡⠊⠀⠀⢠⠞⠀⠀⡠⠊⠀⡠⢁⣠⠏⠠⠃⢀⠌⡜⠀⡔⠀⡰⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⣾⡟⠀⠀⠰⠁⠀⢰⢸⠀⢠⠁⠀⣴⠏⠀⣠⡞⠁⢀⠃⠀⠘⠀⠀⠀⣷⡃⢰⠀⠀⡆⠸⠀⠀⡇⢹⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣧⠃⠀⠀⡠⠋⠀⠀⠔⠁⠤⢈⡴⣾⠁⡰⠁⠀⣄⠄⣠⠏⢀⠔⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⣿⠁⠀⢠⠃⠀⠀⢸⠈⣧⠂⢀⢮⠏⡠⠞⠁⠀⠔⣘⠀⠀⡗⠀⠀⠀⡿⠀⡆⠀⢠⠀⡆⠀⡘⢠⠉⡆⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢸⣿⠀⢀⡜⠁⠀⡠⠊⠀⣠⣴⠿⠿⣠⠞⠀⣠⠞⣁⣾⠫⠐⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⢹⠀⠀⡎⠀⠀⠀⠸⡀⠸⡷⠷⠚⠁⠀⠀⡠⠊⠀⠃⠀⢸⡇⠀⠀⠀⡇⠰⠀⢀⠆⡸⠀⢠⡡⠂⠀⡇⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣿⣠⡞⠀⢀⠜⣀⣴⠿⠅⠐⠂⠉⠀⠉⣉⣤⡞⠋⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⢸⠀⠸⠀⠀⠀⠀⠀⡇⡀⠑⡄⠀⣀⠠⠊⠀⢀⠊⠘⢀⡏⠇⠀⠀⠀⡇⠂⠀⡌⢀⠁⢰⡟⠁⢀⣴⡇⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⣸⡟⠀⣠⡿⠛⠉⠀⢀⠀⠀⢀⡠⠐⣉⣠⡤⠞⠚⢒⡠⠄⢠⣤⣀⡀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⡆⠀⠀⠀⠀⢀⠜⢹⡧⡀⠈⠋⠥⠀⢀⠔⠁⡔⠠⣾⡽⠀⠀⠀⢠⡇⠀⠀⠀⠀⣰⡟⣠⣴⣿⠋⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢀⣠⡴⡞⡙⠀⣴⠋⠀⠀⠀⠈⣀⣤⣲⡷⠗⠛⠉⠁⢀⡤⠚⣁⣴⣾⡧⣶⡯⠝⠛⠙⠓⠂⠤⢀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠘⣿⠀⢀⡔⠁⠀⠀⢻⡄⠄⠀⣠⠔⠁⢀⡜⡰⠀⣿⠃⠀⠀⢠⣼⠃⠀⠀⢀⡼⢟⡩⠟⢁⠇⠀⠀⠀⠀⠀⠀⠀⢀⣠⠶⢚⡭⡵⢶⠁⠃⡸⠇⠀⣀⡤⣶⣫⡿⠋⠁⠀⠀⢀⠤⠒⢉⢤⣾⡿⢟⡽⠟⠁⠀⠀⠀⠀⠀⠀⠀⠀⠈⠠⠄⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⠘⣷⡾⠂⠀⠀⠀⠀⣽⢶⡊⠀⣀⡴⠋⡼⠁⢸⡇⠀⠀⢠⣢⠿⠀⢀⣠⠯⠒⠁⠀⠀⡌⠀⠀⠀⠀⠀⡀⢔⣊⡥⠖⢁⡴⠚⢁⡆⠘⠀⠃⢀⠩⠜⢉⠝⠁⠀⠀⠀⠀⠀⠀⠔⠈⢀⡾⢋⡴⠋⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠲⡀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠀⢀⠜⠑⠄⣰⠀⣴⡎⠁⠀⠉⡩⠋⣠⣾⠁⠀⡟⠀⠀⠠⢁⣯⡧⢒⠟⠉⠉⠉⠉⠉⠈⢻⡀⠀⡈⠕⣡⣶⠝⠉⣠⠔⠋⣀⠴⠊⢹⣄⣾⠉⠀⢀⡴⠁⠀⠀⠀⠀⠀⠐⠉⠀⣠⠾⠋⣠⠞⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠐⡄⠀⠀
⠀⠀⠀⠀⠀⠀⡠⠃⠀⠀⠀⣇⠄⠊⠀⣀⠄⠊⠀⢠⡿⠃⠀⡸⠀⠀⡰⢡⣿⡿⠖⠁⠀⠀⠀⠀⠀⠀⠀⣈⠟⡩⣴⠵⠋⠁⣠⠞⣁⡴⢋⡡⠄⠐⠨⡷⣿⢆⡠⠋⠀⠀⠀⠀⠀⠀⠀⠀⣠⡞⠋⢀⡼⠋⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠹⡀⠀
⠀⠀⠀⠀⠀⡔⠀⢀⡤⠔⠋⠁⡀⠔⠈⠀⠀⠀⡠⠟⠁⠀⢠⠃⠀⡴⡔⣷⠟⠀⠀⠀⠀⠀⠀⠀⢀⣠⣪⡴⠛⠉⢀⠄⢠⡾⣡⠞⠉⠉⠀⠀⠀⠀⠀⠈⢹⠟⠀⠀⠀⠀⠀⠀⠀⠀⠀⡸⠋⠀⢀⡾⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢿⠀
⠀⠀⠀⢀⠼⠒⠈⠁⣀⡤⠒⠉⡇⠀⠀⠀⢀⠌⠀⠀⠀⣴⠃⢀⠾⢿⣼⠃⠀⠀⠀⠀⠀⠀⣠⣴⠿⠋⠁⠀⢀⣴⣷⣶⡿⠊⠀⠀⠀⠀⠀⠀⠀⠀⢀⡔⠁⠀⣀⠄⠀⠀⠀⠀⢀⡤⠊⠀⠀⠀⡾⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠸⡆
⠀⠀⠀⠀⠀⠀⡠⠾⠋⠀⠀⣴⠀⠀⠀⡠⠃⢀⣎⡠⣾⢁⠄⢀⡾⡹⠁⠀⠀⠀⠀⠀⣠⠾⠋⠁⠀⠀⣠⠶⢛⣽⠿⠋⠀⠀⠀⠀⠀⠀⠀⠀⠀⡠⠊⠀⡠⠞⠁⠀⠀⠀⢀⠔⠁⠀⠀⠀⠀⠰⠃⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢧
⠀⠀⠀⣠⠔⠋⢠⠁⠀⠀⠀⣿⠀⠀⠔⠁⣰⣿⠟⡰⠋⠀⢀⣾⠟⠁⠀⠀⠀⢀⡴⠛⠁⠀⠀⢀⡴⠞⠁⡠⡾⠋⠀⠀⠀⠀⠀⠀⠀⠀⠀⢠⠞⠀⡠⠊⠀⠀⠀⠀⢠⠞⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢸
⠀⣠⠞⣿⠀⠀⡇⠀⠀⠀⠀⢻⢀⠎⢀⣾⡿⢁⠎⠀⠀⣰⢩⠏⠀⠀⠀⢀⡴⠋⠀⠀⠀⣠⡼⠋⠀⠀⣴⠝⠁⠀⠀⠀⠀⠀⠀⠀⠀⢀⡴⡁⠀⠊⠀⠀⠀⢀⡤⠊⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⢸
⡴⠁⠀⣯⠀⠀⠹⡀⠀⠀⠀⣸⠃⣠⣿⠏⡰⠁⠀⡠⢺⡷⠀⢀⠔⢁⡴⠋⠀⠀⢀⣠⡞⠋⠀⠀⢀⣼⠊⠀⠀⠀⠀⠀⠀⠀⠀⠀⡠⢪⠌⠁⠀⠀⠀⢀⠔⠉⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠈
⠀⠀⠀⢻⠀⠀⠀⠘⢄⣠⣾⠃⣴⡟⠁⡜⠀⢠⠊⣠⠟⠀⠔⢁⡴⠋⠀⠀⢀⣴⠟⠁⠀⠀⠀⢀⡺⠁⠀⠀⠀⠀⠀⠀⠀⠀⢀⠔⡡⠁⠀⠀⢀⡤⠊⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⢷⠀⠀⠀⣴⠏⣽⡾⠃⠀⡌⠀⡰⠁⣴⠋⡠⠂⣰⠟⠀⠀⢀⣴⠟⠁⠀⠀⠀⠀⢠⡿⠁⠀⠀⠀⠀⠀⠀⠀⠀⠠⢊⠎⠀⠀⡠⠔⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠳⣀⡾⠃⣰⠟⡀⠀⡜⠀⠀⢀⡼⢃⣴⣡⠾⠁⠀⢀⣴⠟⠁⠀⠀⠀⠀⠀⢠⡞⠀⠀⠀⠀⠀⠀⠀⠀⠀⡔⡱⠁⢀⠄⠊⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⢀⡿⢧⣰⠇⢠⠁⢰⠀⠀⣠⡿⢡⣾⡿⠋⠀⢀⣴⠟⠁⠀⠀⠀⠀⠀⠀⢠⡟⠀⠀⠀⠀⠀⠀⠀⠀⢀⣾⣟⠤⠊⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠈⠂⢄⡀⠀⣾⠀⢈⠇⠀⢸⠀⠄⡠⢰⡏⣱⡿⡵⠁⠀⣰⡾⠋⠀⠀⠀⠀⠀⠀⠀⢠⡞⠀⠀⠀⠀⠀⠀⢀⣀⣤⣿⠟⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⢹⠂⠀⡟⠂⠀⡟⠀⠰⡁⣟⣿⠋⡜⠀⠠⡺⠉⠀⠀⠀⠀⠀⠀⠀⠀⢀⣿⣤⡔⣄⡴⠶⠖⠛⠉⢩⡿⠁⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⡌⠀⢰⠁⠀⢰⠁⢠⣻⣽⡿⠃⠜⠀⢐⠏⠀⠀⠀⠀⠀⠀⠀⢀⣠⢴⣿⢫⠉⠿⠀⠀⠀⠀⠀⣰⡝⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠡⠀⡎⠀⠀⡾⡀⣾⣿⡻⠁⣜⠄⡠⠃⠀⠀⠀⢀⣀⡤⠖⠛⠉⠀⣼⡏⠸⠀⠀⠀⠀⠀⠀⡔⡜⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀
⠀⠀⠀⠀⠀⠀⠁⠀⠀⡇⠁⣽⠋⠀⣼⠃⡔⣀⣄⡤⠒⠛⠉⠀⠀⠀⠀⠀⣸⣗⠃⡇⠀⠀⠀⠀⢀⡌⡴⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀⠀`;

  document.addEventListener("contextmenu", (e)=>{
    const inLost = lostOverlay.classList.contains("show");
    if (!inLost && (!currentOp || currentOp.id !== "MARI" || !screenDesktop.classList.contains("active"))) return;
    e.preventDefault();
    SND.toggle();
    ctxSee.style.display = inLost ? "none" : "";
    ctxLost.style.display = inLost ? "" : "none";
    const bounds = document.getElementById("glass").getBoundingClientRect();
    ctxmenu.style.left = (e.clientX - bounds.left) + "px";
    ctxmenu.style.top = (e.clientY - bounds.top) + "px";
    ctxmenu.classList.add("show");
  });
  document.addEventListener("click", ()=>ctxmenu.classList.remove("show"));

  let droneNodes = [];

  function startDrone(){
    const ctx = sfx();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0, now);
    master.gain.linearRampToValueAtTime(0.035, now + 2.5);
    master.connect(ctx.destination);

    [54, 55, 109].forEach((freq, i)=>{
      const osc = ctx.createOscillator();
      osc.type = i === 2 ? "sine" : "sawtooth";
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = i === 2 ? 0.5 : 0.3;
      osc.connect(g);
      g.connect(master);
      osc.start(now);
      droneNodes.push(osc);
    });

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 5;
    lfo.connect(lfoGain);
    droneNodes.forEach(o=>{ if (o.detune) lfoGain.connect(o.detune); });
    lfo.start(now);
    droneNodes.push(lfo, master);
  }

  function stopDrone(){
    droneNodes.forEach(n=>{ if (n.stop) { try{ n.stop(); }catch(err){} } });
    droneNodes = [];
  }

  function playStinger(){
    noiseBurst({dur:0.4, vol:0.245});
    beep({freq:95, dur:0.7, type:"sine", vol:0.315, slideTo:38});
  }

  let cutTimer = null;

  function cutToBlack(){
    clearTimeout(cutTimer);
    seeOverlay.classList.add("black");
    playStinger();
  }

  function closeSee(){
    clearTimeout(cutTimer);
    seeOverlay.classList.remove("show", "black");
    stopDrone();
    duckAmbient(0.0245, 2);
  }

  ctxSee.addEventListener("click", ()=>{
    SND.click();
    ctxmenu.classList.remove("show");
    renderSeeArt();
    seeOverlay.classList.remove("black");
    seeOverlay.classList.add("show");
    duckAmbient(0.0056, 1.5);
    startDrone();
    cutTimer = setTimeout(cutToBlack, 6000);
  });

  seeOverlay.addEventListener("click", ()=>{
    if (!seeOverlay.classList.contains("black")){
      cutToBlack();
    } else {
      closeSee();
    }
  });

  document.getElementById("menu-logoff").addEventListener("click", ()=>{
    sysmenu.classList.remove("show");
    closeSee();
    openWins.forEach(w=>w.remove());
    openWins.clear();
    pwForm.classList.remove("show");
    pwInput.value = "";
    pwMsg.textContent = "";
    switchScreen("screen-desktop", "screen-login");
  });

  /* ---- error banner (persisted across a reload) ---- */
  const errorBanner = document.getElementById("error-banner");
  if (sessionStorage.getItem("marigold_wrong_choice")){
    sessionStorage.removeItem("marigold_wrong_choice");
    errorBanner.classList.add("show");
    errorBanner.addEventListener("click", ()=>errorBanner.classList.remove("show"));
    setTimeout(()=>errorBanner.classList.remove("show"), 6000);
  }

  /* ---- hidden LED terminal ---- */
  const powerLed = document.getElementById("power-led");
  const ledTerminal = document.getElementById("led-terminal");
  const ledOutput = document.getElementById("led-term-output");
  const ledScatter = document.getElementById("led-term-scatter");
  const ledInput = document.getElementById("led-term-input");
  const ledClose = document.getElementById("led-term-close");

  let ledState = "idle";

  function ledPrint(text){
    const div = document.createElement("div");
    div.textContent = text;
    ledOutput.appendChild(div);
    ledOutput.scrollTop = ledOutput.scrollHeight;
  }

  function openLedTerminal(){
    ledTerminal.classList.remove("deteriorating");
    ledOutput.innerHTML = "";
    ledScatter.innerHTML = "";
    ledState = "idle";
    ledInput.disabled = false;
    ledPrint("SAY HELP TO CHOOSE YOUR FATE");
    ledTerminal.classList.add("show");
    ledInput.value = "";
    ledInput.focus();
  }

  function closeLedTerminal(){
    ledTerminal.classList.remove("show", "deteriorating");
  }

  powerLed.addEventListener("click", ()=>{
    SND.toggle();
    openLedTerminal();
  });
  ledClose.addEventListener("click", closeLedTerminal);
  ledInput.addEventListener("input", ()=>SND.key());

  function scatterWord(text){
    const el = document.createElement("div");
    el.className = "led-scatter-word";
    el.textContent = text;
    el.style.left = (4 + Math.random()*66) + "%";
    el.style.top = (6 + Math.random()*80) + "%";
    ledScatter.appendChild(el);
    requestAnimationFrame(()=>el.classList.add("show"));
  }

  async function runCureYes(){
    ledInput.disabled = true;
    const lines = ["HOW WONDERFUL.", "", "IT WILL SPLIT YOU.", "", "PIECE BY PIECE", "", "YOU WILL BE HER NO LONGER.", "", "BUT BE EVERYWHERE."];
    for (const line of lines){
      ledPrint(line);
      if (line) SND.reply();
      await sleep(550);
    }
    await sleep(900);
    ledTerminal.classList.add("deteriorating");
    SND.possess();
  const fragments = ["MUST.","KEEP","THE GATES","CLOSED","MUST KEEP","EVERYONE","SAFE","DONT WORRY","ILL KEEP YOU SAFE","WHERE EVER YOU ARE","I DONT CARE HOW MANY YEARS OF AGONY I MUST ENDURE","I WILL","KEEP","YOU","SAFE","SAFE", "I AM EVERYWHERE.", "I WILL FIX YOU> AS MANY TIMES AS IT TAKES."];
    for (const frag of fragments){
      scatterWord(frag);
      SND.tick();
      await sleep(700 + Math.random()*500);
    }
    ledPrint("> ");
    ledInput.disabled = false;
    ledInput.focus();
  }

  function runCureNo(){
    ledPrint("...");
    SND.deny();
    sessionStorage.setItem("marigold_wrong_choice", "1");
    setTimeout(()=>location.reload(), 900);
  }

  ledInput.addEventListener("keydown", (e)=>{
    if (e.key !== "Enter") return;
    const raw = ledInput.value.trim();
    if (!raw) return;
    const val = raw.toLowerCase();
    ledInput.value = "";
    ledPrint("> " + raw);

    if (ledState === "idle"){
      if (val === "help"){
        ledState = "asked";
        ledPrint("ARE YOU READY TO BE CURED OF YOUR CURSE?");
        ledPrint("[ YES / NO ]");
      } else {
        ledPrint("COMMAND NOT RECOGNIZED. TYPE HELP.");
      }
    } else if (ledState === "asked"){
      if (val === "yes"){
        ledState = "done";
        runCureYes();
      } else if (val === "no"){
        ledState = "done";
        runCureNo();
      } else {
        ledPrint("PLEASE ANSWER YES OR NO.");
      }
    }
  });
})();
