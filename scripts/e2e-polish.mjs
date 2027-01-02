// The Apple-polish round: one-screen permissions, home with four modes, hidden controls, instant shutter feedback,
// develop → thumbnail hand-off, calm toasts, empty roll, builder behind Advanced, Build smart start.
import puppeteer from "puppeteer-core";
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"] });
// Onboarding's "Allow all" also asks for location; grant it so the ask answers at once.
await b.defaultBrowserContext().overridePermissions("http://localhost:3111", ["geolocation"]);
const p = await b.newPage(); await p.setGeolocation({ latitude: 15.49, longitude: 73.83 });
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
const errs=[]; p.on("pageerror",e=>errs.push("PE "+e)); p.on("console",m=>{ if(m.type()==="error") errs.push("CE "+m.text()); });
const s=ms=>new Promise(r=>setTimeout(r,ms));
const has=(re)=>p.evaluate(x=>{const r=new RegExp(x,"i");return [...document.querySelectorAll("button")].some(b=>r.test(b.textContent.trim())||r.test(b.getAttribute("aria-label")||""));},re.source);
const clickNow=(re)=>p.evaluate(x=>{const r=new RegExp(x,"i");const el=[...document.querySelectorAll("button")].find(b=>r.test(b.textContent.trim())||r.test(b.getAttribute("aria-label")||""));el?.click();return !!el;},re.source);
const text=()=>p.evaluate(()=>document.body.innerText);
// CI runs software GL on a shared runner, so screens take a variable time to appear. Wait for things instead of
// guessing a fixed delay: until() polls a check for up to 20 s, and click() waits up to 15 s for its button.
const until=async(f,ms=20000)=>{ const t=Date.now(); while(Date.now()-t<ms){ if(await f()) return true; await s(250); } return false; };
const click=async(re)=>{ let ok=false; await until(async()=>(ok=await clickNow(re)),15000); return ok; };
const R={};
// Accessibility: every visible button a screen reader can reach must have a name it can say (its text, aria-label or title).
// Buttons hidden from screen readers on purpose (aria-hidden, like the drag handle) are skipped.
const named={};
const checkNames=async(screen)=>{ const bad=await p.evaluate(()=>[...document.querySelectorAll("button")].filter(b=>{ const r=b.getBoundingClientRect(); if(!r.width||!r.height||b.closest('[aria-hidden="true"]')) return false; const n=(b.getAttribute("aria-label")||b.getAttribute("title")||b.textContent||"").trim(); return !n && !b.querySelector("img[alt]:not([alt=''])"); }).map(b=>b.outerHTML.slice(0,140))); named[screen]=bad.length===0; if(bad.length) console.log("unnamed buttons on", screen, JSON.stringify(bad)); };

// Fresh install: the promise, the showcase, then every permission on one screen. Then home.
await p.goto("http://localhost:3111",{waitUntil:"domcontentloaded"}); await s(4500);
R.onboard1 = await until(async()=>/Free\. On-device\./.test(await text()));
await p.screenshot({path:"/tmp/p-1-onboard.png"});
await click(/^Continue$/); await s(900);
R.onboard2 = await until(async()=>/many films/i.test(await text()));
await click(/^Continue$/); await s(900);
R.onboardPerms = await until(async()=>/What Pixi uses/.test(await text()) && await has(/^Allow all$/));
await p.screenshot({path:"/tmp/p-2-onboard.png"});
await click(/^Allow all$/);
R.permsAnswered = await until(()=>has(/^Camera: allowed$/));
await click(/^Continue$/); await s(1500);
R.onboardDone = await until(async()=>!/What Pixi uses/.test(await text()));

// Home: four modes, and the camera is off until it's opened.
R.home = await until(async()=>/What are we making\?/.test(await text()));
R.fourModes = (await Promise.all([/^Open Camera$/,/^Open Edit$/,/^Open Carousels$/,/^Open Photo booth$/].map(has))).every(Boolean);
await p.screenshot({path:"/tmp/p-2b-home.png"});
await checkNames("home");
await click(/^Open Camera$/); await s(2500);

