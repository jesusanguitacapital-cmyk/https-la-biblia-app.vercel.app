export type AvatarActivity = 'idle' | 'walk' | 'desk' | 'screen'
export type AvatarAccessory = 'none' | 'headset' | 'cap' | 'glasses'
export type FurnitureSpriteKind = 'desk' | 'chair' | 'boardroom' | 'lounge' | 'plant' | 'screen' | 'server' | 'lamp' | 'bookcase' | 'reception'

interface AvatarSpriteProps {
  skin: string
  hair: string
  outfit: string
  accent: string
  accessory: AvatarAccessory
  activity: AvatarActivity
  frame: number
  facing?: 'left' | 'right'
}

export function AvatarSprite({ skin, hair, outfit, accent, accessory, activity, frame, facing = 'right' }: AvatarSpriteProps) {
  const walking = activity === 'walk'
  const working = activity === 'desk' || activity === 'screen'
  const step = walking && frame % 2 ? 3 : 0
  return <svg className={`office-avatar office-avatar-${activity}`} viewBox="0 0 64 82" role="img" aria-label="Avatar pixel art" shapeRendering="crispEdges">
    <g transform={facing === 'left' ? 'translate(64 0) scale(-1 1)' : undefined}>
      <path d="M13 73h38l-5 5H18z" fill="#17202c" opacity=".55" />
      <rect x="22" y="7" width="20" height="21" fill={skin} stroke="#20232b" strokeWidth="2" />
      <path d="M20 10V7h5V4h18v3h4v11h-5V10h-4v4H22v8h-2z" fill={hair} stroke="#20232b" strokeWidth="2" />
      <rect x="25" y="18" width="3" height="3" fill="#25232a" /><rect x="37" y="18" width="3" height="3" fill="#25232a" />
      <rect x="29" y="24" width="7" height="2" fill="#b45e51" /><rect x="23" y="11" width="4" height="3" fill="rgba(255,255,255,.28)" />
      {accessory === 'glasses' ? <><rect x="23" y="16" width="8" height="6" fill="none" stroke="#253344" strokeWidth="2" /><rect x="34" y="16" width="8" height="6" fill="none" stroke="#253344" strokeWidth="2" /><rect x="31" y="18" width="3" height="2" fill="#253344" /></> : null}
      {accessory === 'cap' ? <path d="M19 9h27v5H19z" fill={accent} stroke="#20232b" strokeWidth="2" /> : null}
      {accessory === 'headset' ? <path d="M19 18v-5h4v-5h18v5h4v10h-4v-7H23v7h-4z" fill="none" stroke={accent} strokeWidth="2" /> : null}
      <path d="M22 29h20l5 5v17H17V34z" fill={outfit} stroke="#20232b" strokeWidth="2" />
      <path d="M25 31h5v19h-7V35z" fill="rgba(255,255,255,.18)" /><path d="M36 31h5v19h-3z" fill="rgba(0,0,0,.2)" />
      <rect x="29" y="31" width="6" height="4" fill={accent} opacity=".8" /><rect x="29" y="38" width="6" height="2" fill="rgba(255,255,255,.42)" />
      <path d={working ? 'M18 35h8v6h-5v13h-6v-8h-4v-6z' : 'M18 35h7v17h-6v-7h-4v-6z'} fill={skin} stroke="#20232b" strokeWidth="2" />
      <path d={working ? 'M46 35h-8v6h5v8h6v-8h4v-3z' : 'M46 35h7v5h-4v7h-6v-12z'} fill={skin} stroke="#20232b" strokeWidth="2" />
      <rect x="23" y={50 + step} width="8" height="17" fill="#31415b" stroke="#20232b" strokeWidth="2" /><rect x="34" y={50 - step} width="8" height="17" fill="#29364e" stroke="#20232b" strokeWidth="2" />
      <rect x="19" y={66 + step} width="13" height="6" fill="#18202c" stroke="#20232b" strokeWidth="2" /><rect x="33" y={66 - step} width="13" height="6" fill="#18202c" stroke="#20232b" strokeWidth="2" />
      {working ? <rect x="8" y="46" width="12" height="8" fill="#d5b875" stroke="#20232b" strokeWidth="2" /> : null}
    </g>
  </svg>
}

