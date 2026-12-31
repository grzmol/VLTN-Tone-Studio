import type { ReactNode } from "react";
import { BLOCK_HEX, clamp01, fit, lum } from "../art";
import type { Control } from "../controls";
import { formatValue } from "../knob-math";
import { T } from "../parts";
import type { GearPicture } from "./pictures";
import { LED_SPOT, SCREEN_SPOT, type GearSpec, type Spot } from "./spec";

const VIEW_WIDTH: Record<GearSpec["kind"], number> = { pedal: 100, capture: 100, amp: 320, strip: 1200, unit: 240, cab: 240 };

export function photoView(spec: GearSpec, picture: GearPicture): [number, number] {
  const w = "w" in spec ? spec.w : VIEW_WIDTH[spec.kind];
  return [w, (w * picture.h) / picture.w];
}

interface Place {
  x: number;
  y: number;
  rx: number;
  ry: number;
  valueY?: number;
}

const HIT_MARGIN = 1.35;

/** The drawing's controls, moved to where the picture shows them. */
export function placeControls(controls: Control[], view: [number, number], spots: Record<string, Spot>): Control[] {
  return controls.flatMap((c) => {
    const spot = spots[c.id];
    if (!spot) return [];
    const p = scaled(spot, view);
    const margin = c.kind === "slider" ? HIT_MARGIN : 1.1;
    return [{ ...c, x: p.x - p.rx * margin, y: p.y - p.ry * margin, w: 2 * p.rx * margin, h: 2 * p.ry * margin }];
  });
}

const scaled = (s: Spot, [w, h]: [number, number]): Place => ({ x: s.x * w, y: s.y * h, rx: s.rx * w, ry: s.ry * h, ...(s.valueY === undefined ? {} : { valueY: s.valueY * h }) });

function Bubble({ x, y, r, text }: { x: number; y: number; r: number; text: string }) {
  const h = Math.max(7, r * 0.9);
  const w = Math.max(h * 1.8, text.length * h * 0.5 + h * 0.8);
  return (
    <g>
      <rect x={x - w / 2} y={y - h} width={w} height={h} rx={h / 2} fill="#fff" />
      <T x={x} y={y - h * 0.3} fill="#111" size={h * 0.62} weight={700}>
        {text}
      </T>
    </g>
  );
}

interface PhotoProps {
  id: string;
  spec: GearSpec;
  picture: GearPicture;
  view: [number, number];
  controls: Control[];
  isOn: boolean;
  isLarge: boolean;
  showValues?: boolean;
  active: string | null | undefined;
  /** Name on a capture's screen */
  title?: string;
  image?: string;
}

/** The rendered picture with its moving parts drawn over it: knob pointers, faders, switches, the LED and a capture's screen. */
export function GearPhoto({ id, spec, picture, view, controls, isOn, isLarge, showValues, active, title, image }: PhotoProps) {
  const place = (spotId: string) => (picture.spots[spotId] ? scaled(picture.spots[spotId], view) : null);
  const led = place(LED_SPOT);
  const screen = place(SCREEN_SPOT);
  const labelInk = spec.kind === "pedal" ? spec.look.labelInk : spec.kind === "strip" ? spec.look.ink : "#fff";
  const hasLightCap = spec.kind === "pedal" ? !spec.look.darkKnobs || (spec.look.cap ? lum(spec.look.cap) > 0.5 : false) : (spec.kind === "amp" || spec.kind === "strip") && (!spec.look.darkKnobs || (spec.look.knobInsert ? lum(spec.look.knobInsert) > 0.5 : false));
  return (
    <>
      <image href={isLarge ? picture.full : picture.thumb} width={view[0]} height={view[1]} preserveAspectRatio="none" />
      {screen && <Screen id={id} at={screen} isOn={isOn} title={title ?? ""} image={image} />}
      {led && isOn && <Led id={id} at={led} />}
      {controls.map((c): ReactNode => {
        const p = place(c.id);
        if (!p || c.kind === "fs") return null;
        if (c.kind !== "slider") return <Slide key={c.id} at={p} isOn={c.on} />;
        const isActive = c.id === active;
        const shown = formatValue(c.value, c.spec);
        return (
          <g key={c.id}>
            {c.fader ? <FaderCap at={p} value={c.value} color={(spec.kind === "pedal" && spec.look.cap) || "#e9ebee"} isActive={isActive} /> : <Pointer at={p} turn={clamp01(c.value, c.spec.min, c.spec.max)} color={hasLightCap ? "#101012" : "#fff"} isActive={isActive} />}
            {showValues && p.valueY !== undefined && (
              <T x={p.x} y={p.valueY} fill={labelInk} size={Math.max(5.4, p.rx * 0.56)} weight={650}>
                {shown}
              </T>
            )}
            {isActive && <Bubble x={p.x} y={p.y - p.ry * (c.fader ? 1.05 : 1.45)} r={c.fader ? 8 : p.rx} text={shown} />}
          </g>
        );
      })}
    </>
  );
}

