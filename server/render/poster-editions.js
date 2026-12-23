// The live text rectangle is inset 12 mm. Only the photograph may bleed.
// One image, four paragraphs and three masthead fields are sufficient for
// every composition. Neither the copy nor a path is baked into the artwork.
import { publications } from "./poster-publications.js";
export const posterPrints = {
  ...publications,
  court: {
    qr: [88, 16.7, 21],
    stock: "#f6f1e8",
    ink: "#231c1a",
    accent: "#a03720",
    art: "top:25%;left:0;width:100%;height:59%;object-position:58% center;clip-path:polygon(0 28%,13% 28%,13% 18%,31% 18%,31% 10%,51% 10%,51% 1%,73% 1%,73% 12%,93% 12%,93% 22%,100% 22%,100% 79%,89% 79%,89% 90%,67% 90%,67% 100%,42% 100%,42% 87%,21% 87%,21% 92%,7% 92%,7% 73%,0 73%)",
    shade:
      "linear-gradient(90deg,transparent 30.94%,#f6f1e8 30.94% 31.15%,transparent 31.15% 50.92%,#f6f1e8 50.92% 51.08%,transparent 51.08% 72.88%,#f6f1e8 72.88% 73.05%,transparent 73.05%) 0 57% / 100% 58% no-repeat",
    fields: {
      issue: [
        [0, 0, 100, 3.6, 10, "mono", 700],
        "border-bottom:.7pt solid;letter-spacing:.08em",
      ],
      flag: [[0, 4, 100, 14, 98, "roman"], "letter-spacing:-.057em"],
      title: [[0, 18.3, 60, 7, 32, "serif", 700], "letter-spacing:.08em"],
      sub: [[0, 25.1, 43, 5.3, 12, "sans", 500], "color:#934129"],
      index: [
        [0, 88, 47, 10, 30, "roman"],
        "letter-spacing:-.02em;border-top:.8pt solid",
      ],
      description: [
        [51, 88, 49, 10, 11.4, "sans"],
        "line-height:1.62;border-top:.8pt solid",
      ],
      credit: [[0, 97, 100, 3, 9.4, "sans", 500], "letter-spacing:.12em"],
    },
  },
  dance: {
    qr: [0, 91.7, 21],
    stock: "#051727",
    ink: "#f3f7fa",
    accent: "#ffa886",
    shade:
      "linear-gradient(180deg,#010d1f42,transparent 33%,transparent 72%,#031526bc)",
    fields: {
      issue: [[0, 0, 62, 4, 10.5, "mono", 500], "letter-spacing:.2em"],
      index: [[63, 0, 37, 4, 12, "mono"], "justify-content:end"],
      title: [[2, 8, 80, 12, 60, "serif", 400], "letter-spacing:.45em"],
      flag: [
        [18, 19.2, 82, 11, 57, "roman"],
        "font-style:italic;letter-spacing:.04em;color:#ffd3bc;justify-content:end",
      ],
      sub: [[4, 29, 45, 6, 11.5, "sans"], "letter-spacing:.2em"],
      description: [[39, 83, 61, 10, 12.6, "serif"], "line-height:1.64"],
      credit: [
        [39, 94, 61, 5, 10, "sans", 500],
        "border-top:.6pt solid #afccda;letter-spacing:.12em",
      ],
    },
  },
  crane: {
    qr: [0, 91.7, 21],
    stock: "#04120f",
    ink: "#ffefd1",
    accent: "#e7bd75",
    fields: {
      // Vertical title in the clear opening between gilding and wings.
      title: [
        [78, 0, 20, 40, 53, "serif", 500],
        "writing-mode:vertical-rl;letter-spacing:.2em;justify-content:start",
      ],
      sub: [
        [66, 0, 9, 35, 14.8, "serif"],
        "writing-mode:vertical-rl;letter-spacing:.21em;color:#dcc793",
      ],
      issue: [
        [42, 0, 18, 6, 10, "mono", 500],
        "color:#ead3a1;border-top:.45pt solid",
      ],
      flag: [[42, 10, 19, 7, 19, "roman"], "letter-spacing:.12em"],
      description: [
        [42, 19, 17, 22, 10.6, "serif"],
        "line-height:1.78;align-items:start",
      ],
      index: [
        [53, 85, 47, 8, 20, "roman"],
        "text-shadow:0 1pt 5pt #00100b;justify-content:end",
      ],
      credit: [
        [41, 94, 59, 5, 10, "serif", 500],
        "text-shadow:0 1pt 4pt #00100b;justify-content:end;letter-spacing:.17em",
      ],
    },
  },
  climb: {
    qr: [87, .3, 21],
    stock: "#ffdb78",
    ink: "#151c2e",
    accent: "#262076",
    shade: "linear-gradient(0deg,#160e18d9 0%,#140d1875 18%,transparent 31%)",
    fields: {
      issue: [
        [0, 0, 23, 4, 11, "mono", 700],
        "border-top:1.5pt solid;letter-spacing:.06em",
      ],
      flag: [
        [3, 7, 38, 17, 90, "grotesk", 700],
        "letter-spacing:-.065em;transform:rotate(-8deg);transform-origin:bottom left;font-style:italic",
      ],
      title: [[1, 24, 53, 10.7, 45, "sans", 900], "letter-spacing:.08em"],
      sub: [[1, 35.5, 42, 7, 13, "sans", 700], "letter-spacing:.06em"],
      index: [
        [1, 79, 46, 14, 46, "grotesk", 700],
        "color:#fff9db;letter-spacing:-.02em",
      ],
      description: [
        [48, 79, 52, 14, 12.2, "sans", 500],
        "color:#fff9db;line-height:1.52",
      ],
      credit: [
        [1, 94, 99, 5, 11, "sans", 500],
        "color:#fff9db;border-top:.9pt solid;letter-spacing:.08em",
      ],
    },
  },
  pear: {
    qr: [87.5, 81, 21],
    stock: "#c5f600",
    ink: "#36111b",
    accent: "#8d0b25",
    art: "top:0;left:0;width:100%;height:90%;object-position:center 37%",
    shade: "linear-gradient(transparent 89.9%,#590029 89.9%)",
    fields: {
      issue: [[0, 0, 67, 4, 10.7, "mono", 700], "letter-spacing:.17em"],
      flag: [
        [0, 4, 58, 12, 78, "grotesk", 700],
        "letter-spacing:-.075em;color:#610727",
      ],
      title: [[0, 16.1, 47, 7.3, 26, "sans", 900], "letter-spacing:-.05em"],
      sub: [[0, 23.8, 43, 4.9, 12.5, "sans", 500], "letter-spacing:.07em"],
      index: [
        [66, 0.8, 25, 7.4, 26, "grotesk", 700],
        "border:1.5pt solid;transform:rotate(7deg);justify-content:center",
      ],
      description: [
        [0, 93.6, 69, 6.3, 11, "sans", 500],
        "line-height:1.5;color:#eeffba",
      ],
      credit: [
        [71, 93.6, 29, 6.3, 12, "sans", 700],
        "justify-content:end;color:#eeffba;text-align:right",
      ],
    },
  },
  orbit: {
    qr: [88, 4.7, 21],
    stock: "#07080d",
    ink: "#f0ede6",
    accent: "#e8b084",
    art: "left:5%;width:90%;height:63.64%;top:14.7%;object-fit:contain;clip-path:circle(48% at center)",
    fields: {
      issue: [
        [0, 0, 100, 4, 10, "mono"],
        "letter-spacing:.11em;border-bottom:.5pt solid #b6af9c",
      ],
      title: [
        [0, 4.7, 100, 8.6, 33, "serif", 500],
        "letter-spacing:.22em;justify-content:center",
      ],
      flag: [
        [0, 78, 100, 10.4, 61, "roman", 400],
        "justify-content:center;letter-spacing:.16em",
      ],
      index: [
        [0, 90, 33, 5.5, 18, "mono", 500],
        "color:#f9c087;border-top:.55pt solid",
      ],
      sub: [
        [0, 95.8, 33, 4.2, 10, "sans", 500],
        "color:#f9c087;letter-spacing:.08em",
      ],
      description: [
        [37, 90, 63, 6.8, 11.2, "sans"],
        "line-height:1.48;border-top:.55pt solid #b6af9c",
      ],
      credit: [[37, 97, 63, 3, 9.3, "sans", 400], "letter-spacing:.13em"],
    },
  },
  type: {
    qr: [0, 77, 20],
    stock: "#e3d9ff",
    ink: "#16101e",
    accent: "#502599",
    art: "left:0;top:28%;width:100%;height:48.5%;clip-path:polygon(0 14%,79% 14%,79% 0,100% 0,100% 86%,26% 86%,26% 100%,0 100%)",
    fields: {
      flag: [
        [0, 0, 100, 19.5, 130, "grotesk", 700],
        "line-height:.95;letter-spacing:-.085em",
      ],
      issue: [
        [0, 21, 71, 5, 11, "mono", 700],
        "border-top:1.1pt solid;letter-spacing:.11em",
      ],
      index: [[79, 21, 21, 5, 16, "grotesk", 700], "justify-content:end"],
      title: [
        [27, 76, 73, 11, 40, "sans", 900],
        "justify-content:end;letter-spacing:-.04em",
      ],
      description: [
        [40, 89, 60, 10, 12, "sans"],
        "line-height:1.5;border-top:1.15pt solid",
      ],
      sub: [[0, 89, 36, 5, 12.4, "mono", 700], "border-top:1.15pt solid"],
      credit: [[0, 95, 38, 4, 10, "sans", 700], "letter-spacing:.03em"],
    },
  },
  synth: {
    qr: [0, 81, 21],
    stock: "#09168a",
    ink: "#fbfafa",
    accent: "#dce5ff",
    art: "left:0;top:24%;width:100%;height:47.2%;object-fit:cover;object-position:50% 50%",
    shade: "linear-gradient(transparent 71.1%,#e0e6e5 71.1%)",
    fields: {
      title: [[0, 0, 56, 5, 15.5, "sans", 500], "letter-spacing:.1em"],
      issue: [
        [56, 0, 44, 5, 11.7, "mono", 500],
        "justify-content:end;letter-spacing:.11em",
      ],
      flag: [
        [0, 5, 100, 15, 90, "grotesk", 700],
        "letter-spacing:-.056em;line-height:1.01",
      ],
      index: [
        [14, 75, 21, 18, 28, "grotesk", 700],
        "letter-spacing:-.025em;color:#182539",
      ],
      sub: [
        [37, 75, 63, 6, 18, "sans", 700],
        "color:#13233c;border-bottom:.85pt solid #374356",
      ],
      description: [
        [37, 82, 63, 11, 12.5, "sans"],
        "line-height:1.55;color:#152438",
      ],
      credit: [
        [0, 94.5, 100, 5, 10.6, "mono", 700],
        "border-top:.85pt solid;color:#152438;letter-spacing:.11em",
      ],
    },
  },
};
export function posterEditions(box) {
  return Object.fromEntries(
    Object.entries(posterPrints).map(([key, spec]) => [
      "wall-" + key,
      {
        background: spec.stock,
        ink: spec.ink,
        accent: spec.accent,
        art:
          spec.art || "inset:0;width:100%;height:100%;object-position:center",
        shade: spec.shade,
        qr: spec.qr,
        css: Object.entries(spec.fields)
          .map(
            ([name, [area, rules]]) =>
              `.sheet-${name}{${box(...area)}${rules}}`,
          )
          .join("\n"),
      },
    ]),
  );
}
