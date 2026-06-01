import { useState, useEffect } from "react";

// ─── helpers ──────────────────────────────────────────────────────────────────
const loadScript = (src) =>
  new Promise((res, rej) => {
    if (document.querySelector(`script[src="${src}"]`)) return res();
    const s = Object.assign(document.createElement("script"), { src });
    s.onload = res;
    s.onerror = rej;
    document.head.appendChild(s);
  });

const ensureFont = async () => {
  if (!document.getElementById("mmfont")) {
    const l = document.createElement("link");
    l.id = "mmfont";
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=Noto+Sans+Myanmar&display=swap";
    document.head.appendChild(l);
    await new Promise((r) => setTimeout(r, 2000));
  }
  await document.fonts.ready;
  const loaded = await document.fonts.load('13px "Noto Sans Myanmar"');
  return loaded.length > 0 ? '"Noto Sans Myanmar", serif' : "serif";
};

const roundRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
};

const glyphSheet = async (pageStart, fontCss) => {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 256;
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `12px ${fontCss}`;
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  for (let i = 0; i < 256; i++) {
    const cp = pageStart + i;
    if (cp > 0x10ffff) break;
    try { ctx.fillText(String.fromCodePoint(cp), (i % 16) * 16 + 8, Math.floor(i / 16) * 16 + 8); }
    catch {}
  }
  const blob = await new Promise((r) => c.toBlob(r, "image/png"));
  return blob.arrayBuffer();
};

