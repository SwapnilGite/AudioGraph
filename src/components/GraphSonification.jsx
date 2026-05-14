import React, { useEffect, useRef, useState } from "react";
import { evaluate } from "mathjs";
import "./WaveVisualizer.css";

export default function GraphSonification() {
  const canvasRef = useRef(null);

  const WIDTH = 1000;
  const HEIGHT = 500;

  const [isPlaying, setIsPlaying] = useState(false);

  const animationRef = useRef(null);

  const audioContextRef = useRef(null);
  const oscillatorRef = useRef(null);

  const [functions, setFunctions] = useState([
    {
      id: 1,
      equation: "sin(a*x)",
      variableDefinitions: "a=2,t=0",
      constraint: "-5 < x < 5",
      color: "#00ff99",
    },
  ]);

  useEffect(() => {
    drawGraph();
  }, [functions]);

  const addFunction = () => {
    setFunctions([
      ...functions,
      {
        id: Date.now(),
        equation: "",
        variableDefinitions: "",
        constraint: "",
        color: "#ffcc00",
      },
    ]);
  };

  const removeFunction = (id) => {
    setFunctions(functions.filter((fn) => fn.id !== id));
  };

  const updateFunction = (id, field, value) => {
    setFunctions(
      functions.map((fn) =>
        fn.id === id
          ? {
            ...fn,
            [field]: value,
          }
          : fn
      )
    );
  };

  const parseVariables = (variableString) => {
    const vars = {};

    if (!variableString.trim()) {
      return vars;
    }

    const pairs = variableString.split(",");

    pairs.forEach((pair) => {
      const [key, value] = pair.split("=");

      if (key && value) {
        vars[key.trim()] = Number(value.trim());
      }
    });

    return vars;
  };

  const isConstraintSatisfied = (
    constraint,
    scope
  ) => {

    if (!constraint.trim()) {
      return true;
    }

    try {

      // convert JS-style operators
      const normalizedConstraint =
        constraint
          .replace(/&&/g, " and ")
          .replace(/\|\|/g, " or ");

      const result = evaluate(
        normalizedConstraint,
        scope
      );

      return Boolean(result);

    } catch (err) {

      console.log(
        "Constraint Error:",
        err
      );

      return false;
    }
  };

  const drawGrid = (ctx) => {
    ctx.strokeStyle = "#1f1f1f";
    ctx.lineWidth = 1;

    for (let x = 0; x < WIDTH; x += 50) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, HEIGHT);
      ctx.stroke();
    }

    for (let y = 0; y < HEIGHT; y += 50) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }
  };

  const drawAxes = (ctx) => {
    ctx.strokeStyle = "#555";
    ctx.lineWidth = 1.5;

    // x-axis
    ctx.beginPath();
    ctx.moveTo(0, HEIGHT / 2);
    ctx.lineTo(WIDTH, HEIGHT / 2);
    ctx.stroke();

    // y-axis
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2, 0);
    ctx.lineTo(WIDTH / 2, HEIGHT);
    ctx.stroke();
  };

  const getConstraintRange = (
    constraint,
    userVariables
  ) => {

    let minX = -10;
    let maxX = 10;

    if (!constraint.trim()) {
      return { minX, maxX };
    }

    try {

      // normalize operators
      const normalized =
        constraint
          .replace(/&&/g, " and ")
          .replace(/\|\|/g, " or ");

      // brute force scan
      let firstValid = null;
      let lastValid = null;

      for (
        let x = -50;
        x <= 50;
        x += 0.1
      ) {

        const scope = {
          x,
          ...userVariables,
        };

        const allowed = evaluate(
          normalized,
          scope
        );

        if (allowed) {

          if (firstValid === null) {
            firstValid = x;
          }

          lastValid = x;
        }
      }

      if (
        firstValid !== null &&
        lastValid !== null
      ) {
        minX = firstValid;
        maxX = lastValid;
      }

    } catch (err) {
      console.log(err);
    }

    return { minX, maxX };
  };


  const drawGraph = (time = 0) => {
    const canvas = canvasRef.current;

    if (!canvas) return;

    const ctx = canvas.getContext("2d");

    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    drawGrid(ctx);
    drawAxes(ctx);

    functions.forEach((fn) => {
      if (!fn.equation.trim()) return;

      const userVariables = parseVariables(
        fn.variableDefinitions
      );

      ctx.beginPath();
      ctx.strokeStyle = fn.color;
      ctx.lineWidth = 2;

      let firstPoint = true;

      for (let px = 0; px < WIDTH; px++) {
        const x = (px - WIDTH / 2) / 50;

        const scope = {
          x,
          ...userVariables,
        };

        let y;

        try {
          const allowed =
            isConstraintSatisfied(
              fn.constraint,
              scope
            );

          if (!allowed) {
            firstPoint = true;
            continue;
          }

          y = evaluate(
            fn.equation,
            scope
          );

          if (!isFinite(y)) {
            firstPoint = true;
            continue;
          }
        } catch {
          firstPoint = true;
          continue;
        }

        const py =
          HEIGHT / 2 - y * 50;

        if (firstPoint) {
          ctx.moveTo(px, py);
          firstPoint = false;
        } else {
          ctx.lineTo(px, py);
        }
      }

      ctx.stroke();

      // MOVING POINT
      if (time > 0) {

        try {

          const {
            minX,
            maxX
          } = getConstraintRange(
            fn.constraint,
            userVariables
          );

          const range =
            maxX - minX;

          const movingX =
            minX +
            ((time * 2) % range);

          const scope = {
            x: movingX,
            ...userVariables,
          };

          const allowed =
            isConstraintSatisfied(
              fn.constraint,
              scope
            );

          if (allowed) {

            const movingY = evaluate(
              fn.equation,
              scope
            );

            if (
              isFinite(movingY) &&
              Math.abs(movingY) < 100
            ) {

              const canvasX =
                WIDTH / 2 + movingX * 50;

              const canvasY =
                HEIGHT / 2 - movingY * 50;

              ctx.save();

              ctx.beginPath();

              ctx.arc(
                canvasX,
                canvasY,
                12,
                0,
                Math.PI * 2
              );

              ctx.fillStyle = "#ffffff";

              ctx.shadowColor = fn.color;

              ctx.shadowBlur = 25;

              ctx.fill();

              ctx.restore();
            }
          }

        } catch (err) {
          console.log(err);
        }
      }
    });
  };

  // AUDIO + ANIMATION

  const startAudio = async () => {
    setIsPlaying(true);

    const AudioContext =
      window.AudioContext ||
      window.webkitAudioContext;

    const audioContext =
      new AudioContext();

    audioContextRef.current =
      audioContext;

    const oscillator =
      audioContext.createOscillator();

    const gainNode =
      audioContext.createGain();

    oscillator.type = "sine";

    oscillator.frequency.value = 440;

    gainNode.gain.value = 0.1;

    oscillator.connect(gainNode);

    gainNode.connect(
      audioContext.destination
    );

    oscillator.start();

    oscillatorRef.current =
      oscillator;

    animatePoint();
  };

  const stopAudio = () => {
    setIsPlaying(false);

    if (oscillatorRef.current) {
      oscillatorRef.current.stop();
    }

    if (audioContextRef.current) {
      audioContextRef.current.close();
    }

    cancelAnimationFrame(
      animationRef.current
    );

    drawGraph();
  };

  const togglePlayback = () => {
    if (isPlaying) {
      stopAudio();
    } else {
      startAudio();
    }
  };

  const animatePoint = () => {

    let time = 0;

    const animate = () => {

      drawGraph(time);

      // FIRST FUNCTION ONLY
      const fn = functions[0];

      if (fn) {

        try {

          const userVariables =
            parseVariables(
              fn.variableDefinitions
            );

          const {
            minX,
            maxX
          } = getConstraintRange(
            fn.constraint,
            userVariables
          );

          const range =
            maxX - minX;

          const movingX =
            minX +
            ((time * 2) % range);

          const scope = {
            x: movingX,
            ...userVariables,
          };

          const y = evaluate(
            fn.equation,
            scope
          );

          if (
            isFinite(y) &&
            oscillatorRef.current
          ) {

            // map graph value -> sound frequency

            const frequency =
              220 + y * 100;

            oscillatorRef.current.frequency.value =
              Math.max(50, frequency);
          }

        } catch (err) {
          console.log(err);
        }
      }

      time += 0.02;

      animationRef.current =
        requestAnimationFrame(
          animate
        );
    };

    animate();
  };

  return (
    <div className="page">
      <div className="card">
        <div className="header">
          <h1 className="title">
            Wave Equation Lab
          </h1>

          <p className="subtitle">
            Plot equations with variables
            and constraints
          </p>
        </div>

        <div className="sidebar">
          <div className="controls">
            <button
              className="play-btn"
              onClick={togglePlayback}
            >
              {isPlaying
                ? "Stop"
                : "Play"}
            </button>
          </div>

          <div className="function-list">
            {functions.map((fn) => (
              <div
                className="function-card"
                key={fn.id}
              >
                <div className="top-row">
                  <input
                    type="text"
                    value={fn.equation}
                    placeholder="Equation → sin(a*x)"
                    onChange={(e) =>
                      updateFunction(
                        fn.id,
                        "equation",
                        e.target.value
                      )
                    }
                    className="input equation-input"
                  />

                  <input
                    type="text"
                    value={
                      fn.variableDefinitions
                    }
                    placeholder="Variables → a=2,t=0"
                    onChange={(e) =>
                      updateFunction(
                        fn.id,
                        "variableDefinitions",
                        e.target.value
                      )
                    }
                    className="input variable-input"
                  />
                </div>

                <div className="bottom-row">
                  <input
                    type="text"
                    value={fn.constraint}
                    placeholder="Constraint → x > -5 && x < 5"
                    onChange={(e) =>
                      updateFunction(
                        fn.id,
                        "constraint",
                        e.target.value
                      )
                    }
                    className="input constraint-input"
                  />

                  <input
                    type="color"
                    value={fn.color}
                    onChange={(e) =>
                      updateFunction(
                        fn.id,
                        "color",
                        e.target.value
                      )
                    }
                    className="color-picker"
                  />

                  <button
                    className="delete-btn"
                    onClick={() =>
                      removeFunction(fn.id)
                    }
                  >
                    ×
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            className="add-btn"
            onClick={addFunction}
          >
            + Add Function
          </button>

          <div className="examples">
            <div className="example-title">
              Examples
            </div>

            <div>
              Equation → sin(a*x)
            </div>

            <div>
              Variables → a=3
            </div>

            <div>
              Constraint → -5 &lt; x
              &lt; 5
            </div>

            <br />

            <div>
              Equation → x^2
            </div>

            <div>
              Constraint → x &lt; 2
            </div>
          </div>
        </div>

        <div className="visualizer-panel">
          <canvas
            ref={canvasRef}
            width={WIDTH}
            height={HEIGHT}
            className="graph-canvas"
          />
        </div>
      </div>
    </div>
  );
}