"use client";

import qrcode from "qrcode-generator";
import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { API_BASE, getAuthHeaders } from "@/lib/api";
import { Modal, btnGhost, btnPrimary } from "@/components/admin/ui";
import { saving } from "@/lib/save-signal";

/** The student ID card (preview and print) and the photo editor, shared by School Admin and the Teacher portal. */
export interface IdSettings { school: string; place: string; template: string; valid_until: string; signature: string; show: Record<string, boolean> }
export interface IdStudent { name: string; registration_no: string; class_label: string; blood_group: string; parent_phone: string; address: string; bus_route?: string; qr_code?: string; photo_url?: string }

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const validDate = (iso: string) => { const d = new Date(iso); return `${d.getDate()} ${d.toLocaleString("en-IN", { month: "short" })} ${d.getFullYear()}`; };
const lines = (cfg: IdSettings, s: IdStudent): [string, string][] =>
  ([["Admission no.", "Adm. no.", s.registration_no], ["Class", "Class", s.class_label], ["Blood group", "Blood", s.blood_group || "—"], ["Parent mobile", "Parent", s.parent_phone || "—"], ["Address", "Address", s.address || "—"], ["Bus route", "Bus", s.bus_route || "—"]] as const)
    .filter(([k]) => cfg.show[k]).map(([, label, value]) => [label, value]);

/** The QR code as a picture, with the white border scanners need. */
const qrImage = (text: string) => {
  const q = qrcode(0, "M");
  q.addData(text);
  q.make();
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(q.createSvgTag({ cellSize: 2, margin: 4, scalable: true }))}`;
};
const qrFor = (cfg: IdSettings, s: IdStudent) => (cfg.show["QR code"] && s.qr_code ? qrImage(s.qr_code) : "");

export function IdCard({ cfg, s }: { cfg: IdSettings; s: IdStudent }) {
  const wide = cfg.template === "Landscape";
  const plain = cfg.template === "Portrait, plain";
  const photo = cfg.show.Photo && (
    <div className="grid h-[82px] w-16 shrink-0 place-items-center overflow-hidden rounded-xl border-2 border-white bg-[#dceff9] text-xl font-bold text-[#026f9b] shadow-[0_0_0_1px_#e5e7eb]">
      {/* eslint-disable-next-line @next/next/no-img-element -- a short-lived private link */}
      {s.photo_url ? <img loading="lazy" decoding="async" src={s.photo_url} alt={`Photo of ${s.name}`} className="size-full object-cover" /> : initials(s.name)}
    </div>
  );
  const code = qrFor(cfg, s);
  // eslint-disable-next-line @next/next/no-img-element -- drawn in the browser, not a file
  const qr = code && <img loading="lazy" decoding="async" src={code} alt={`QR code ${s.qr_code}`} className="size-16 shrink-0 self-center" />;
  const details = <dl className="grid grid-cols-[4.2rem_1fr] content-start gap-x-2 gap-y-0.5 px-4 py-2 text-[11px]">{lines(cfg, s).map(([l, v]) => <div key={l} className="contents"><dt className="text-slate-500">{l}</dt><dd className="break-words font-semibold text-slate-900">{v}</dd></div>)}</dl>;
  return (
    <div className={`mx-auto overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md ${wide ? "w-[340px] max-w-full" : "w-[220px]"}`}>
      <div className={`px-3 py-2.5 text-center ${plain ? "border-b-2 border-[#0294ce] text-[#026f9b]" : "bg-[#0294ce] text-white"}`}><b className="block text-[13px]">{cfg.school}</b><small className="text-[10px] opacity-90">{cfg.place}</small></div>
      {wide ? (
        <div className="flex gap-1 px-3 pt-3">{photo}<div className="min-w-0 flex-1"><p className="px-4 text-[14px] font-bold text-slate-900">{s.name}</p>{details}</div>{qr}</div>
      ) : (
        <><div className="mt-3 flex justify-center gap-3">{photo}{qr}</div><p className="mt-1.5 text-center text-[14px] font-bold text-slate-900">{s.name}</p>{details}</>
      )}
      <div className="flex items-end justify-between gap-2 bg-[#f3f9fd] px-3 py-1.5 text-[10px] text-slate-600"><span className="border-t border-slate-400 pt-0.5">{cfg.signature}</span><span>Valid till {validDate(cfg.valid_until)}</span></div>
    </div>
  );
}

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The printable page: one card per sheet at the card's real size. */
export function idCardsHtml(cfg: IdSettings, students: IdStudent[]) {
  const wide = cfg.template === "Landscape";
  const plain = cfg.template === "Portrait, plain";
  const [w, h] = wide ? [86, 54] : [54, 86];
  const card = (s: IdStudent) => {
    const photo = !cfg.show.Photo ? "" : s.photo_url ? `<img class="p" src="${esc(s.photo_url)}" alt="">` : `<div class="p">${esc(initials(s.name))}</div>`;
    const code = qrFor(cfg, s);
    const qr = code ? `<img class="q" src="${code}" alt="">` : "";
    const name = `<div class="n">${esc(s.name)}</div>`;
    const table = `<table>${lines(cfg, s).map(([l, v]) => `<tr><td>${esc(l)}</td><td><b>${esc(v)}</b></td></tr>`).join("")}</table>`;
    return `<div class="c"><div class="h"><b>${esc(cfg.school)}</b>${esc(cfg.place)}</div>${wide ? `<div class="r">${photo}<div class="m">${name}${table}</div>${qr}</div>` : `<div class="t">${photo}${qr}</div>${name}${table}`}<div class="f"><span class="s">${esc(cfg.signature)}</span><span>Valid till ${validDate(cfg.valid_until)}</span></div></div>`;
  };
  const css = `@page{size:${w}mm ${h}mm;margin:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;font:10px system-ui,Arial,sans-serif}.c{position:relative;width:${w}mm;height:${h}mm;box-sizing:border-box;overflow:hidden;break-after:page}.c:last-child{break-after:auto}.h{text-align:center;padding:5px;font-size:9px;${plain ? "color:#026f9b;border-bottom:2px solid #0294ce" : "background:#0294ce;color:#fff"}}.h b{display:block;font-size:12px}.p{display:grid;place-items:center;width:${wide ? 18 : 19}mm;height:${wide ? 23.1 : 24.4}mm;object-fit:cover;border-radius:2mm;background:#dceff9;color:#026f9b;font-size:18px;font-weight:700}.t{display:flex;justify-content:center;align-items:center;gap:3mm;margin:2.5mm 0 1mm}.q{width:15mm;height:15mm;flex:none;align-self:center}.m{flex:1;min-width:0}.r{display:flex;gap:3mm;padding:3mm 3mm 0}.n{text-align:${wide ? "left" : "center"};font-size:12px;font-weight:700}table{margin:${wide ? "1mm 0" : "1mm 3mm"};border-collapse:collapse}td{padding:.5px 6px .5px 0;font-size:9px;vertical-align:top}td:first-child{white-space:nowrap}.f{position:absolute;left:3mm;right:3mm;bottom:2.5mm;display:flex;justify-content:space-between;align-items:flex-end;font-size:8px;color:#555}.s{border-top:1px solid #888;padding-top:1px;min-width:16mm}`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>ID cards</title><style>${css}</style></head><body>${students.map(card).join("")}</body></html>`;
}

