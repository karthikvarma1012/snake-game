import React, { useEffect, useRef, useState } from "react";

// SnakeGame.jsx
// Single-file React component implementing a playable Snake game.
// Drop this file into a Create React App / Vite React project and render <SnakeGame />.

const CELL_SIZE = 20; // pixels per cell
const GRID_WIDTH = 24; // cells
const GRID_HEIGHT = 20; // cells
const INITIAL_SPEED = 120; // ms per tick

function randomFoodPosition(snake) {
  const taken = new Set(snake.map(p => `${p.x},${p.y}`));
  while (true) {
    const x = Math.floor(Math.random() * GRID_WIDTH);
    const y = Math.floor(Math.random() * GRID_HEIGHT);
    if (!taken.has(`${x},${y}`)) return { x, y };
  }
}

export default function SnakeGame() {
  const canvasRef = useRef(null);
  const [snake, setSnake] = useState([
    { x: 8, y: 10 },
    { x: 7, y: 10 },
    { x: 6, y: 10 }
  ]);
  const [dir, setDir] = useState({ x: 1, y: 0 }); // moving right
  const [nextDir, setNextDir] = useState(dir);
  const [food, setFood] = useState(() => randomFoodPosition(snake));
  const [running, setRunning] = useState(false);
  const [speed, setSpeed] = useState(INITIAL_SPEED);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const tickRef = useRef(null);
  const touchStartRef = useRef(null);

  // Draw
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = GRID_WIDTH * CELL_SIZE;
    canvas.height = GRID_HEIGHT * CELL_SIZE;
    const ctx = canvas.getContext("2d");

    // background
    ctx.fillStyle = "#0f172a"; // slate-900
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // grid (subtle)
    ctx.strokeStyle = "rgba(255,255,255,0.03)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= GRID_WIDTH; x++) {
      ctx.beginPath();
      ctx.moveTo(x * CELL_SIZE, 0);
      ctx.lineTo(x * CELL_SIZE, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y <= GRID_HEIGHT; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * CELL_SIZE);
      ctx.lineTo(canvas.width, y * CELL_SIZE);
      ctx.stroke();
    }

    // food
    ctx.fillStyle = "#ef4444"; // red-500
    ctx.fillRect(food.x * CELL_SIZE + 2, food.y * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);

    // snake
    for (let i = 0; i < snake.length; i++) {
      const p = snake[i];
      if (i === 0) ctx.fillStyle = "#34d399"; // head - green-400
      else ctx.fillStyle = "#10b981"; // body - green-500
      ctx.fillRect(p.x * CELL_SIZE + 1, p.y * CELL_SIZE + 1, CELL_SIZE - 2, CELL_SIZE - 2);

      // subtle eye on head
      if (i === 0) {
        ctx.fillStyle = "#052e24";
        const eyeSize = Math.max(2, Math.floor(CELL_SIZE / 6));
        ctx.fillRect(p.x * CELL_SIZE + 3, p.y * CELL_SIZE + 4, eyeSize, eyeSize);
      }
    }

  }, [snake, food]);

  // Game tick
  useEffect(() => {
    if (!running || gameOver) return;
    function tick() {
      setDir(prev => {
        // apply queued direction but prevent reversing
        const nd = nextDir;
        if (nd.x === -prev.x && nd.y === -prev.y) return prev; // prevent 180
        return nd;
      });

      setSnake(prev => {
        const head = prev[0];
        const newHead = { x: head.x + dir.x, y: head.y + dir.y };

        // wrap around edges (change to collision to die instead if you prefer)
        if (newHead.x < 0) newHead.x = GRID_WIDTH - 1;
        if (newHead.x >= GRID_WIDTH) newHead.x = 0;
        if (newHead.y < 0) newHead.y = GRID_HEIGHT - 1;
        if (newHead.y >= GRID_HEIGHT) newHead.y = 0;

        // collision with self?
        for (let i = 0; i < prev.length; i++) {
          if (prev[i].x === newHead.x && prev[i].y === newHead.y) {
            // game over
            setRunning(false);
            setGameOver(true);
            return prev;
          }
        }

        let grew = false;
        if (newHead.x === food.x && newHead.y === food.y) {
          grew = true;
          setFood(randomFoodPosition([newHead, ...prev]));
          setScore(s => s + 1);
          // speed up slightly
          setSpeed(s => Math.max(40, s - 4));
        }

        const newSnake = [newHead, ...prev];
        if (!grew) newSnake.pop();
        return newSnake;
      });
    }

    tickRef.current = setInterval(tick, speed);
    return () => clearInterval(tickRef.current);
  }, [running, dir, nextDir, food, speed, gameOver]);

  // Keep dir and nextDir in sync when dir changes (from tick applying nextDir)
  useEffect(() => {
    setNextDir(dir);
  }, [dir]);

  // keyboard controls
  useEffect(() => {
    function onKey(e) {
      if (gameOver) return;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        const map = {
          ArrowUp: { x: 0, y: -1 },
          ArrowDown: { x: 0, y: 1 },
          ArrowLeft: { x: -1, y: 0 },
          ArrowRight: { x: 1, y: 0 }
        };
        const nd = map[e.key];
        // queue next direction
        setNextDir(prev => {
          // prevent reversing
          if (nd.x === -prev.x && nd.y === -prev.y) return prev;
          return nd;
        });
      }
      if (e.key === " ") {
        e.preventDefault();
        toggleRunning();
      }
      if (e.key.toLowerCase() === "r") restart();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [gameOver]);

  // touch handlers for mobile swipe
  function onTouchStart(e) {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  }
  function onTouchEnd(e) {
    const start = touchStartRef.current;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return; // tap/noise
    if (Math.abs(dx) > Math.abs(dy)) {
      // horizontal
      if (dx > 0) changeDirection({ x: 1, y: 0 });
      else changeDirection({ x: -1, y: 0 });
    } else {
      // vertical
      if (dy > 0) changeDirection({ x: 0, y: 1 });
      else changeDirection({ x: 0, y: -1 });
    }
  }

  function changeDirection(d) {
    setNextDir(prev => {
      if (d.x === -prev.x && d.y === -prev.y) return prev;
      return d;
    });
  }

  function toggleRunning() {
    if (gameOver) return;
    setRunning(r => !r);
  }

  function restart() {
    setSnake([
      { x: 8, y: 10 },
      { x: 7, y: 10 },
      { x: 6, y: 10 }
    ]);
    setDir({ x: 1, y: 0 });
    setNextDir({ x: 1, y: 0 });
    setFood(randomFoodPosition([{ x: 8, y: 10 }, { x: 7, y: 10 }, { x: 6, y: 10 }]));
    setScore(0);
    setSpeed(INITIAL_SPEED);
    setGameOver(false);
    setRunning(true);
  }

  // small control buttons for mobile
  const ControlButton = ({ label, onClick }) => (
    <button
      onClick={onClick}
      className="px-3 py-2 rounded-lg shadow-md border border-slate-700 bg-slate-800 text-white text-sm"
    >
      {label}
    </button>
  );

  return (
    <div className="w-full min-h-screen flex items-center justify-center bg-slate-900 p-6">
      <div className="max-w-3xl w-full grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 flex flex-col items-center gap-4">
          <div className="rounded-2xl shadow-2xl p-4 bg-gradient-to-br from-slate-800 to-slate-700">
            <canvas
              ref={canvasRef}
              onTouchStart={onTouchStart}
              onTouchEnd={onTouchEnd}
              className="block touch-none rounded-lg"
            />
          </div>

          <div className="flex gap-3 items-center">
            <ControlButton label={running ? "Pause" : gameOver ? "Game Over" : "Start"} onClick={toggleRunning} />
            <ControlButton label="Restart (R)" onClick={restart} />
            <div className="text-slate-300 text-sm">Speed: {(1000 / speed).toFixed(2)} tps</div>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-2 md:hidden">
            <button onClick={() => changeDirection({ x: 0, y: -1 })} className="py-3 rounded bg-slate-800 border border-slate-700 text-white">↑</button>
            <button onClick={() => changeDirection({ x: -1, y: 0 })} className="py-3 rounded bg-slate-800 border border-slate-700 text-white">←</button>
            <button onClick={() => changeDirection({ x: 1, y: 0 })} className="py-3 rounded bg-slate-800 border border-slate-700 text-white">→</button>
            <div />
            <button onClick={() => changeDirection({ x: 0, y: 1 })} className="py-3 rounded bg-slate-800 border border-slate-700 text-white">↓</button>
            <div />
          </div>
        </div>

        <div className="p-4 rounded-2xl shadow-inner bg-slate-800 flex flex-col gap-4">
          <h2 className="text-xl font-semibold text-white">Snake</h2>
          <div className="text-slate-300">Score: <span className="font-mono text-white">{score}</span></div>
          <div className="text-slate-300">Length: <span className="font-mono text-white">{snake.length}</span></div>
          <div className="text-slate-300">Controls: Arrow keys / swipe (mobile) / R = restart</div>

          {gameOver && (
            <div className="p-3 bg-slate-700 rounded text-center">
              <div className="text-red-300 font-bold">Game Over</div>
              <div className="text-slate-300">Final score: {score}</div>
              <button onClick={restart} className="mt-2 px-3 py-2 rounded bg-emerald-500 text-black font-semibold">Play again</button>
            </div>
          )}

          <div className="mt-auto text-xs text-slate-400">
            Tips: The snake wraps at edges. Eat red squares to grow. Speed increases slightly on each food.
          </div>
        </div>
      </div>
    </div>
  );
}