interface FurnitureSpriteProps { kind: FurnitureSpriteKind; color: string; animated?: boolean }

export function FurnitureSprite({ kind, color }: FurnitureSpriteProps) {
  if (kind === 'plant') return <svg className="furniture-art" viewBox="0 0 120 90" aria-hidden="true" shapeRendering="crispEdges"><path d="M43 58h35l-5 25H48z" fill="#a96a37" stroke="#4c3227" strokeWidth="3" /><path d="M58 62V29M58 45L37 27M59 40l20-23M59 52l28-5" fill="none" stroke="#2b7845" strokeWidth="4" /><path d="M56 31L31 23l12-10 18 15zM60 38l18-25 13 9-27 21zM58 51l33-6-4 14-29 1zM56 45L34 36l-9 12 30 3z" fill="#4da857" stroke="#22643c" strokeWidth="3" /></svg>
  if (kind === 'screen') return <svg className="furniture-art" viewBox="0 0 120 90" aria-hidden="true" shapeRendering="crispEdges"><path d="M16 12h88v51H16z" fill="#1c2735" stroke="#536476" strokeWidth="4" /><path d="M23 19h74v37H23z" fill="#0c4260" /><path d="M25 47l17-11 13 7 12-19 18 8" fill="none" stroke="#41d39d" strokeWidth="3" /><path d="M24 50l17-7 14 4 12-13 19 4" fill="none" stroke="#e6b342" strokeWidth="2" /><path d="M54 63h12v10H54zM39 75h42v5H39z" fill="#303d4e" stroke="#20232b" strokeWidth="2" /></svg>
  if (kind === 'server') return <svg className="furniture-art" viewBox="0 0 120 90" aria-hidden="true" shapeRendering="crispEdges"><path d="M27 8h66v76H27z" fill="#26394c" stroke="#18232f" strokeWidth="4" /><path d="M35 16h50v17H35zM35 38h50v17H35zM35 60h50v17H35z" fill="#152535" stroke="#526a7a" strokeWidth="2" /><circle cx="44" cy="24" r="3" fill="#58e7b1" /><circle cx="44" cy="46" r="3" fill="#54bdf0" /><circle cx="44" cy="68" r="3" fill="#f2cb62" /><path d="M54 24h21M54 46h21M54 68h21" stroke="#718b97" strokeWidth="3" /></svg>
  if (kind === 'lounge') return <svg className="furniture-art" viewBox="0 0 120 90" aria-hidden="true" shapeRendering="crispEdges"><path d="M16 36h88v34H16z" fill="#536b8a" stroke="#263142" strokeWidth="4" /><path d="M21 25h31v37H21zM68 25h31v37H68z" fill="#657e9a" stroke="#263142" strokeWidth="4" /><path d="M16 69h88v9H16z" fill="#354760" stroke="#263142" strokeWidth="3" /><path d="M28 78v7M93 78v7" stroke="#263142" strokeWidth="4" /></svg>
  if (kind === 'boardroom') return <svg className="furniture-art" viewBox="0 0 160 86" aria-hidden="true" shapeRendering="crispEdges"><path d="M16 43L80 12l64 31-64 31z" fill={color} stroke="#5d3925" strokeWidth="4" /><path d="M39 42l41-20 41 20-41 20z" fill="#9d5d2e" /><path d="M68 32h24v13H68z" fill="#2a7fa2" stroke="#1c3445" strokeWidth="3" /><path d="M29 40h-10v18h16M131 40h10v18h-16M64 70v10M96 70v10" fill="none" stroke="#4c3226" strokeWidth="4" /></svg>
  if (kind === 'chair') return <svg className="furniture-art" viewBox="0 0 80 90" aria-hidden="true" shapeRendering="crispEdges"><path d="M18 14h44v42H18z" fill="#425879" stroke="#222d3a" strokeWidth="4" /><path d="M12 52h56v17H12z" fill="#536f91" stroke="#222d3a" strokeWidth="4" /><path d="M21 69v14M59 69v14" stroke="#222d3a" strokeWidth="4" /></svg>
  if (kind === 'lamp') return <svg className="furniture-art" viewBox="0 0 70 100" aria-hidden="true" shapeRendering="crispEdges"><path d="M34 34v54M18 88h34" stroke="#6e4a2d" strokeWidth="5" /><path d="M12 16h46L52 40H18z" fill="#ffe994" stroke="#8d6435" strokeWidth="4" /><path d="M21 25h28" stroke="#fff8c6" strokeWidth="3" /></svg>
  if (kind === 'bookcase') return <svg className="furniture-art" viewBox="0 0 100 180" aria-hidden="true" shapeRendering="crispEdges"><path d="M9 8h82v164H9z" fill="#6e3b24" stroke="#38251f" strokeWidth="5" /><path d="M17 18h66v34H17zM17 62h66v34H17zM17 106h66v54H17z" fill="#33272a" stroke="#a45d31" strokeWidth="4" /><path d="M25 26v20M35 22v24M48 27v19M60 21v25M71 28v18M27 71v20M41 66v25M54 73v18M68 68v24M28 115v39M41 119v35M55 113v41M70 121v33" stroke="#6f9c82" strokeWidth="7" /><path d="M25 26v20M48 27v19M68 68v24M55 113v41" stroke="#d49b48" strokeWidth="3" /></svg>
  if (kind === 'reception') return <svg className="furniture-art" viewBox="0 0 180 90" aria-hidden="true" shapeRendering="crispEdges"><path d="M10 24h160v45H10z" fill={color} stroke="#5a3825" strokeWidth="4" /><path d="M22 34h136v23H22z" fill="#76431f" /><path d="M33 40h114v12H33z" fill="#9b5b2b" /><path d="M33 42h114v8" fill="#ffe8a6" opacity=".8" /><path d="M28 70v10M152 70v10" stroke="#4d3025" strokeWidth="5" /><rect x="49" y="9" width="34" height="18" fill="#273648" stroke="#18232e" strokeWidth="3" /><path d="M55 14h22v8H55z" fill="#67b5da" /></svg>
  return <svg className="furniture-art" viewBox="0 0 140 90" aria-hidden="true" shapeRendering="crispEdges"><path d="M10 30h120v38H10z" fill={color} stroke="#593523" strokeWidth="4" /><path d="M53 8h34v27H53z" fill="#253547" stroke="#18232e" strokeWidth="3" /><path d="M58 13h24v15H58z" fill="#4fa4c4" /><path d="M21 68v14M119 68v14" stroke="#4a2f25" strokeWidth="4" /><path d="M38 52h28" stroke="#f1d49a" strokeWidth="4" /></svg>
}

