import React, {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  create,
  all,
} from "mathjs";

import "./WaveVisualizer.css";

const math = create(all);

export default function WaveformSynthesis() {

  const canvasRef = useRef(null);

  const animationRef = useRef(null);

  const audioContextRef = useRef(null);

  const processorRef = useRef(null);

  const playbackStartRef = useRef(0);

  const WIDTH = 1000;
  const HEIGHT = 500;

  // visible waveform duration
  const timeWindow = 0.01;

  const [isPlaying, setIsPlaying] =
    useState(false);

  const [functions, setFunctions] =
    useState([
      {
        id: 1,
        equation:
          "sin(2*pi*440*t)",
        variableDefinitions: "",
        color: "#00ff99",
      },
    ]);

  useEffect(() => {
    drawGraph(0);
  }, [functions]);

  // =========================
  // INPUT HANDLING
  // =========================

  const updateFunction = (
    id,
    field,
    value
  ) => {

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

  const addFunction = () => {

    setFunctions([
      ...functions,
      {
        id: Date.now(),
        equation: "",
        variableDefinitions: "",
        color: "#ffcc00",
      },
    ]);
  };

  const removeFunction = (id) => {

    setFunctions(
      functions.filter(
        (fn) => fn.id !== id
      )
    );
  };

  const parseVariables = (
    variableString
  ) => {

    const vars = {};

    if (!variableString.trim()) {
      return vars;
    }

    const pairs =
      variableString.split(",");

    pairs.forEach((pair) => {

      const [key, value] =
        pair.split("=");

      if (key && value) {

        vars[key.trim()] =
          Number(value.trim());
      }
    });

    return vars;
  };

  // =========================
  // GRID
  // =========================

  const drawGrid = (ctx) => {

    ctx.strokeStyle = "#1f1f1f";

    ctx.lineWidth = 1;

    for (
      let x = 0;
      x < WIDTH;
      x += 50
    ) {

      ctx.beginPath();

      ctx.moveTo(x, 0);

      ctx.lineTo(x, HEIGHT);

      ctx.stroke();
    }

    for (
      let y = 0;
      y < HEIGHT;
      y += 50
    ) {

      ctx.beginPath();

      ctx.moveTo(0, y);

      ctx.lineTo(WIDTH, y);

      ctx.stroke();
    }
  };

  const drawAxes = (ctx) => {

    ctx.strokeStyle = "#555";

    ctx.lineWidth = 1.5;

    // horizontal center axis
    ctx.beginPath();

    ctx.moveTo(0, HEIGHT / 2);

    ctx.lineTo(
      WIDTH,
      HEIGHT / 2
    );

    ctx.stroke();
  };

  // =========================
  // DRAW GRAPH
  // =========================

  const drawGraph = (
    currentTime = 0
  ) => {

    const canvas =
      canvasRef.current;

    if (!canvas) return;

    const ctx =
      canvas.getContext("2d");

    ctx.clearRect(
      0,
      0,
      WIDTH,
      HEIGHT
    );

    drawGrid(ctx);

    drawAxes(ctx);

    functions.forEach((fn) => {

      if (!fn.equation.trim()) {
        return;
      }

      const userVariables =
        parseVariables(
          fn.variableDefinitions
        );

      // =====================
      // WAVEFORM
      // =====================

      ctx.beginPath();

      ctx.strokeStyle =
        fn.color;

      ctx.lineWidth = 2;

      let started = false;

      for (
        let px = 0;
        px < WIDTH;
        px++
      ) {

        // scrolling waveform
        const t =
          currentTime
          +
          (px / WIDTH)
          * timeWindow;

        const scope = {
          t,
          ...userVariables,
        };

        let y = 0;

        try {

          y =
            math.evaluate(
              fn.equation,
              scope
            );

        } catch {
          continue;
        }

        if (!isFinite(y)) {
          continue;
        }

        const py =
          HEIGHT / 2
          - y * 140;

        if (!started) {

          ctx.moveTo(px, py);

          started = true;

        } else {

          ctx.lineTo(px, py);
        }
      }

      ctx.stroke();

      // =====================
      // MOVING DOT
      // =====================

      if (isPlaying) {

        try {

          const movingT =
            currentTime
            % timeWindow;

          const scope = {
            t: currentTime,
            ...userVariables,
          };

          const y =
            math.evaluate(
              fn.equation,
              scope
            );

          const canvasX =
            (movingT / timeWindow)
            * WIDTH;

          const canvasY =
            HEIGHT / 2
            - y * 140;

          ctx.beginPath();

          ctx.arc(
            canvasX,
            canvasY,
            10,
            0,
            Math.PI * 2
          );

          ctx.fillStyle =
            "white";

          ctx.shadowColor =
            fn.color;

          ctx.shadowBlur = 20;

          ctx.fill();

          ctx.shadowBlur = 0;

        } catch {}
      }
    });
  };

  // =========================
  // REALTIME AUDIO
  // =========================

  const startAudio = async () => {

    setIsPlaying(true);

    const AudioContext =
      window.AudioContext ||
      window.webkitAudioContext;

    const audioContext =
      new AudioContext();

    await audioContext.resume();

    audioContextRef.current =
      audioContext;

    playbackStartRef.current =
      audioContext.currentTime;

    // realtime processor
    const processor =
      audioContext.createScriptProcessor(
        1024,
        0,
        1
      );

    processor.onaudioprocess = (
      event
    ) => {

      const output =
        event.outputBuffer.getChannelData(0);

      const fn = functions[0];

      if (!fn) return;

      const userVariables =
        parseVariables(
          fn.variableDefinitions
        );

      for (
        let i = 0;
        i < output.length;
        i++
      ) {

        // realtime continuous time
        const t =
          audioContext.currentTime
          +
          i /
            audioContext.sampleRate;

        const scope = {
          t,
          ...userVariables,
        };

        let sample = 0;

        try {

          sample =
            math.evaluate(
              fn.equation,
              scope
            );

        } catch {}

        if (!isFinite(sample)) {
          sample = 0;
        }

        // clamp
        sample = Math.max(
          -1,
          Math.min(1, sample)
        );

        // volume
        output[i] =
          sample * 0.2;
      }
    };

    processor.connect(
      audioContext.destination
    );

    processorRef.current =
      processor;

    animate();
  };

  const stopAudio = () => {

    setIsPlaying(false);

    if (processorRef.current) {

      try {

        processorRef.current.disconnect();

      } catch {}
    }

    if (
      audioContextRef.current
    ) {

      audioContextRef.current.close();
    }

    cancelAnimationFrame(
      animationRef.current
    );

    drawGraph(0);
  };

  const togglePlayback = () => {

    if (isPlaying) {

      stopAudio();

    } else {

      startAudio();
    }
  };

  // =========================
  // ANIMATION LOOP
  // =========================

  const animate = () => {

    const frame = () => {

      if (
        !audioContextRef.current
      ) {
        return;
      }

      const currentTime =
        audioContextRef.current
          .currentTime
        -
        playbackStartRef.current;

      drawGraph(currentTime);

      animationRef.current =
        requestAnimationFrame(
          frame
        );
    };

    frame();
  };

  // =========================
  // UI
  // =========================

  return (
    <div className="page">

      <div className="card">

        <div className="header">

          <h1 className="title">
            Wave Equation Lab
          </h1>

          <p className="subtitle">
            Realtime Audio Synthesis
          </p>

        </div>

        <div className="sidebar">

          <div className="controls">

            <button
              className="play-btn"
              onClick={togglePlayback}
            >
              {
                isPlaying
                  ? "Stop"
                  : "Play"
              }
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
                    placeholder="sin(2*pi*440*t)"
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
                    placeholder="freq=440"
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
              Example Equations
            </div>

            <div>
              sin(2*pi*440*t)
            </div>

            <div>
              sin(
              2*pi*
              (440 + 40*sin(2*pi*5*t))
              * t
              )
            </div>

            <div>
              sign(
              sin(2*pi*110*t)
              )
            </div>

            <div>
              sin(
              2*pi*220*t
              +
              8*sin(2*pi*4*t)
              )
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