/** Prints the cards. Waits until every photo and QR code has loaded. */
export function printIdCards(cfg: IdSettings, students: IdStudent[]) {
  if (!students.length) return;
  const frame = document.createElement("iframe");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  document.body.appendChild(frame);
  const d = frame.contentDocument;
  if (!d) { frame.remove(); return; }
  d.open(); d.write(idCardsHtml(cfg, students)); d.close();
  const loaded = Array.from(d.images).map((img) => (img.complete ? Promise.resolve() : new Promise<void>((ok) => { img.onload = img.onerror = () => ok(); })));
  void Promise.all(loaded).then(() => { frame.contentWindow?.focus(); frame.contentWindow?.print(); window.setTimeout(() => frame.remove(), 60_000); });
}

// ═════════════ photo editor ═════════════
/** Passport shape, large enough to print sharply at the card's photo size. */
const OUT_W = 600, OUT_H = 771, TARGET = 200 * 1024;
const VIEW_W = 245, VIEW_H = 315;
const size = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

const turn = (img: ImageBitmap | HTMLCanvasElement) => {
  const c = document.createElement("canvas"); c.width = img.height; c.height = img.width;
  const x = c.getContext("2d")!; x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(img, 0, 0);
  return c;
};

/** Crops, then shrinks by halves (sharper than one big jump) and never enlarges. Quality starts high and only steps down while the file is over the target. */
async function render(img: HTMLCanvasElement, sx: number, sy: number, sw: number, sh: number) {
  let c = document.createElement("canvas"); c.width = Math.round(sw); c.height = Math.round(sh);
  c.getContext("2d")!.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  const w = Math.min(OUT_W, c.width), h = Math.round((w * OUT_H) / OUT_W);
  const draw = (from: HTMLCanvasElement, width: number, height: number) => {
    const to = document.createElement("canvas"); to.width = width; to.height = height;
    const x = to.getContext("2d")!; x.imageSmoothingQuality = "high"; x.fillStyle = "#fff"; x.fillRect(0, 0, width, height); x.drawImage(from, 0, 0, width, height);
    return to;
  };
  while (c.width > w * 2) c = draw(c, Math.round(c.width / 2), Math.round(c.height / 2));
  c = draw(c, w, h);
  const encode = (q: number) => new Promise<Blob>((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error("The photo could not be read."))), "image/jpeg", q));
  let blob = await encode(0.92);
  for (const q of [0.88, 0.84]) { if (blob.size <= TARGET) break; blob = await encode(q); }
  return { blob, width: w, height: h };
}