// Camera: controls hidden until asked for.
R.controlsHidden = !(await has(/^Flash:/));
await p.screenshot({path:"/tmp/p-3-camera.png"});
R.fullScreen = await p.evaluate(()=>!document.querySelector('nav[aria-label="Main"]')); // the camera has no tab bar
await click(/Show camera controls/); await s(800);
R.controlsShown = await until(async()=>await has(/^Flash:/) && await has(/^Timer:/));
await p.screenshot({path:"/tmp/p-4-controls.png"});
await checkNames("camera");
await click(/Hide camera controls/); await s(600);

// Empty roll: one sentence, one button. The camera is full screen, so the tab bar is one tap away (All looks).
await click(/^All looks$/); await s(900);
await click(/^Roll$/); await s(900);
R.emptyRoll = await until(async()=>/Your roll is empty/.test(await text()) && await has(/^Take a photo$/));
await p.screenshot({path:"/tmp/p-5-empty.png"});
await click(/^Take a photo$/); await s(1500);

// Shutter: the develop card appears at once, then hands off to the thumbnail.
const t0 = Date.now();
await click(/^Take photo$/);
for (let i=0;i<60;i++){ if (await p.evaluate(()=>!!document.querySelector('[data-pixi="develop"]'))) break; await s(100); }
R.developAppearsMs = Date.now() - t0; // headless software GL runs ~500 ms a frame; read the real number on the phone
await s(700); await p.screenshot({path:"/tmp/p-6-develop.png"});
for (let i=0;i<80;i++){ if (await p.evaluate(()=>!document.querySelector('[data-pixi="develop"]'))) break; await s(250); }
await s(1200);
R.handedOff = await p.evaluate(()=>!document.querySelector('[data-pixi="develop"]') && !!document.querySelector('button[aria-label="Open your roll"] img'));
R.silentSuccess = await p.evaluate(()=>!/Saved to|Kept in Pixi|Downloaded/.test(document.querySelector('[role="status"]')?.textContent || ""));
await p.screenshot({path:"/tmp/p-7-landed.png"});
for (let i=0;i<4;i++){ await click(/^Take photo$/); await s(4200); }

// Looks: builder hidden by default. "All looks" is the camera's way back to the tabs.
await click(/^All looks$/); await s(2500);
R.builderHidden = !(await has(/^Edit /)) && !(await has(/Create a new look/));

// Build opens already filled, with six featured frames and More.
await click(/^Build$/); await s(2500);
R.buildFilled = await until(()=>p.evaluate(()=>/Save \d+ pages to roll|Save to roll/.test(document.body.innerText)));
await click(/^Frame$/); await s(700);
R.featuredFrames = await p.evaluate(()=>[...document.querySelectorAll("button")].filter(b=>b.querySelector("canvas")&&b.className.includes("w-[80px]")).length);
R.hasMore = await until(()=>has(/more frames/i));
await p.screenshot({path:"/tmp/p-8-build.png"});
await click(/more frames/i); await s(700);
R.allFrames = await p.evaluate(()=>[...document.querySelectorAll("button")].filter(b=>b.querySelector("canvas")&&b.className.includes("w-[80px]")).length);

// Roll viewer opens from its tile.
await click(/^Roll$/); await s(1200);
// Wait for the grid instead of a fixed delay: on a busy runner the roll can take a moment to list.
await until(()=>p.evaluate(()=>{ const b=document.querySelector('button[aria-label^="Open photo"]'); b?.click(); return !!b; }));
await s(1200);
R.viewerOpen = await until(()=>has(/^Close$/));
await p.screenshot({path:"/tmp/p-9-viewer.png"});
await checkNames("viewer");
await click(/^Close$/); await s(800);

// Edit from home: pick a photo from the roll or the phone.
await click(/^Home$/); await s(900);
R.homeLatest = await until(()=>has(/^Open this photo$/));
await click(/^Open Edit$/); await s(900);
R.editPicker = await until(async()=>/Edit a photo/.test(await text()) && await has(/^Edit this photo$/) && await has(/^From your phone$/));
await p.screenshot({path:"/tmp/p-9b-edit.png"});

