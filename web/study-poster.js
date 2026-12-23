// Shared by the editor, the offline reader and the print pack. Only the built-in
// drawing engine supplies the geometry. The caller supplies validated scene data.
export function posterPress(engine) {
  const series = {
    imprint: [
      "OVERPRINT",
      "套印之间，",
      "光谱浮现。",
      "两组曲线错开一点，便有了第三种纹理。",
    ],
    voiceprint: [
      "WAVEFORM",
      "把声音",
      "印在纸上。",
      "波峰向前，三种颜色记下同一声回响。",
    ],
    resonance: [
      "RESONANCE",
      "一圈回声，",
      "三重起伏。",
      "沿环面逐次取样，把每个截面留在纸上。",
    ],
    "phase-lock": [
      "PHASE",
      "同一节拍，",
      "两种步调。",
      "只改变相位，观察两条曲线何时相遇。",
    ],
    pleats: [
      "FOLDS",
      "纸有多薄，",
      "山就有多轻。",
      "横线与纵线沿同一张曲面起伏。",
    ],
    alias: [
      "SAMPLING",
      "同一组点，",
      "两条波。",
      "在取样点之间，信号还可能怎样变化？",
    ],
    enamel: [
      "LIGHT STUDIES",
      "转过一个角度，",
      "光就换了位置。",
      "光源不动，对照两个环面上的明暗交界。",
    ],
    grating: [
      "TYPE IN MOTION",
      "让文字",
      "穿过光栅。",
      "线距随波峰收紧，字面上的暗纹开始游动。",
    ],
    currents: [
      "CURRENTS",
      "线条有了",
      "流向。",
      "跟着一束示踪线穿过两个旋涡。",
    ],
    mobius: [
      "MÖBIUS",
      "沿着边走，",
      "要走几圈？",
      "一次半扭转，把两条边连成同一条线。",
    ],
    caustic: [
      "REFRACTION",
      "让一束光",
      "画出焦散。",
      "光线穿过圆盘，在第二次折射后聚拢。",
    ],
    relief: [
      "GLYPH FIELD",
      "用字符",
      "刻出地形。",
      "每一个字的明暗，都来自波面上的一点。",
    ],
    letterpress: [
      "LETTERPRESS",
      "一行字的",
      "聚与散。",
      "从字形取点，把字母还给它原来的位置。",
    ],
    weave: [
      "WEAVE",
      "一段圆弧，",
      "织成一面。",
      "轻移相邻单元，顺着弧线寻找连续的纹样。",
    ],
    contours: [
      "CONTOURS",
      "让公式",
      "起伏成形。",
      "一组参数曲线把相位的差异铺成纹理。",
    ],
    framechange: [
      "ROTATION",
      "坐标变了，",
      "向量呢？",
      "沿同一条时间轴对照旋转与换基。",
    ],
    passage: [
      "PASSAGE",
      "从一点",
      "到一个结。",
      "让两个方向上的振动在平面里相遇。",
    ],
    bisect: [
      "BISECTION",
      "每次排除",
      "一半。",
      "从十六个有序位置出发，看候选区间逐步收窄。",
    ],
  };
  const formats = {
    portrait: [1080, 1350, "竖版海报", "4 ∶ 5"],
    square: [1080, 1080, "方形配图", "1 ∶ 1"],
    wide: [1920, 1080, "发布封面", "16 ∶ 9"],
  };
  const palettes = {
    paper: ["暖纸", "#f6f1e5", "#0d3233", "#b1391e"],
    night: ["夜幕", "#0c1b26", "#f6efdc", "#ffac71"],
    red: ["朱砂", "#ed4a29", "#181919", "#fff3dd"],
    blue: ["群青", "#173abe", "#f9f6ea", "#d1fd80"],
    pine: ["松墨", "#093832", "#f1efdb", "#93e2c1"],
  };
  const fonts = {
    serif: "'Noto Serif CJK SC','Songti SC',SimSun,serif",
    sans: "'Noto Sans CJK SC','PingFang SC','Microsoft YaHei',sans-serif",
    word: "Georgia,'Liberation Serif','Noto Serif CJK SC',serif",
    mono: "'DejaVu Sans Mono','SFMono-Regular','Noto Sans CJK SC',monospace",
  };
  const clean = (v) =>
    String(v ?? "")
      .replace(/[\u0000-\u001f]/g, " ")
      .trim();
  const escape = (s) =>
    clean(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const round = (v) => Math.round(v * 100) / 100;
  const two = (v) => String(v).padStart(2, "0");
  const clock = (t) => t.toFixed(2).padStart(5, "0");
  // Headlines and captions are plain, editable text in the resulting SVG.
  // Leave room for CJK punctuation and for wider system fallback faces.
  const units = (s) =>
    [...s].reduce(
      (a, c) =>
        a +
        (/[\x20-\x7e]/.test(c)
          ? /[W@%M]/.test(c)
            ? 1
            : /[ .ilI]/.test(c)
              ? 0.36
              : 0.69
          : 1.01),
      0,
    );
  function prepare(id, d, state) {
    const s = { ...engine.initial(d), ...state },
      key = id.replace(/^case-/, "");
    const duration = d.duration ?? 10,
      step = duration / 3;
    const stamp = (v) => Math.round(v * 100) / 100;
    const additional = [1, 2]
      .map((i) => stamp((s.time + i * step) % duration))
      .sort((a, b) => a - b);
    // The viewport comes from the built-in 1000 unit SVG, never from a file.
    const art = (t) => {
      const src = engine.svg(d, { ...s, time: t });
      const start = src.indexOf("<rect ");
      if (start < 0 || !src.endsWith("</svg>"))
        throw Error("画面缺少矢量图层。");
      return {
        t,
        body: src.slice(start, -6),
        h: round(1000 / (d.aspect ?? 1.8)),
      };
    };
    const hero = art(s.time),
      studies = [];
    for (const t of additional) {
      // Custom timelines can have quiet intervals. Never invent a missing frame.
      try {
        studies.push(art(t));
      } catch {
        studies.push(null);
      }
    }
    const [seriesName, heading, line, description] = series[key] ?? [
      "FORM STUDIES",
      d.label,
      "图形研究",
      "取自同一动画的三个时刻。",
    ];
    const defaults = {
      brand: "VibeNotes",
      caption: d.label,
      series: seriesName,
      heading,
      line,
      description,
    };
    const number = two(Math.max(0, Object.keys(series).indexOf(key) + 1));
    const theme =
      key === "imprint"
        ? "red"
        : key === "enamel"
          ? "blue"
          : [
                "voiceprint",
                "enamel",
                "currents",
                "caustic",
                "letterpress",
                "contours",
                "passage",
                "bisect",
              ].includes(key)
            ? "night"
            : key === "phase-lock"
              ? "pine"
              : "paper";
    const layout = [
      "imprint",
      "voiceprint",
      "resonance",
      "pleats",
      "grating",
      "letterpress",
    ].includes(key)
      ? "campaign"
      : "study";
    function render(
      format = "portrait",
      tone = theme,
      copy = defaults,
      face = "serif",
      mode = layout,
    ) {
      const [W, H] = formats[format],
        [, bg, ink, accent] = palettes[tone];
      const wide = format === "wide",
        square = format === "square",
        x = wide ? 80 : 56,
        edge = W - x;
      const fields = Object.fromEntries(
        Object.entries(defaults).map(([k, t]) => [k, clean(copy[k] ?? t)]),
      );
      const parts = [];
      const push = (v) => parts.push(v);
      const rule = (x1, y1, x2, y2, w = 1, color = ink, a = 1) =>
        push(
          `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${color}" stroke-width="${w}" opacity="${round(a)}"/>`,
        );
      const rect = (x, y, w, h, c) =>
        push(
          `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`,
        );
      const text = (
        value,
        x,
        y,
        size,
        width,
        color = ink,
        font = "sans",
        weight = 500,
        spacing = 0,
        anchor = "start",
      ) => {
        const v = clean(value);
        if (!v) return;
        const fs = round(
          Math.min(
            size,
            width / (units(v) + Math.max(spacing, 0) * [...v].length),
          ),
        );
        push(
          `<text x="${x}" y="${y}" fill="${color}" font-family="${fonts[font]}" font-weight="${weight}" font-size="${fs}" letter-spacing="${round(spacing * fs)}" text-anchor="${anchor}">${escape(v)}</text>`,
        );
      };
      const frame = (a, x, y, w, h, detail = false) => {
        // Keep the principal frame intact even for tall or extra-wide diagrams.
        const crop = detail && a.h > 300 && a.h < 750;
        const width = crop ? 620 : 1000,
          height = crop ? Math.min(a.h, 0.51 * width) : a.h;
        const origin =
          key === "imprint"
            ? 0.687
            : key === "resonance"
              ? 0.61
              : key === "enamel"
                ? a === studies[0]
                  ? 0.32
                  : 0.68
                : 0.5;
        const left = crop
          ? Math.min(1000 - width, Math.max(0, 1000 * origin - width / 2))
          : 0;
        const box = [
          left,
          round((a.h - height) / 2),
          width,
          round(height),
        ].join(" ");
        const back = d.background;
        rect(x, y, w, h, back);
        push(
          `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${box}" overflow="hidden" preserveAspectRatio="xMidYMid ${crop ? "slice" : "meet"}">${a.body}</svg>`,
        );
      };
      const gauge = (cx, cy, r) => {
        const angle = (Math.PI * 2 * s.time) / duration;
        for (let i = 0; i < 72; i++) {
          const a = (Math.PI * i) / 36,
            l = i % 6 ? r * 0.09 : r * 0.17,
            v = (t) => [
              round(cx + Math.sin(a) * t),
              round(cy - Math.cos(a) * t),
            ];
          rule(
            ...v(r - l),
            ...v(r),
            i % 6 ? 1.8 : 3,
            a <= angle ? accent : ink,
            a <= angle ? 1 : 0.39,
          );
        }
        push(
          `<circle cx="${round(cx + Math.sin(angle) * r * 0.76)}" cy="${round(cy - Math.cos(angle) * r * 0.76)}" r="${round(r * 0.046)}" fill="${accent}"/>`,
        );
        text(
          clock(s.time) + " s",
          cx,
          cy + r * 0.065,
          r * 0.312,
          r * 1.42,
          ink,
          "mono",
          600,
          -0.04,
          "middle",
        );
        text(
          "共 " + duration + " 秒",
          cx,
          cy + r * 0.35,
          r * 0.165,
          r * 1.05,
          ink,
          "sans",
          500,
          0.03,
          "middle",
        );
      };
      const meter = (x, y, w) => {
        const q = d.parameter,
          f = q ? (s.value - q.min) / (q.max - q.min) : s.time / duration;
        const label = q ? q.label : "播放进度",
          value = q
            ? Number(s.value.toFixed(4)) + (q.unit || "")
            : round(f * 100) + "%";
        text(label, x, y, wide ? 25 : 20, w * 0.59, ink, "sans", 600, 0.015);
        text(
          value,
          x + w,
          y,
          wide ? 29 : 22,
          w * 0.4,
          ink,
          "mono",
          700,
          0,
          "end",
        );
        rule(x, y + 22, x + w, y + 22, 1.6, ink, 0.4);
        for (let i = 0; i <= 40; i++)
          rule(
            x + (w * i) / 40,
            y + 22,
            x + (w * i) / 40,
            y + (i % 5 === 0 ? 35 : 29),
            1.4,
            ink,
            0.64,
          );
        rule(x, y + 22, x + w * f, y + 22, 3.8, accent);
        rect(x + w * f - 4, y + 14, 8, 20, accent);
      };
      const details = (x, y, w, h) => {
        const gap = wide ? 25 : 17,
          bw = (w - gap) / 2;
        for (let i = 0; i < 2; i++) {
          const xx = x + i * (bw + gap),
            a = studies[i];
          if (a) frame(a, xx, y, bw, h, true);
          else {
            rule(xx, y, xx + bw, y);
            text("此刻图层未显现", xx, y + h * 0.58, 20, bw);
          }
          text(
            (i ? "C" : "B") +
              "   /   " +
              (a && a.h > 300 && a.h < 750 ? "局部" : "画面"),
            xx,
            y + h + 30,
            wide ? 22 : 18,
            bw * 0.57,
            ink,
            "sans",
            600,
            0.04,
          );
          text(
            clock(additional[i]) + " s",
            xx + bw,
            y + h + 30,
            wide ? 22 : 18,
            bw * 0.42,
            ink,
            "mono",
            500,
            0,
            "end",
          );
        }
      };
      push(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img"><title>${escape(fields.brand + "  " + fields.heading + fields.line)}</title><desc>${escape(fields.description)}</desc>`,
      );
      rect(0, 0, W, H, bg);
      const seal = (x, y, size) => {
        // The aperture follows the chosen frame, once around the loop.
        const turn = (2 * Math.PI * s.time) / duration;
        for (let i = 0; i < 16; i++) {
          const angle = (i * Math.PI) / 8 + turn;
          rule(
            round(x + Math.cos(angle) * size * 0.27),
            round(y + Math.sin(angle) * size * 0.27),
            round(x + Math.cos(angle + 0.28) * size),
            round(y + Math.sin(angle + 0.28) * size),
            round(size * 0.133),
            i === 0 ? ink : accent,
          );
        }
      };
      if (mode === "campaign") {
        // A continuous cover and a type-led advertising layout. The main plate
        // is uncropped. Only the two supporting stills have bleed.
        const cutout = (i, x0, y0, w, h) => {
          const offset = studies[i];
          if (offset) frame(offset, x0, y0, w, h, true);
          else seal(x0 + w / 2, y0 + h / 2, Math.min(w, h) * 0.42);
        };
        const tag = fields.series;
        if (wide) {
          const right = 711,
            side = 64;
          frame(hero, right, 0, W - right, 612);
          cutout(0, right, 632, 594, 448);
          cutout(1, right + 614, 632, 595, 448);
          text(fields.brand, side, 113, 79, 459, ink, "word", 700, -0.044);
          seal(602, 85, 40);
          rule(side, 160, 642, 160, 2);
          text(tag, side, 239, 27, 565, ink, "mono", 700, 0.033);
          const fs = Math.min(
            135,
            594 / Math.max(1, units(fields.heading), units(fields.line)),
          );
          text(fields.heading, side - 6, 472, fs, 603, ink, face, 700, -0.026);
          text(
            fields.line,
            side - 6,
            472 + fs * 1.24,
            fs,
            603,
            accent,
            face,
            700,
            -0.026,
          );
          const cap = [...fields.description];
          const near = cap.findIndex(
            (c, i) => i > 4 && i <= 15 && /[，、。！？；]/.test(c),
          );
          const half = near >= 0 ? near + 1 : Math.ceil(cap.length / 2);
          const lines = [cap.slice(0, half).join(""), cap.slice(half).join("")];
          lines.forEach((l, i) =>
            text(l, side, 793 + 53 * i, 35, 574, ink, "sans", 500, 0.012),
          );
          rule(side, 913, 642, 913, 2);
          text(fields.caption, side, 1004, 28, 565, ink, "sans", 700, 0.076);
        } else {
          const main = square ? 447 : 522;
          frame(hero, 0, 0, W, main);
          const band = square ? 76 : 96,
            foot = square ? 956 : 1184;
          text(
            tag,
            x,
            main + (square ? 51 : 60),
            square ? 23 : 26,
            487,
            ink,
            "mono",
            700,
            0.038,
          );
          text(
            fields.caption,
            edge,
            main + (square ? 51 : 60),
            square ? 21 : 24,
            450,
            ink,
            "sans",
            600,
            0.065,
            "end",
          );
          rule(x, main + band, edge, main + band, 2);
          const blockY = main + band + (square ? 26 : 40),
            bh = square ? 243 : 325;
          cutout(0, 777, blockY, 247, (bh - 13) / 2);
          cutout(1, 777, blockY + (bh + 13) / 2, 247, (bh - 13) / 2);
          const fs = Math.min(
            square ? 109 : 146,
            715 / Math.max(1, units(fields.heading), units(fields.line)),
          );
          const v = blockY + bh / 2;
          text(
            fields.heading,
            x - 6,
            v - fs * 0.19,
            fs,
            719,
            ink,
            face,
            700,
            -0.025,
          );
          text(
            fields.line,
            x - 6,
            v + fs * 0.98,
            fs,
            719,
            accent,
            face,
            700,
            -0.025,
          );
          text(
            fields.description,
            x,
            foot - (square ? 42 : 76),
            square ? 34 : 38,
            959,
            ink,
            "sans",
            500,
            0.005,
          );
          rule(x, foot, edge, foot, 2.5);
          text(
            fields.brand,
            x - 3,
            H - (square ? 35 : 52),
            square ? 74 : 94,
            745,
            ink,
            "word",
            700,
            -0.058,
          );
          seal(edge - (square ? 33 : 44), (foot + H) / 2, square ? 36 : 47);
        }
        push("</svg>");
        return { svg: parts.join(""), width: W, height: H };
      }

      const top = square ? 95 : wide ? 139 : 117;
      text(
        fields.brand,
        x - 2,
        top - 27,
        wide ? 78 : square ? 56 : 65,
        wide ? 580 : 403,
        ink,
        "word",
        700,
        -0.044,
      );
      text(
        fields.series,
        edge - 85,
        top - 37,
        wide ? 28 : 22,
        wide ? 850 : 395,
        ink,
        "mono",
        700,
        0.075,
        "end",
      );
      // A small rosette is drawn as twelve offset registration strokes.
      const cx = edge - 28,
        cy = top - 46;
      for (let i = 0; i < 12; i++) {
        const a = (Math.PI * i) / 6;
        rule(
          round(cx + 8 * Math.cos(a)),
          round(cy + 8 * Math.sin(a)),
          round(cx + 29 * Math.cos(a + 0.24)),
          round(cy + 29 * Math.sin(a + 0.24)),
          4.5,
          accent,
        );
      }
      rule(x, top, edge, top, 2.4);
      if (wide) {
        text(
          "图形研究     /     " + number,
          x,
          219,
          25,
          600,
          accent,
          "sans",
          700,
          0.08,
        );
        text(fields.heading, x - 6, 372, 116, 682, ink, face, 700, -0.055);
        text(fields.line, x - 6, 508, 116, 682, accent, face, 700, -0.055);
        text(fields.description, x, 602, 30, 654, ink, "sans", 500, 0.005);
        rule(x, 652, 753, 652, 1.35, ink, 0.55);
        gauge(186, 812, 101);
        meter(344, 796, 399);
        frame(hero, 828, 184, 1012, 495);
        text(
          "A     /     " + fields.caption,
          828,
          716,
          24,
          725,
          ink,
          "sans",
          600,
          0.01,
        );
        text(
          clock(s.time) + " s",
          edge,
          716,
          24,
          170,
          ink,
          "mono",
          600,
          0,
          "end",
        );
        details(828, 749, 1012, 150);
      } else {
        const heroY = square ? 314 : 434,
          heroH = square ? 445 : 511;
        const scale = square ? 84 : 114;
        text(
          fields.heading,
          x - 4,
          square ? 187 : 252,
          scale,
          718,
          ink,
          face,
          700,
          -0.055,
        );
        text(
          fields.line,
          x - 4,
          square ? 281 : 384,
          scale,
          718,
          accent,
          face,
          700,
          -0.055,
        );
        gauge(square ? 924 : 905, square ? 205 : 273, square ? 86 : 112);
        frame(hero, square ? x : 0, heroY, square ? W - 2 * x : W, heroH);
        rule(square ? x : 0, heroY, square ? edge : W, heroY, 1.1, ink, 0.58);
        rule(
          square ? x : 0,
          heroY + heroH,
          square ? edge : W,
          heroY + heroH,
          1.1,
          ink,
          0.58,
        );
        const lower = square ? 793 : 988,
          h = square ? 123 : 169;
        details(x, lower, 527, h);
        text(
          "A   /   " + fields.caption,
          622,
          lower + 21,
          21,
          403,
          ink,
          "sans",
          700,
          0.012,
        );
        const letters = [...fields.description],
          len = letters.length;
        const cut = len > 16 ? Math.ceil(len / 2) : len;
        const stop = letters.findIndex(
          (v, i) =>
            /[，。；、：！？]/.test(v) &&
            i > Math.max(4, cut - 6) &&
            i < cut + 4,
        );
        const split = stop >= 0 && stop < len - 1 ? stop + 1 : cut;
        const lines = [
          letters.slice(0, split).join(""),
          letters.slice(split).join(""),
        ];
        lines.forEach((l, i) =>
          text(
            l,
            622,
            lower + (square ? 57 : 72) + i * (square ? 27 : 36),
            square ? 21 : 24,
            400,
            ink,
            "sans",
            400,
          ),
        );
        meter(622, lower + h - 5, 399);
      }
      const foot = H - (wide ? 104 : square ? 80 : 100);
      rule(x, foot, edge, foot, 2);
      text(
        (wide ? "FORM IN MOTION" : "图形研究") + "   /   " + number,
        x,
        foot + Math.round((H - foot) * 0.6),
        wide ? 25 : 20,
        wide ? 580 : 300,
        ink,
        "sans",
        600,
        0.09,
      );
      text(
        d.layers.length + " 层     ×     " + duration + " 秒",
        edge,
        foot + Math.round((H - foot) * 0.6),
        wide ? 24 : 20,
        322,
        ink,
        "sans",
        600,
        0.032,
        "end",
      );
      const cols = [d.background, ...d.palette],
        cw = Math.min(40, (wide ? 410 : 270) / cols.length);
      for (let i = 0; i < cols.length; i++) {
        const xx = W / 2 - (cols.length * cw) / 2 + i * cw;
        rect(xx, foot + (H - foot) * 0.5 - 11, cw, 22, cols[i]);
      }
      push(
        `<rect x="${W / 2 - (cols.length * cw) / 2}" width="${cols.length * cw}" y="${foot + (H - foot) * 0.5 - 11}" height="22" fill="none" opacity=".42" stroke="${ink}"/></svg>`,
      );
      return { svg: parts.join(""), width: W, height: H };
    }
    return { defaults, theme, layout, render };
  }

  const memory = new Map();
  function open(id, d, s, preset = null) {
    const edition = prepare(id, d, s);
    const cacheKey = id + (preset ? "-print" : "");
    const original = {
      format: preset?.format ?? "portrait",
      tone: preset?.tone ?? edition.theme,
      face: preset?.face ?? "serif",
      mode: edition.layout,
      copy: { ...edition.defaults },
    };
    const choice = structuredClone(memory.get(cacheKey) ?? original);
    const modal = document.createElement("dialog");
    modal.setAttribute("aria-label", "编排海报");
    // Encapsulate the preview so neither reader styles nor editor styles
    // can change the typography or geometry of the artwork.
    modal.className = "vn-poster";
    modal.style.cssText =
      "padding:0;border:0;margin:auto;width:min(1220px,95vw);max-width:95vw;max-height:95dvh;background:#f9f8f3;color:#162e30;box-shadow:0 24px 80px #08162352";
    const container = document.createElement("div");
    modal.append(container);
    const root = container.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
      :host{padding:0!important;width:min(1220px,95vw)!important;max-height:95dvh!important;background:#f9f8f3!important;border:0!important;color:#162e30!important;box-shadow:0 24px 80px #08162352;text-align:left!important;font:14px/1.45 "Noto Sans CJK SC","Microsoft YaHei",sans-serif!important}
      :host{display:block}
      *{box-sizing:border-box}
      .wrap{display:grid;grid-template-columns:minmax(0,1fr) 364px;max-height:95dvh}
      .proof{min-width:0;background:#d9dedc;padding:23px;display:grid;grid-template-rows:minmax(0,1fr) auto;gap:12px;align-items:center;height:min(89dvh,1000px)}
      img{display:block;object-fit:contain;width:100%;height:100%;min-height:0;filter:drop-shadow(0 8px 12px rgba(15,36,36,.12))}
      .below{display:flex;gap:6px;align-items:center;justify-content:space-between;flex-wrap:wrap;color:#304848;font-size:12px}
      .below strong{font:600 12px ui-monospace,monospace;letter-spacing:.03em}
      form{overflow-y:auto;margin:0;padding:19px 24px;max-height:min(89dvh,1000px);background:#f9f8f3}
      h2{font-weight:700;font-size:20px;margin:0;letter-spacing:-.04em}
      .bar{display:flex;align-items:center;justify-content:space-between;gap:8px}
      .top{border-bottom:1px solid;padding-bottom:12px}
      fieldset{padding:0;margin:11px 0 9px;border:none;min-width:0}
      legend,label{font-size:12px;font-weight:600;padding:0;display:block}
      legend{margin-bottom:7px}
      label{margin-bottom:7px}
      input,button,select{font:inherit;min-width:0;border-radius:0;background:transparent;cursor:pointer;color:inherit;border:1px solid #a2b1aa}
      input,select{width:100%;padding:6px 8px;margin-top:4px;display:block;font-size:14px;font-weight:400;background:#fffef9}
      input{cursor:text}
      button{line-height:1.45;padding:7px 9px;text-align:center;font-size:13px}
      button:hover{border-color:#193d3b;box-shadow:inset 0 0 0 1px #193d3b}
      button:disabled{cursor:progress;opacity:.66}
      button[aria-pressed=true],.main{background:#103739;color:#fffdf4;border-color:#103739}
      .bar button{flex:1}
      .bar.top button,.bar .text{flex:none;white-space:nowrap;line-height:1;padding:6px;font-size:12px;color:#36514f;border:0}
      .sizes b{display:block;margin:0 0 2px;font:700 15px/1.25 ui-monospace,monospace}
      .sizes button{font-size:12px;padding:7px 4px}
      .inks{gap:6px}
      .inks button{padding:3px 3px 5px;font-size:11px}
      .inks i{display:block;height:18px;margin:0 0 4px;border:1px solid #70868233}
      .inks button[aria-pressed=true]{box-shadow:0 0 0 2px #103739}
      .pair{display:grid;grid-template-columns:1fr 1fr;gap:9px}
      .exports{border-top:1px solid #acb7ae;padding-top:14px;margin-top:17px}
      .exports button{padding:10px 7px;font-weight:650}
      p{margin:10px 0 0;font-size:12px;line-height:1.6;color:#415b5d}
      [role=alert]:empty{display:none}
      [role=alert]{color:#95321a}
      :focus-visible{outline:3px solid #cc6c29;outline-offset:2px}
      @media(max-width:800px){
        .wrap{display:block;max-height:93dvh;overflow-y:auto}
        .proof{position:sticky;top:0;height:43dvh;padding:10px;gap:6px;z-index:1}
        .below{justify-content:center;font-size:11px}
        .below span{display:none}
        form{overflow:visible;max-height:none;padding:12px 16px 22px}
        .top h2{font-size:17px}
        input,select{font-size:16px}
      }
    </style>
    <div class="wrap">
      <div class="proof">
        <img alt="海报成稿预览">
        <div class="below"><span>主图保留当前帧，两幅小图取自同一动画。</span><strong></strong></div>
      </div>
      <form>
        <div class="bar top"><h2>编排海报</h2><button type="button" data-close>关闭　×</button></div>
        <div class="bar" style="margin-top:14px"><button data-group="mode" type="button" value="campaign">品牌宣传</button><button data-group="mode" type="button" value="study">研究图版</button></div>
        <fieldset><legend>画幅</legend><div class="bar sizes"></div></fieldset>
        <fieldset><legend>纸色与标题色</legend><div class="bar inks"></div></fieldset>
        <div class="pair"><label>品牌名<input name="brand" maxlength="24"></label><label>系列名<input name="series" maxlength="26"></label></div>
        <div class="pair"><label>标题第一行<input name="heading" maxlength="22"></label><label>标题第二行<input name="line" maxlength="22"></label></div>
        <label>图名<input name="caption" maxlength="32"></label>
        <label>说明<input name="description" maxlength="44"></label>
        <div class="bar"><select aria-label="标题字形" name="face"><option value="serif">标题　宋体</option><option value="sans">标题　黑体</option></select><button type="button" class="text" data-reset>恢复原稿</button></div>
        <div class="bar exports"><button class="main" type="button" data-svg>保存海报 SVG</button><button type="button" data-png>保存 2× PNG</button></div>
        <p role="alert"></p><p>SVG 保留文字和矢量路径。跨设备分享可选 PNG。海报文案只在本页暂存，不改变原始图层。</p>
      </form>
    </div>`;
    const get = (q) => root.querySelector(q);
    const form = get("form"),
      image = get("img"),
      warning = get("[role=alert]");
    form.onsubmit = (e) => e.preventDefault();
    let picture, preview, timer;
    function refresh() {
      clearTimeout(timer);
      timer = 0;
      try {
        const product = edition.render(
          choice.format,
          choice.tone,
          choice.copy,
          choice.face,
          choice.mode,
        );
        const blob = new Blob([product.svg], {
          type: "image/svg+xml;charset=utf-8",
        });
        const url = URL.createObjectURL(blob);
        if (preview) URL.revokeObjectURL(preview);
        image.src = preview = url;
        picture = { ...product, blob };
        memory.set(cacheKey, structuredClone(choice));
        get(".below strong").textContent =
          product.width + " × " + product.height + " px";
        warning.textContent = "";
      } catch (err) {
        picture = null;
        warning.textContent = err.message;
      }
    }
    function sync() {
      for (const [k, v] of Object.entries(choice.copy))
        form.elements.namedItem(k).value = v;
      form.elements.namedItem("face").value = choice.face;
      for (const b of root.querySelectorAll("[data-group]"))
        b.setAttribute(
          "aria-pressed",
          String(choice[b.dataset.group] === b.value),
        );
      refresh();
    }
    for (const [k, options, parent] of [
      ["format", formats, ".sizes"],
      ["tone", palettes, ".inks"],
    ]) {
      for (const [value, labels] of Object.entries(options)) {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.group = k;
        b.value = value;
        if (k === "format") {
          const ratio = document.createElement("b");
          ratio.textContent = labels[3];
          b.append(ratio, labels[2]);
        } else {
          const swatch = document.createElement("i");
          swatch.style.background =
            "linear-gradient(110deg," +
            labels[1] +
            " 60%," +
            labels[3] +
            " 60%)";
          b.append(swatch, labels[0]);
        }
        b.onclick = () => {
          choice[k] = value;
          sync();
        };
        get(parent).append(b);
      }
    }
    for (const b of root.querySelectorAll('[data-group="mode"]')) {
      b.onclick = () => {
        choice.mode = b.value;
        sync();
      };
    }
    form.oninput = (e) => {
      const { name, value } = e.target;
      if (name === "face") choice.face = value;
      else if (Object.hasOwn(choice.copy, name)) choice.copy[name] = value;
      else return;
      clearTimeout(timer);
      timer = setTimeout(refresh, 95);
    };
    get("[data-reset]").onclick = () => {
      Object.assign(choice, structuredClone(original));
      sync();
    };
    get("[data-close]").onclick = () => modal.close();
    const save = (blob, name) => {
      const link = document.createElement("a"),
        url = URL.createObjectURL(blob);
      link.href = url;
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    };
    get("[data-svg]").onclick = () => {
      if (timer) refresh();
      if (picture) save(picture.blob, id + "-" + choice.format + ".svg");
    };
    const png = get("[data-png]");
    png.onclick = async () => {
      if (timer) refresh();
      if (!picture) return;
      const shot = picture,
        name = id + "-" + choice.format + "@2x.png";
      const src = URL.createObjectURL(shot.blob),
        img = new Image();
      png.disabled = true;
      try {
        img.src = src;
        await img.decode();
        const canvas = document.createElement("canvas");
        canvas.width = 2 * shot.width;
        canvas.height = 2 * shot.height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const file = await new Promise((resolve) =>
          canvas.toBlob(resolve, "image/png"),
        );
        if (!file) throw Error("无法生成 PNG。");
        if (modal.open) save(file, name);
      } catch {
        warning.textContent = "浏览器未能生成 PNG，仍可保存矢量海报。";
      } finally {
        URL.revokeObjectURL(src);
        png.disabled = false;
      }
    };
    modal.addEventListener(
      "close",
      () => {
        clearTimeout(timer);
        if (preview) URL.revokeObjectURL(preview);
        modal.remove();
      },
      { once: true },
    );
    document.body.append(modal);
    modal.showModal();
    sync();
  }
  return { prepare, open };
}