export function PhotoEditor({ name, path, onClose, onSaved }: { name: string; path: string; onClose: () => void; onSaved: () => void }) {
  const [img, setImg] = useState<HTMLCanvasElement | null>(null);
  const [original, setOriginal] = useState("");
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0.5, y: 0.5 });
  const [out, setOut] = useState<{ blob: Blob; width: number; height: number } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const view = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  // the part of the picture inside the frame, in the picture's own pixels
  const base = img ? Math.max(VIEW_W / img.width, VIEW_H / img.height) : 1;
  const sw = VIEW_W / (base * zoom), sh = VIEW_H / (base * zoom);
  const sx = img ? (img.width - sw) * pos.x : 0, sy = img ? (img.height - sh) * pos.y : 0;

  useEffect(() => {
    const x = view.current?.getContext("2d");
    if (!img || !x) return;
    x.imageSmoothingQuality = "high";
    x.clearRect(0, 0, VIEW_W, VIEW_H);
    x.drawImage(img, sx, sy, sw, sh, 0, 0, VIEW_W, VIEW_H);
    const t = window.setTimeout(() => { render(img, sx, sy, sw, sh).then(setOut, () => setError("The photo could not be read.")); }, 200);
    return () => window.clearTimeout(t);
  }, [img, sx, sy, sw, sh]);

  const choose = async (file?: File) => {
    if (!file) return;
    setError(""); setOut(null);
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      const c = document.createElement("canvas"); c.width = bmp.width; c.height = bmp.height; c.getContext("2d")!.drawImage(bmp, 0, 0);
      setImg(c); setOriginal(`${size(file.size)} · ${bmp.width} × ${bmp.height}`); setZoom(1); setPos({ x: 0.5, y: 0.5 });
    } catch { setImg(null); setError("That picture could not be read. Choose a JPG or PNG photo."); }
  };
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  const move = (e: ReactPointerEvent) => {
    if (!img || !drag.current) return;
    const dx = (e.clientX - drag.current.x) / (base * zoom), dy = (e.clientY - drag.current.y) / (base * zoom);
    drag.current = { x: e.clientX, y: e.clientY };
    setPos((p) => ({ x: img.width > sw ? clamp(p.x - dx / (img.width - sw)) : p.x, y: img.height > sh ? clamp(p.y - dy / (img.height - sh)) : p.y }));
  };
  const save = async () => {
    if (!out) return;
    setBusy(true); setError("");
    try {
      const headers = { ...((await getAuthHeaders()) as Record<string, string>), "Content-Type": "image/jpeg" };
      const res = await fetch(`${API_BASE}${path}`, { method: "POST", headers, body: out.blob });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Could not upload the photo.");
      saving("POST", path)(true);
      onSaved(); onClose();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not upload the photo."); }
    setBusy(false);
  };

  return (
    <Modal open title={`Photo · ${name}`} onClose={onClose}>
      <div className="space-y-3 text-[13px]">
        <input type="file" accept="image/*" aria-label="Choose a photo" onChange={(e) => void choose(e.target.files?.[0])} className="block w-full text-[13px] file:mr-3 file:rounded-full file:border-0 file:bg-[#026f9b] file:px-4 file:py-1.5 file:text-[13px] file:font-semibold file:text-white" />
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-red-700">{error}</p>}
        {img && (
          <>
            <canvas ref={view} width={VIEW_W} height={VIEW_H} className="mx-auto cursor-move touch-none rounded-xl border border-slate-200" aria-label="Drag to move the photo inside the frame"
              onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={move} onPointerUp={() => { drag.current = null; }} />
            <div className="flex items-center gap-3">
              <label className="flex flex-1 items-center gap-2 text-slate-600">Zoom<input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} className="w-full accent-[#0294CE]" /></label>
              <button type="button" className={`${btnGhost} !px-3 !py-1 text-[12px]`} onClick={() => { setImg(turn(img)); setPos({ x: 0.5, y: 0.5 }); }}>Rotate</button>
            </div>
            <p className="text-slate-500">Original {original}{out ? ` → saved ${size(out.blob.size)} · ${out.width} × ${out.height}` : ""}</p>
            {out && out.width < 300 && <p role="status" className="text-amber-700">This part of the picture is small and may print blurred. Zoom out or use a larger photo.</p>}
          </>
        )}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-3"><button type="button" className={btnGhost} onClick={onClose}>Cancel</button><button type="button" className={btnPrimary} disabled={!out || busy} onClick={() => void save()}>Save photo</button></div>
      </div>
    </Modal>
  );
}