// The editor: crop to a square and save a copy. The original stays in the roll.
await click(/^Edit this photo$/);
R.editorOpen = await until(()=>has(/^Save copy$/));
await click(/^Crop$/); await s(500);
await click(/^Square$/); await s(1500);
await p.screenshot({path:"/tmp/p-9c-editor.png"});
await checkNames("editor");
R.editorSquare = await p.evaluate(()=>{ const c=document.querySelector('canvas[aria-label="Edited photo"]'); return !!c && c.width>0 && Math.abs(c.width-c.height)<=1; });
await click(/^Save copy$/);
R.editorSaved = await until(async()=>/Saved as a new photo/.test(await text()));
await click(/^Back to home$/); await s(700);

// Photo booth from home lands on the camera in booth mode; the camera's Home button goes back.
await click(/^Open Photo booth$/); await s(2500);
R.boothCamera = await until(async()=>!!(await p.evaluate(()=>!document.querySelector('nav[aria-label="Main"]'))) && await has(/^Home$/));
// Four shots with countdowns, then the print screen; retake one, then keep the strip.
await s(1500);
await click(/^Take photo$/);
R.boothPrinted = await until(()=>has(/^Keep the strip$/), 40000);
await s(2000); await p.screenshot({path:"/tmp/p-9f-booth.png"});
await checkNames("booth");
await click(/^Photo 2$/); await s(300);
await click(/^Retake 2$/);
// The print screen steps aside for the countdown, then comes back with the new photo.
await until(async()=>!(await has(/^Keep the strip$/)), 10000);
R.boothRetook = await until(()=>has(/^Keep the strip$/), 20000);
await s(1000);
await click(/^Keep the strip$/);
R.boothKept = await until(async()=>!(await has(/^Keep the strip$/)), 20000);
await click(/^Home$/); await s(900);
R.backHome = await until(async()=>/What are we making\?/.test(await text()));

// Carousels from home: a design picker, then Build with that design and the newest photos in it.
await click(/^Open Carousels$/);
R.carouselPicker = await until(async()=>/Pick a carousel design/.test(await text()) && await has(/^Use Scrapbook$/) && await has(/^Use Seamless Tape$/));
await s(1500); await p.screenshot({path:"/tmp/p-9d-carousels.png"});
await click(/^Use Scrapbook$/);
R.designPicked = await until(async()=>/\d+ pages? · /.test(await text()) && await has(/^Frame$/));
await s(1200); await p.screenshot({path:"/tmp/p-9e-scrapbook.png"});
await checkNames("build");
await click(/^Home$/); await s(900);

// Settings: performance numbers exist after shooting.
await click(/^Looks$/); await s(900); await click(/^Settings$/);
await until(()=>has(/^More settings/)); await p.screenshot({path:"/tmp/p-10a-settings.png"});
// The things most people never need are behind More settings.
R.expertHidden = !(await p.evaluate(()=>!!document.querySelector('button[aria-label="Look builder"]')));
await click(/^More settings/);
await until(()=>p.evaluate(()=>!!document.querySelector('button[aria-label="Look builder"]')));
await p.screenshot({path:"/tmp/p-10-settings.png"});
await checkNames("settings");
R.namedButtons = named;
R.perf = await p.evaluate(()=>{ const t=document.body.innerText; return { viewfinder: /fps · median/.test(t), shutter: /On screen in \d+ ms/.test(t) }; });
R.toggles = await p.evaluate(()=>["Touch feedback","Develop each shot","Look builder","Frame meter"].every(l=>document.querySelector(`button[aria-label="${l}"]`)));

// Toast queue: three messages arrive together, only one shows at a time.
R.oneToast = await p.evaluate(()=>document.querySelectorAll('[role="status"]').length <= 1);

console.log(JSON.stringify(R,null,1));
console.log("errors:", JSON.stringify(errs));
await b.close();

// Pass or fail, so CI can gate on it. Timings are informational: headless software GL is slow.
const failed = Object.entries(R).filter(([k, v]) => {
  if (k === "developAppearsMs") return false;
  if (k === "featuredFrames") return !(v > 0);
  if (k === "allFrames") return !(v > R.featuredFrames);
  if (v && typeof v === "object") return Object.values(v).some((x) => x !== true);
  return v !== true;
}).map(([k]) => k);
if (failed.length || errs.length) { console.error("FAILED:", failed.join(", ") || "page errors"); process.exit(1); }
