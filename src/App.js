import { useEffect, useRef, useState } from "react";

const W = 580,
  H = 520;
const GRAVITY = 1100;
const BALL_R = 7;
const PEG_R = 5;

// Risk presets — multipliers per bucket for each row count
const RISK = {
  low: {
    8: [5.6, 2.1, 1.1, 1, 0.5, 1, 1.1, 2.1, 5.6],
    12: [8.9, 3, 1.4, 1.1, 1, 0.5, 0.3, 0.5, 1, 1.1, 1.4, 3, 8.9],
    16: [15, 5, 2, 1.5, 1.1, 1, 0.7, 0.5, 0.3, 0.5, 0.7, 1, 1.1, 1.5, 2, 5, 15],
  },
  medium: {
    8: [13, 4, 1.4, 0.4, 0.2, 0.4, 1.4, 4, 13],
    12: [24, 6, 2, 0.7, 0.3, 0.2, 0.1, 0.2, 0.3, 0.7, 2, 6, 24],
    16: [
      110, 10, 3, 1, 0.5, 0.3, 0.2, 0.2, 0.1, 0.2, 0.2, 0.3, 0.5, 1, 3, 10, 110,
    ],
  },
  high: {
    8: [29, 4, 1.5, 0.2, 0.2, 0.2, 1.5, 4, 29],
    12: [170, 14, 3, 0.4, 0.2, 0.2, 0.1, 0.2, 0.2, 0.4, 3, 14, 170],
    16: [
      1000, 130, 11, 2, 0.5, 0.2, 0.2, 0.1, 0.1, 0.1, 0.2, 0.2, 0.5, 2, 11, 130,
      1000,
    ],
  },
};

function bucketColor(mult) {
  if (mult >= 50) return "#ff2d55";
  if (mult >= 10) return "#ff6b35";
  if (mult >= 3) return "#ff9500";
  if (mult >= 1.5) return "#ffcc00";
  if (mult >= 1) return "#a8e063";
  return "#4fc3f7";
}

function makePegs(rows) {
  const pegs = [];
  const topY = 38,
    botY = H - 80;
  const rowH = (botY - topY) / (rows - 1);
  for (let r = 0; r < rows; r++) {
    const count = r + 2;
    const rowW = (count - 1) * getSpacing(rows);
    for (let c = 0; c < count; c++) {
      pegs.push({
        x: W / 2 - rowW / 2 + c * getSpacing(rows),
        y: topY + r * rowH,
      });
    }
  }
  return pegs;
}

function getSpacing(rows) {
  return rows === 8 ? 52 : rows === 12 ? 40 : 30;
}

function getBoardEdges(rows) {
  const spacing = getSpacing(rows);
  const lastCount = rows + 1;
  const left = W / 2 - ((lastCount - 1) * spacing) / 2;
  const right = W / 2 + ((lastCount - 1) * spacing) / 2;
  return { left, right };
}

