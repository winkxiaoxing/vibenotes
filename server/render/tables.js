import { z } from "zod";
import { escape, fail, whitelist } from "../core/utils.js";

const index=z.number().int().positive().max(300);
const display=z.strictObject({
 preset:z.enum(["academic","technical","analytical"]),variant:z.enum(["standard","compact","parameters","grouped","long"]),
 groupStarts:z.array(index).max(299), numeric:z.array(index).max(24), widths:z.array(z.number().positive().max(100)).max(24).optional(),
 highlights:z.array(z.strictObject({row:index,column:index})).max(7500)
});
// Optional structured data for a professional table whose merged cells cannot
// be expressed by a GFM pipe table. Cell text still uses ordinary Markdown.
export function tableSpec(input) {
  let value;
  try {
    value = typeof input === "string" ? JSON.parse(input) : input;
  } catch {
    fail("TABLE_INVALID", "表格 JSON 无效", 422);
  }
  whitelist(value, [
    "caption",
    "columns",
    "rows",
    "compact",
    "presentation",
    "notes",
    "unit",
    "source",
  ]);
  if(value.presentation&&!display.safeParse(value.presentation).success)fail("TABLE_INVALID","表格的表现参数无效",422);
  for (const k of ["notes", "unit", "source"])
    if (
      value[k] !== undefined &&
      (typeof value[k] !== "string" || value[k].length > 2000)
    )
      fail("TABLE_INVALID", "表注、单位或来源无效", 422);
  if (
    typeof value.caption !== "string" ||
    value.caption.length > 2000 ||
    !Number.isInteger(value.columns) ||
    value.columns < 1 ||
    value.columns > 24 ||
    !Array.isArray(value.rows) ||
    !value.rows.length ||
    value.rows.length > 300
  )
    fail("TABLE_INVALID", "表格标题、列数或行数无效", 422);
  const occupied = new Set(),
    grid = value.rows.map(() => Array(value.columns).fill(""));
  for (let r = 0; r < value.rows.length; r++) {
    const row = value.rows[r];
    whitelist(row, ["header", "cells"]);
    if (!Array.isArray(row.cells) || row.cells.length > value.columns)
      fail("TABLE_INVALID", "表格单元格无效", 422);
    let col = 0;
    for (const cell of row.cells) {
      whitelist(cell, ["text", "colspan", "rowspan"]);
      const cols = cell.colspan ?? 1,
        rows = cell.rowspan ?? 1;
      while (occupied.has(`${r}:${col}`)) col++;
      if (
        typeof cell.text !== "string" ||
        cell.text.length > 2000 ||
        /!\[/.test(cell.text) ||
        !Number.isInteger(cols) ||
        !Number.isInteger(rows) ||
        cols < 1 ||
        rows < 1 ||
        col + cols > value.columns ||
        r + rows > value.rows.length
      )
        fail("TABLE_INVALID", "表格合并区域或文字无效", 422);
      for (let dy = 0; dy < rows; dy++)
        for (let dx = 0; dx < cols; dx++) {
          const key = `${r + dy}:${col + dx}`;
          if (occupied.has(key)) fail("TABLE_INVALID", "表格合并区域重叠", 422);
          occupied.add(key);
          grid[r + dy][col + dx] = cell.text;
        }
      col += cols;
    }
  }
  return { ...value, grid };
}
// Keep the author's digits intact. Thousands separators, the typographic
// minus and superscript exponents are common in published results. Grouped
// integers must have complete groups so that labels do not become numbers.
const decimalCell = /^[+−-]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/u;
const scientificCell = /^[+−-]?\d+(?:\.\d+)?\s*×\s*10[⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+$/u;
export function tableMarkup(spec,inline){
 const opt=spec.presentation, first=spec.rows.findIndex(r=>!r.header);
 const headRows=first>0&&spec.rows.slice(0,first).every((r,i)=>r.cells.every(c=>(c.rowspan??1)+i<=first))?first:0;
 const maxPlaces=new Map(), numeric=new Set(opt?.numeric),best=new Set(opt?.highlights.map(p=>p.row+":"+p.column));
 const places=x=>x.includes(".")?x.split(".")[1].length:0;
 if(opt)for(let i=1;i<=spec.columns;i++){
   const raw=spec.rows.slice(headRows).map(r=>r.cells[i-1]?.text).filter(x=>x&&!/^[–—]$/.test(x));
   if(raw.length&&raw.every(x=>decimalCell.test(x))){
     numeric.add(i);maxPlaces.set(i,Math.min(10,Math.max(...raw.map(places))));
   } else if(raw.length&&raw.every(x=>scientificCell.test(x))) numeric.add(i);
 }
 const rows=spec.rows.map((row,r)=>{
  const tag=row.header?'th':'td', number=r-headRows+1;
  const line=opt?.groupStarts.includes(number)?' class="vn-table-group"':'';
  return `<tr${line}>`+row.cells.map((c,i)=>{
    const j=i+1,group=r<headRows-1;
    const mark=opt&&number>0&&best.has(number+":"+j);
    const classes=group?'vn-colgroup':opt&&numeric.has(j)?'vn-number':'';
    const pad=maxPlaces.get(j)-places(c.text);
    const align=opt&&!row.header&&pad>0&&decimalCell.test(c.text)?
      `<span aria-hidden="true" class="vn-decimal-gap" style="padding-inline-end:${pad}ch"${c.text.includes('.')?'':' data-dot'}></span>`:'';
    const attrs=opt?` class="${classes}"${row.header?' scope="'+(group?'colgroup':'col')+'"':''}${mark?' data-best="true"':''}`:"";
    return `<${tag}${attrs} colspan="${c.colspan??1}" rowspan="${c.rowspan??1}">${inline(c.text)}${align}</${tag}>`;
  }).join("")+"</tr>";
 });
 const head=headRows?`<thead>${rows.splice(0,headRows).join("")}</thead>`:"";
 const note=[spec.notes,spec.source].filter(Boolean).map(escape).join(" · ");
 const after=note?`<tr class="vn-table-note"><td colspan="${spec.columns}">${note}</td></tr>`:"";
 const widths=opt?.widths?'<colgroup>'+opt.widths.map(w=>'<col style="width:'+w+'%">').join('')+'</colgroup>':'';
 const attrs=opt?` data-table-preset="${opt.preset}" data-table-variant="${opt.variant}"${widths?' style="table-layout:fixed"':''}`:'';
 return `<table class="m-table vn-structured-table" data-columns="${spec.columns}"${attrs}${spec.compact?' data-compact="true"':""}><caption>${inline(spec.caption)}${spec.unit?" · "+escape(spec.unit):""}</caption>${widths}${head}<tbody>${rows.join("")}${after}</tbody></table>`;
}