const packIcon = async (fontCss) => {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 128, 128);
  g.addColorStop(0, "#1B5E20"); g.addColorStop(1, "#4CAF50");
  ctx.fillStyle = g;
  roundRect(ctx, 0, 0, 128, 128, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.25)";
  ctx.lineWidth = 4;
  roundRect(ctx, 2, 2, 124, 124, 16);
  ctx.stroke();
  ctx.fillStyle = "#FFFFFF";
  ctx.font = `bold 58px ${fontCss}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("မ", 64, 66);
  const blob = await new Promise((r) => c.toBlob(r, "image/png"));
  return blob.arrayBuffer();
};

// ─── pages to generate ────────────────────────────────────────────────────────
const PAGES = [
  { hex: "10", start: 0x1000, label: "Myanmar Main (က–ၿ)" },
  { hex: "A9", start: 0xA900, label: "Myanmar Extended-B" },
  { hex: "AA", start: 0xAA00, label: "Myanmar Extended-A (AA60–AA7F)" },
];

// ─── main component ───────────────────────────────────────────────────────────
export default function App() {
  const [phase, setPhase] = useState("idle");
  const [logs, setLogs] = useState([]);
  const [pct, setPct] = useState(0);
  const [tick, setTick] = useState(0);

  // animated background tick
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60);
    return () => clearInterval(id);
  }, []);

  const push = (msg) => setLogs((p) => [...p, { text: msg, ts: Date.now() }]);

  const run = async () => {
    setPhase("working");
    setLogs([]);
    setPct(0);
    try {
      push("⬇ JSZip ဆွဲယူနေသည်...");
      await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js");
      push("✓ JSZip OK"); setPct(8);

      push("🔤 Noto Sans Myanmar font ရယူနေသည်...");
      const fontCss = await ensureFont();
      push(`✓ Font: ${fontCss.startsWith('"Noto') ? "Noto Sans Myanmar" : "system fallback"}`);
      setPct(20);

      const zip = new window.JSZip();

      zip.file("manifest.json", JSON.stringify({
        format_version: 2,
        header: {
          name: "Myanmar Font Pack",
          description: "မြန်မာစာ Minecraft Bedrock Chat Support",
          uuid: crypto.randomUUID(),
          version: [1, 0, 0],
          min_engine_version: [1, 16, 0],
        },
        modules: [{ type: "resources", uuid: crypto.randomUUID(), version: [1, 0, 0] }],
      }, null, 2));
      push("✓ manifest.json"); setPct(28);

      zip.file("pack_icon.png", await packIcon(fontCss));
      push("✓ pack_icon.png"); setPct(36);

      for (let i = 0; i < PAGES.length; i++) {
        const { hex, start, label } = PAGES[i];
        push(`📝 ${label} ...`);
        zip.file(`font/glyph_${hex}.png`, await glyphSheet(start, fontCss));
        push(`✓ font/glyph_${hex}.png`);
        setPct(36 + Math.round(((i + 1) / PAGES.length) * 54));
      }

      push("📦 ထုပ်ပိုးနေသည်...");
      const blob = await zip.generateAsync({ type: "blob" });
      setPct(98);

      const url = URL.createObjectURL(blob);
      Object.assign(document.createElement("a"), {
        href: url, download: "Myanmar_Font_Pack.mcpack",
      }).click();
      URL.revokeObjectURL(url);

      push("🎉 Myanmar_Font_Pack.mcpack ဒေါင်းလုဒ် ပြီးပါပြီ!");
      setPct(100);
      setPhase("done");
    } catch (e) {
      push(`✗ အမှား: ${e.message}`);
      setPhase("error");
    }
  };

  const isWorking = phase === "working";

  // ── grid bg pattern ──
  const gridStyle = {
    backgroundImage:
      "linear-gradient(rgba(105,240,174,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(105,240,174,0.04) 1px, transparent 1px)",
    backgroundSize: "32px 32px",
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#080c10",
      ...gridStyle,
      color: "#d4e6d4",
      fontFamily: "'Courier New', monospace",
      padding: "28px 20px 48px",
      overflowX: "hidden",
    }}>

      {/* ── scanline overlay ── */}
      <div style={{
        position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0,
        backgroundImage: "repeating-linear-gradient(transparent, transparent 2px, rgba(0,0,0,0.18) 2px, rgba(0,0,0,0.18) 4px)",
      }} />

      <div style={{ position: "relative", zIndex: 1, maxWidth: 520, margin: "0 auto" }}>

        {/* ── HEADER ── */}
        <div style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{
            display: "inline-block",
            border: "2px solid #2e6b3e",
            borderRadius: 8,
            padding: "4px 16px",
            color: "#4ade80",
            fontSize: 11,
            letterSpacing: 4,
            marginBottom: 16,
            textTransform: "uppercase",
          }}>
            Minecraft Bedrock Edition
          </div>
          <h1 style={{
            margin: 0,
            fontSize: 26,
            fontWeight: 700,
            color: "#69F0AE",
            letterSpacing: 1,
            textShadow: "0 0 24px rgba(105,240,174,0.5)",
          }}>
            ⛏ Myanmar Font Pack
          </h1>
          <p style={{ color: "#5a8a6a", fontSize: 13, marginTop: 8, letterSpacing: 1 }}>
            Chat တွင် မြန်မာစာ မှန်ကန်စွာ ဖော်ပြနိုင်ရန်
          </p>
        </div>

        {/* ── WHAT'S INSIDE ── */}
        <div style={{
          border: "1px solid #1e4a2a",
          borderRadius: 10,
          padding: "18px 20px",
          marginBottom: 16,
          background: "rgba(20,40,24,0.6)",
          backdropFilter: "blur(4px)",
        }}>
          <div style={{ color: "#4ade80", fontSize: 12, letterSpacing: 3, marginBottom: 14, textTransform: "uppercase" }}>
            ▌ Pack Contents
          </div>
          {[
            ["glyph_10.png", "Myanmar Main Block (U+1000–10FF)", "က ခ ဂ ဃ င ..."],
            ["glyph_A9.png", "Myanmar Extended-B (U+A9E0–A9FF)", "ꧠ ꧡ ꧢ ..."],
            ["glyph_AA.png", "Myanmar Extended-A (U+AA60–AA7F)", "ꩠ ꩡ ꩢ ..."],
            ["manifest.json", "Bedrock Resource Pack Header", ""],
            ["pack_icon.png", "Pack ကိုယ်ပွားဓာတ်ပုံ", ""],
          ].map(([f, d, sample]) => (
            <div key={f} style={{ display: "flex", gap: 10, marginBottom: 9, alignItems: "flex-start" }}>
              <span style={{ color: "#2e8a4e", marginTop: 1 }}>▸</span>
              <div>
                <code style={{ color: "#ffd740", fontSize: 12 }}>font/{f.includes(".json") || f.includes("icon") ? f : `font/${f}`}</code>
                <span style={{ color: "#5a8a6a", fontSize: 12 }}> — {d}</span>
                {sample && <span style={{ color: "#8fbc8f", fontSize: 13, marginLeft: 6 }}>{sample}</span>}
              </div>
            </div>
          ))}
        </div>

        {/* ── WARNING ── */}
        <div style={{
          border: "1px solid #5a3a1a",
          borderRadius: 10,
          padding: "12px 16px",
          marginBottom: 20,
          background: "rgba(40,24,10,0.7)",
          fontSize: 13,
          lineHeight: 1.6,
        }}>
          <span style={{ color: "#ffb74d" }}>⚠ မှတ်ချက်: </span>
          <span style={{ color: "#9e8a6a" }}>
            Minecraft သည် OpenType Complex Script Shaping မပံ့ပိုးသောကြောင့်
            ပေါင်းစပ်ဖလာများ (stacked consonants) ကိုပြပါက မပြည့်စုံနိုင်ပါ။
            {" "}<strong style={{ color: "#ffd740" }}>Zawgyi encoding</strong> ဖြင့်
            ရိုက်ထည့်ပါက Unicode ထက် ပိုမှန်ကန်ပါသည်။
          </span>
        </div>

        {/* ── PROGRESS ── */}
        {isWorking && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#5a8a6a", marginBottom: 6 }}>
              <span>ဖန်တီးနေသည်...</span><span>{pct}%</span>
            </div>
            <div style={{ background: "#0d1f11", borderRadius: 4, height: 8, border: "1px solid #1e4a2a" }}>
              <div style={{
                width: `${pct}%`,
                height: "100%",
                background: "linear-gradient(90deg, #1a6b34, #4ade80)",
                borderRadius: 4,
                transition: "width 0.4s ease",
                boxShadow: "0 0 8px rgba(74,222,128,0.5)",
              }} />
            </div>
          </div>
        )}

        {/* ── LOGS ── */}
        {logs.length > 0 && (
          <div style={{
            background: "#020804",
            border: "1px solid #1a3a22",
            borderRadius: 8,
            padding: "12px 14px",
            marginBottom: 20,
            maxHeight: 180,
            overflowY: "auto",
            fontSize: 12,
            fontFamily: "'Courier New', monospace",
          }}>
            {logs.map((l, i) => (
              <div key={i} style={{
                color: l.text.startsWith("✗") ? "#f87171" : l.text.startsWith("✓") || l.text.startsWith("🎉") ? "#4ade80" : "#5a9a6a",
                marginBottom: 2,
              }}>
                <span style={{ color: "#2e5a3a", marginRight: 6 }}>{">"}</span>{l.text}
              </div>
            ))}
          </div>
        )}

        {/* ── BUTTON ── */}
        <button
          onClick={run}
          disabled={isWorking}
          style={{
            width: "100%",
            padding: "16px",
            fontSize: 16,
            fontWeight: 700,
            fontFamily: "'Courier New', monospace",
            letterSpacing: 1,
            background: isWorking
              ? "rgba(20,50,24,0.4)"
              : phase === "done"
              ? "linear-gradient(135deg, #1a4a7a, #2979ff)"
              : "linear-gradient(135deg, #1a6b34, #4ade80)",
            color: isWorking ? "#3a6a4a" : phase === "done" ? "#e0f0ff" : "#030a05",
            border: `2px solid ${isWorking ? "#1a3a22" : phase === "done" ? "#2979ff" : "#4ade80"}`,
            borderRadius: 10,
            cursor: isWorking ? "not-allowed" : "pointer",
            boxShadow: isWorking ? "none" : `0 0 28px ${phase === "done" ? "rgba(41,121,255,0.4)" : "rgba(74,222,128,0.35)"}`,
            transition: "all 0.3s",
            marginBottom: 28,
          }}
        >
          {isWorking
            ? "[ ⏳ ဖန်တီးနေသည်... ]"
            : phase === "done"
            ? "[ 🔄 ထပ်ဦး Download မည် ]"
            : "[ ⬇  Pack ဖန်တီးပြီး Download မည် ]"}
        </button>

        {/* ── INSTALL GUIDE ── */}
        <div style={{
          border: "1px solid #1a3a5a",
          borderRadius: 10,
          padding: "18px 20px",
          background: "rgba(8,16,28,0.7)",
        }}>
          <div style={{ color: "#60a5fa", fontSize: 12, letterSpacing: 3, marginBottom: 14, textTransform: "uppercase" }}>
            ▌ ထည့်သွင်းနည်း
          </div>
          {[
            ["01", "Myanmar_Font_Pack.mcpack ဖိုင်ကို ဒေါင်းလုဒ်ပါ"],
            ["02", "ဖိုင်ကို Tap/Click လုပ်ပါ → Minecraft Bedrock က auto-import ဝင်မည်"],
            ["03", "Minecraft ဖွင့် → Settings → Global Resources"],
            ["04", '"Myanmar Font Pack" ကို Active Resources သို့ ရွှေ့ပါ'],
            ["05", "World ဝင်ပြီး Chat (/t သို့) တွင် မြန်မာစာ စမ်းကြည့်ပါ 🎮"],
          ].map(([num, step]) => (
            <div key={num} style={{ display: "flex", gap: 14, marginBottom: 12, alignItems: "flex-start" }}>
              <div style={{
                color: "#1e4a7a",
                background: "rgba(41,121,255,0.15)",
                border: "1px solid #1e4a7a",
                borderRadius: 4,
                padding: "1px 6px",
                fontSize: 11,
                fontWeight: 700,
                flexShrink: 0,
                letterSpacing: 1,
              }}>{num}</div>
              <div style={{ color: "#7ab4d4", fontSize: 13, lineHeight: 1.5, paddingTop: 1 }}>{step}</div>
            </div>
          ))}
        </div>

        {/* ── Footer ── */}
        <p style={{ textAlign: "center", color: "#2a4a34", fontSize: 11, marginTop: 24, letterSpacing: 2 }}>
          NOTO SANS MYANMAR · UNICODE GLYPH SHEETS · BEDROCK 1.16+
        </p>
      </div>
    </div>
  );
}