export default function App() {
  const canvasRef = useRef(null);
  const ballsRef = useRef([]);
  const animRef = useRef(null);
  const lastT = useRef(null);

  const [balance, setBalance] = useState(1000);
  const [bet, setBet] = useState(1);
  const [rows, setRows] = useState(16);
  const [risk, setRisk] = useState("medium");
  const [autoCount, setAutoCount] = useState(1);
  const [results, setResults] = useState([]);

  const mults = RISK[risk][rows];
  const numBuckets = mults.length;
  const pegs = makePegs(rows);
  const { left: BL, right: BR } = getBoardEdges(rows);
  const BW = (BR - BL) / numBuckets;

  // keep refs stable for animation loop
  const stateRef = useRef({});
  stateRef.current = { bet, mults, BL, BR, BW, numBuckets, pegs, rows };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    function draw() {
      const { mults, BL, BR, BW, numBuckets, pegs } = stateRef.current;

      // bg
      ctx.fillStyle = "#0f1923";
      ctx.fillRect(0, 0, W, H);

      // pegs
      pegs.forEach((p) => {
        ctx.fillStyle = "#2a3a4a";
        ctx.beginPath();
        ctx.arc(p.x, p.y, PEG_R + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#c8d8e8";
        ctx.beginPath();
        ctx.arc(p.x, p.y, PEG_R, 0, Math.PI * 2);
        ctx.fill();
      });

      // buckets
      mults.forEach((m, i) => {
        const bx = BL + i * BW;
        const by = H - 70;
        const bh = 36;
        const col = bucketColor(m);
        ctx.fillStyle = col + "22";
        ctx.fillRect(bx + 1, by, BW - 2, bh);
        ctx.fillStyle = col;
        ctx.fillRect(bx + 1, by + bh - 3, BW - 2, 3);
        ctx.font = `bold ${BW > 35 ? 9 : 7}px monospace`;
        ctx.fillStyle = col;
        ctx.textAlign = "center";
        const label = m >= 10 ? Math.round(m) + "x" : m + "x";
        ctx.fillText(label, bx + BW / 2, by + bh / 2 + 4);
      });

      // balls
      ballsRef.current.forEach((b) => {
        const grad = ctx.createRadialGradient(
          b.x - 2,
          b.y - 2,
          1,
          b.x,
          b.y,
          BALL_R
        );
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(1, "#f04040");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(b.x, b.y, BALL_R, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    function tick(ts) {
      if (!lastT.current) lastT.current = ts;
      const dt = Math.min((ts - lastT.current) / 1000, 0.022);
      lastT.current = ts;

      const { bet, mults, BL, BR, BW, numBuckets, pegs, rows } =
        stateRef.current;
      const spacing = getSpacing(rows);

      ballsRef.current = ballsRef.current.filter((b) => {
        b.vy += GRAVITY * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // slanted walls
        const prog = Math.max(0, (b.y - 38) / (H - 118 - 38));
        const hw = ((BR - BL) / 2) * prog + spacing / 2;
        const lw = W / 2 - hw,
          rw = W / 2 + hw;
        if (b.x < lw + BALL_R) {
          b.x = lw + BALL_R;
          b.vx = Math.abs(b.vx) * 0.4;
        }
        if (b.x > rw - BALL_R) {
          b.x = rw - BALL_R;
          b.vx = -Math.abs(b.vx) * 0.4;
        }

        // peg collisions
        for (const p of pegs) {
          const dx = b.x - p.x,
            dy = b.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < PEG_R + BALL_R && d > 0) {
            const nx = dx / d,
              ny = dy / d;
            b.x = p.x + nx * (PEG_R + BALL_R + 1);
            b.y = p.y + ny * (PEG_R + BALL_R + 1);
            const dot = b.vx * nx + b.vy * ny;
            b.vx = (b.vx - 2 * dot * nx) * 0.55 + (Math.random() - 0.5) * 70;
            b.vy = (b.vy - 2 * dot * ny) * 0.55;
          }
        }

        // landed
        if (b.y >= H - 70) {
          const idx = Math.max(
            0,
            Math.min(numBuckets - 1, Math.floor((b.x - BL) / BW))
          );
          const mult = mults[idx];
          const won = +(b.bet * mult).toFixed(2);
          setBalance((prev) => +(prev + won).toFixed(2));
          setResults((r) =>
            [
              { mult, won, bet: b.bet, id: Date.now() + Math.random() },
              ...r,
            ].slice(0, 20)
          );
          return false;
        }
        return true;
      });

      draw();
      animRef.current = requestAnimationFrame(tick);
    }

    animRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animRef.current);
  }, []);

  function dropBall(amount) {
    ballsRef.current.push({
      x: W / 2 + (Math.random() - 0.5) * 4,
      y: 20,
      vx: (Math.random() - 0.5) * 20,
      vy: 0,
      bet: amount,
    });
  }

  function handleDrop() {
    if (balance < bet) return;
    setBalance((b) => +(b - bet).toFixed(2));
    dropBall(bet);
  }

  function handleAuto() {
    const total = bet * autoCount;
    if (balance < total) return;
    setBalance((b) => +(b - total).toFixed(2));
    for (let i = 0; i < autoCount; i++) {
      setTimeout(() => dropBall(bet), i * 300);
    }
  }

  const tabStyle = (active) => ({
    fontFamily: "monospace",
    fontSize: 12,
    padding: "5px 14px",
    background: active ? "#1a2a3a" : "transparent",
    color: active ? "#fff" : "#556",
    border: "none",
    cursor: "pointer",
    borderRadius: 4,
  });

  const inputStyle = {
    fontFamily: "monospace",
    background: "#1a2a3a",
    color: "#fff",
    border: "1px solid #2a3a4a",
    padding: "5px 10px",
    fontSize: 13,
    borderRadius: 4,
    width: 90,
    textAlign: "right",
  };

  return (
    <div
      style={{
        background: "#0b1520",
        minHeight: "100vh",
        display: "flex",
        gap: 0,
        fontFamily: "monospace",
        color: "#fff",
      }}
    >
      {/* left panel */}
      <div
        style={{
          width: 200,
          background: "#0f1923",
          padding: 14,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          borderRight: "1px solid #1a2a3a",
        }}
      >
        <div style={{ fontSize: 11, color: "#556" }}>BET AMOUNT</div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <input
            type="number"
            value={bet}
            min={0.1}
            step={0.1}
            onChange={(e) => setBet(Math.max(0.1, +e.target.value))}
            style={inputStyle}
          />
          <button
            onClick={() => setBet((b) => +(b / 2).toFixed(2))}
            style={{ ...tabStyle(false), padding: "5px 8px" }}
          >
            ½
          </button>
          <button
            onClick={() => setBet((b) => +(b * 2).toFixed(2))}
            style={{ ...tabStyle(false), padding: "5px 8px" }}
          >
            2×
          </button>
        </div>

        <div style={{ fontSize: 11, color: "#556" }}>RISK</div>
        <div style={{ display: "flex", gap: 4 }}>
          {["low", "medium", "high"].map((r) => (
            <button
              key={r}
              onClick={() => setRisk(r)}
              style={{
                ...tabStyle(risk === r),
                border: "1px solid #2a3a4a",
                borderRadius: 4,
                fontSize: 10,
                padding: "4px 8px",
                textTransform: "capitalize",
              }}
            >
              {r}
            </button>
          ))}
        </div>

        <div style={{ fontSize: 11, color: "#556" }}>ROWS</div>
        <div style={{ display: "flex", gap: 4 }}>
          {[8, 12, 16].map((n) => (
            <button
              key={n}
              onClick={() => setRows(n)}
              style={{
                ...tabStyle(rows === n),
                border: "1px solid #2a3a4a",
                borderRadius: 4,
                fontSize: 11,
                padding: "4px 10px",
              }}
            >
              {n}
            </button>
          ))}
        </div>

        <button
          onClick={handleDrop}
          style={{
            background: "#00e701",
            color: "#000",
            border: "none",
            borderRadius: 6,
            padding: "10px",
            fontFamily: "monospace",
            fontWeight: "bold",
            fontSize: 13,
            cursor: "pointer",
            marginTop: 4,
          }}
        >
          BET
        </button>

        <div style={{ fontSize: 11, color: "#556" }}>AUTO BETS</div>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <input
            type="number"
            value={autoCount}
            min={1}
            max={20}
            onChange={(e) =>
              setAutoCount(Math.max(1, Math.min(20, +e.target.value)))
            }
            style={{ ...inputStyle, width: 60 }}
          />
          <button
            onClick={handleAuto}
            style={{
              background: "#1a6b8a",
              color: "#fff",
              border: "none",
              borderRadius: 6,
              padding: "6px 10px",
              fontFamily: "monospace",
              fontSize: 11,
              cursor: "pointer",
            }}
          >
            AUTO
          </button>
        </div>

        <div
          style={{
            marginTop: "auto",
            borderTop: "1px solid #1a2a3a",
            paddingTop: 10,
          }}
        >
          <div style={{ fontSize: 10, color: "#556" }}>BALANCE</div>
          <div style={{ fontSize: 18, color: "#00e701" }}>
            ${balance.toFixed(2)}
          </div>
          <button
            onClick={() => {
              setBalance(1000);
              setResults([]);
            }}
            style={{
              marginTop: 8,
              background: "transparent",
              color: "#556",
              border: "1px solid #2a3a4a",
              borderRadius: 4,
              padding: "4px 10px",
              cursor: "pointer",
              fontSize: 10,
              fontFamily: "monospace",
            }}
          >
            RESET
          </button>
        </div>
      </div>

      {/* board */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
        }}
      >
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          style={{ borderRadius: 8 }}
        />
      </div>

      {/* right panel — results */}
      <div
        style={{
          width: 140,
          background: "#0f1923",
          padding: 12,
          borderLeft: "1px solid #1a2a3a",
          overflowY: "auto",
        }}
      >
        <div style={{ fontSize: 10, color: "#556", marginBottom: 8 }}>
          RESULTS
        </div>
        {results.map((r) => (
          <div
            key={r.id}
            style={{
              display: "flex",
              justifyContent: "space-between",
              padding: "4px 0",
              borderBottom: "1px solid #1a2a3a11",
              fontSize: 10,
            }}
          >
            <span style={{ color: bucketColor(r.mult) }}>{r.mult}x</span>
            <span style={{ color: r.won >= r.bet ? "#00e701" : "#ff4444" }}>
              ${r.won}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