export function WallBookcase({ className = '' }: { className?: string }) {
  return <svg className={`wall-bookcase ${className}`} viewBox="0 0 100 180" aria-hidden="true" shapeRendering="crispEdges"><path d="M9 8h82v164H9z" fill="#6e3b24" stroke="#38251f" strokeWidth="5" /><path d="M17 18h66v34H17zM17 62h66v34H17zM17 106h66v54H17z" fill="#33272a" stroke="#a45d31" strokeWidth="4" /><path d="M25 26v20M35 22v24M48 27v19M60 21v25M71 28v18M27 71v20M41 66v25M54 73v18M68 68v24M28 115v39M41 119v35M55 113v41M70 121v33" stroke="#6f9c82" strokeWidth="7" /><path d="M25 26v20M48 27v19M68 68v24M55 113v41" stroke="#d49b48" strokeWidth="3" /></svg>
}

export function WallChart() {
  return <svg className="wall-chart" viewBox="0 0 420 150" aria-hidden="true" shapeRendering="crispEdges"><rect width="420" height="150" fill="#e9d8a5" stroke="#472b2a" strokeWidth="8" /><path d="M28 116h360M28 22v94" stroke="#75514a" strokeWidth="3" /><path d="M48 100h24V68H48zM86 100h24V48H86zM124 100h24V80h-24zM162 100h24V36h-24z" fill="#c36c37" /><path d="M228 93l35-22 26 12 36-45 44 14" fill="none" stroke="#a54d40" strokeWidth="5" /><path d="M228 101l35-19 26 21 36-20 44 5" fill="none" stroke="#3b7582" strokeWidth="3" /></svg>
}