function Pointer({ at: { x, y, rx, ry }, turn, color, isActive }: { at: Place; turn: number; color: string; isActive: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(1 ${ry / rx})`}>
      {isActive && <circle r={rx * 1.22} fill="none" stroke="#fff" strokeWidth={rx * 0.12} />}
      <g transform={`rotate(${-135 + 270 * turn})`}>
        <rect x={-rx * 0.09} y={-rx * 0.92} width={rx * 0.18} height={rx * 0.66} rx={rx * 0.08} fill="#000" fillOpacity={0.35} transform={`translate(${rx * 0.04} ${rx * 0.04})`} />
        <rect x={-rx * 0.08} y={-rx * 0.92} width={rx * 0.16} height={rx * 0.64} rx={rx * 0.07} fill={color} />
      </g>
    </g>
  );
}

function FaderCap({ at: { x, y, rx, ry }, value, color, isActive }: { at: Place; value: number; color: string; isActive: boolean }) {
  const cy = y - (Math.max(-50, Math.min(50, value)) / 50) * ry;
  const h = rx * 1.05;
  return (
    <g>
      <rect x={x - rx * 0.95} y={cy - h / 2 + 1.2} width={rx * 2} height={h} rx={1} fill="#000" fillOpacity={0.5} />
      <rect x={x - rx} y={cy - h / 2} width={rx * 2} height={h} rx={1} fill={color} stroke={isActive ? "#fff" : "#000"} strokeOpacity={isActive ? 1 : 0.35} strokeWidth={isActive ? 0.9 : 0.3} />
      <rect x={x - rx} y={cy - h / 2} width={rx * 2} height={h * 0.3} rx={1} fill="#fff" fillOpacity={0.45} />
      <rect x={x - rx * 0.8} y={cy - 0.3} width={rx * 1.6} height={0.6} fill="#000" fillOpacity={0.55} />
    </g>
  );
}

function Slide({ at: { x, y, rx, ry }, isOn }: { at: Place; isOn: boolean }) {
  const w = rx * 0.95;
  const cx = x + (isOn ? 1 : -1) * rx * 0.46;
  return (
    <g>
      <rect x={cx - w / 2} y={y - ry * 0.85} width={w} height={ry * 1.7} rx={ry * 0.5} fill={isOn ? "#f4f5f7" : "#8b8f97"} />
      <rect x={cx - w / 2} y={y - ry * 0.85} width={w} height={ry * 0.6} rx={ry * 0.3} fill="#fff" fillOpacity={0.45} />
      {[-0.18, 0, 0.18].map((k) => (
        <rect key={k} x={cx + w * k - 0.2} y={y - ry * 0.45} width={0.4} height={ry * 0.9} fill="#000" fillOpacity={0.4} />
      ))}
    </g>
  );
}

function Led({ id, at: { x, y, rx, ry } }: { id: string; at: Place }) {
  return (
    <g>
      <radialGradient id={`glow${id}`}>
        <stop offset="0" stopColor="#ff3a22" stopOpacity=".75" />
        <stop offset=".35" stopColor="#ff2a14" stopOpacity=".28" />
        <stop offset="1" stopColor="#ff2a14" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`lens${id}`} cx=".4" cy=".35">
        <stop offset="0" stopColor="#ffd9cf" />
        <stop offset=".4" stopColor="#ff4a30" />
        <stop offset="1" stopColor="#d81200" />
      </radialGradient>
      <circle cx={x} cy={y} r={rx * 5} fill={`url(#glow${id})`} />
      <ellipse cx={x} cy={y} rx={rx * 0.98} ry={ry * 0.98} fill={`url(#lens${id})`} />
    </g>
  );
}

const WAVE = "M0 .5h.1l.07-.24.09.5.09-.62.09.68.08-.42.07.1h.31";

function Screen({ id, at: { x, y, rx, ry }, isOn, title, image }: { id: string; at: Place; isOn: boolean; title: string; image?: string }) {
  const [left, top, w, h] = [x - rx, y - ry, rx * 2, ry * 2];
  const color = isOn ? BLOCK_HEX.NS : "#5a5a62";
  return (
    <g opacity={isOn ? 1 : 0.75}>
      <clipPath id={`screen${id}`}>
        <rect x={left} y={top} width={w} height={h} rx={2.4} />
      </clipPath>
      {image ? (
        <image href={image} x={left} y={top} width={w} height={h} preserveAspectRatio="xMidYMid slice" clipPath={`url(#screen${id})`} />
      ) : (
        <path d={WAVE} transform={`translate(${left + w * 0.08} ${top + h * 0.3}) scale(${w * 0.84} ${h * 0.62})`} fill="none" stroke={color} strokeWidth={0.02} strokeLinejoin="round" strokeLinecap="round" />
      )}
      {title && (
        <g>
          <rect x={left} y={top} width={w} height={h * 0.24} fill="#000" fillOpacity={image ? 0.6 : 0} clipPath={`url(#screen${id})`} />
          <T x={x} y={top + h * 0.17} fill="#fff" size={fit(title, w - 8, 7)} weight={700}>
            {title}
          </T>
        </g>
      )}
    </g>
  );
}
