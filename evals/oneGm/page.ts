/** The blind reading page. `bun evals/oneGm/page.ts live out.html` shuffles the
 * three GMs per night, writes the page, and keeps the answer in key.json beside
 * the results. The page itself never says which is which. */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { OUT } from "./meter";
import { VISITS } from "./visits";

type Played = {
  player: string;
  parts: string[];
  rolls: { skill: string; success: boolean }[];
  cost: number;
};
const [mode = "live", to = "page.html"] = process.argv.slice(2);
const GMS = ["evening", "life", "one"];
const keyFile = join(OUT, mode + "-key.json");
const key: Record<string, string[]> = existsSync(keyFile)
  ? JSON.parse(readFileSync(keyFile, "utf8"))
  : Object.fromEntries(
      VISITS.map((v) => {
        const order = [...GMS];
        for (let i = order.length - 1; i > 0; i--) {
          const j = crypto.getRandomValues(new Uint32Array(1))[0]! % (i + 1);
          [order[i], order[j]] = [order[j]!, order[i]!];
        }
        return [v.id, order];
      }),
    );
writeFileSync(keyFile, JSON.stringify(key, null, 2));

const nights = VISITS.map((v) => ({
  id: v.id,
  title: v.title,
  versions: key[v.id]!.map((gm) =>
    (JSON.parse(readFileSync(join(OUT, `${mode}-${v.id}-${gm}.json`), "utf8")) as Played[]).map(
      ({ player, parts, rolls, cost }) => ({
        player,
        // The same receipt whichever GM wrote it: a roll, and money that moved.
        receipt: [
          ...rolls.map((r) => `Rolled ${r.skill}: ${r.success ? "success" : "failure"}`),
          ...(cost > 0 ? [`Spent ${cost}eb`] : cost < 0 ? [`Gained ${-cost}eb`] : []),
        ].join(" · "),
        parts: parts.map((p) => p.split(/\n{2,}/)),
      }),
    ),
  ),
}));
const data = JSON.stringify(nights).replace(/</g, "\\u003c");

writeFileSync(
  to,
  `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Three GMs, blind</title>
<meta name="claude:search" content="A blind reading test for Night City Tales. Three short nights out, each told by three unlabelled game masters. Read version A, B and C, pick the one worth playing on with, and copy the picks. Dark page, violet and pink.">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@700;800&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>
:root{color-scheme:dark;--bg:#0d0a1f;--panel:#1f1a45;--line:#4a3f8f;--ink:#ecf1ff;--soft:#b9bee3;--pink:#ff6bb3}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:17px/1.6 "IBM Plex Sans",system-ui,sans-serif;overflow-x:clip}
h1,h2{font-family:Archivo,system-ui,sans-serif;line-height:1.08;margin:0;text-wrap:balance}
h1{font-size:clamp(32px,6vw,48px);font-weight:800}h2{font-size:clamp(25px,4vw,34px);font-weight:700}
header{background:var(--panel);padding:clamp(28px,6vw,56px) max(5vw,16px)}
header p{max-width:62ch;color:var(--soft);margin:14px 0 0}
section{background:var(--bg);padding:clamp(32px,5vw,56px) max(5vw,16px);border-top:1px solid var(--line)}
section:nth-of-type(even){background:#130f2b}
.w{max-width:720px;margin:auto}
.tabs{display:flex;gap:8px;position:sticky;top:0;background:inherit;padding:14px 0;z-index:1}
section .w{background:inherit}
button{font:600 16px "IBM Plex Sans",system-ui,sans-serif;min-height:44px;border-radius:6px;border:1px solid var(--line);background:transparent;color:var(--ink);padding:0 16px;cursor:pointer}
.tabs button{flex:1}
button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
button:focus-visible,textarea:focus-visible{outline:3px solid var(--pink);outline-offset:2px}
.you{background:var(--panel);border-radius:10px 10px 2px 10px;padding:10px 16px;margin:26px 0 14px auto;width:fit-content;max-width:88%}
.gm p{margin:0 0 .9em}.gm{margin:0}
.r{color:var(--soft);font-size:14px;margin:0 0 14px}
fieldset{border:0;padding:0;margin:32px 0 0}legend{font-weight:600;padding:0;margin-bottom:10px}
.picks{display:flex;flex-wrap:wrap;gap:8px}
.picks button[aria-pressed=true]{background:var(--pink);border-color:var(--pink);color:#25051a}
label{display:block;margin:18px 0 6px;color:var(--soft)}
textarea{width:100%;font:16px/1.5 "IBM Plex Sans",system-ui,sans-serif;background:var(--bg);color:var(--ink);border:1px solid var(--line);border-radius:6px;padding:10px 12px}
#copy{background:var(--pink);border-color:var(--pink);color:#25051a;margin-top:18px}
</style></head><body>
<header><div class="w"><h1>Three GMs, blind</h1>
<p>Each night below was played three times with the same messages, the same character and the same dice. The letters are shuffled on every night, so A here isn't A there.</p>
<p>Read all three, then pick the one you'd keep playing.</p></div></header>
<main></main>
<section><div class="w"><h2>Send your picks</h2>
<p id="how">Copy this and paste it into our chat.</p>
<label for="out">Your picks</label><textarea id="out" rows="8" readonly></textarea>
<button id="copy" type="button">Copy my picks</button> <span id="said" role="status"></span></div></section>
<script>{
const N=${data},L=["A","B","C"],K="blind-gm-1";
let S={};try{S=JSON.parse(localStorage.getItem(K))||{}}catch{}
const E=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const B=(x,on,f)=>{const b=E("button","",x);b.type="button";b.setAttribute("aria-pressed",on);b.onclick=f;return b};
const out=document.getElementById("out");
const save=()=>{try{localStorage.setItem(K,JSON.stringify(S))}catch{}
 out.value=N.map(n=>n.title+": "+(S[n.id]?.pick||"not picked")+(S[n.id]?.note?"\\n  "+S[n.id].note:"")).join("\\n")};
for(const n of N){
 const s=E("section"),w=E("div","w"),tabs=E("div","tabs"),read=E("div"),picks=E("div","picks");
 const me=S[n.id]??={pick:"",note:""};let at=0;
 const show=()=>{
  tabs.replaceChildren(...L.map((l,i)=>B("Version "+l,i===at,()=>{at=i;show();if(w.getBoundingClientRect().top<0)w.scrollIntoView()})));
  read.replaceChildren(...n.versions[at].flatMap(t=>{
   const g=E("div","gm"),bits=[E("div","you",t.player)];
   t.parts.forEach(ps=>ps.forEach(p=>g.append(E("p","",p))));
   if(t.receipt)bits.push(E("p","r",t.receipt));
   return [...bits,g]}))};
 const choose=()=>picks.replaceChildren(...[...L,"None of them"].map(l=>B(l,me.pick===l,()=>{me.pick=me.pick===l?"":l;choose();save()})));
 const f=E("fieldset");f.append(E("legend","","Which would you keep playing?"),picks);
 const lab=E("label","","What made the difference? (optional)"),note=E("textarea");
 note.id="note-"+n.id;note.rows=2;note.value=me.note;lab.htmlFor=note.id;note.oninput=()=>{me.note=note.value;save()};
 w.append(E("h2","",n.title),tabs,read,f,lab,note);s.append(w);document.querySelector("main").append(s);show();choose()}
save();
document.getElementById("copy").onclick=async()=>{const m=document.getElementById("said");
 try{await navigator.clipboard.writeText(out.value);m.textContent="Copied"}catch{out.select();m.textContent="Select the text above and copy it"}};
}</script></body></html>
`,
);
console.log("wrote", to);
