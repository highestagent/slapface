export const DOODLE_KINDS = [
  'gecko',
  'sparkles',
  'crown',
  'rocket',
  'heart',
  'diamond',
  'flame',
  'shades',
  'rainbow',
  'moon',
  'bolt',
  'starburst',
] as const;

export type DoodleKind = (typeof DOODLE_KINDS)[number];

export interface DoodleMeta {
  kind: DoodleKind;
  label: string;
  defaultColor: string;
  defaultSize: number;
}

export const DOODLE_CATALOG: DoodleMeta[] = [
  { kind: 'gecko', label: 'Gecko Buddy', defaultColor: '#4ADE80', defaultSize: 96 },
  { kind: 'sparkles', label: 'Sparkles', defaultColor: '#FFD43B', defaultSize: 78 },
  { kind: 'crown', label: 'King Crown', defaultColor: '#FFD43B', defaultSize: 82 },
  { kind: 'rocket', label: 'Moon Rocket', defaultColor: '#FF6B9D', defaultSize: 88 },
  { kind: 'heart', label: 'Candy Heart', defaultColor: '#FF5C93', defaultSize: 74 },
  { kind: 'diamond', label: 'Diamond', defaultColor: '#38BDF8', defaultSize: 80 },
  { kind: 'flame', label: 'Cozy Flame', defaultColor: '#FF8A3D', defaultSize: 80 },
  { kind: 'shades', label: 'Cool Shades', defaultColor: '#23202A', defaultSize: 92 },
  { kind: 'rainbow', label: 'Pastel Arc', defaultColor: '#FF8FAB', defaultSize: 102 },
  { kind: 'moon', label: 'Sleepy Moon', defaultColor: '#FFE066', defaultSize: 82 },
  { kind: 'bolt', label: 'Zap Bolt', defaultColor: '#FFD43B', defaultSize: 74 },
  { kind: 'starburst', label: 'Pop Star', defaultColor: '#A855F7', defaultSize: 82 },
];

const INK = '#23202A';

/**
 * Renders a hand-crafted kawaii/vinyl vector charm centered around (0, 0) in a 100x100 local box.
 */
export function renderDoodleInnerSvg(kind: DoodleKind, accentOverride?: string): string {
  switch (kind) {
    case 'gecko': {
      const skin = accentOverride ?? '#5CE083';
      return `<g stroke="${INK}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M -16 -34 C -10 -46 6 -46 10 -34 C 16 -43 28 -38 22 -26" fill="${skin}" />
        <ellipse cx="0" cy="4" rx="36" ry="30" fill="${skin}" />
        <ellipse cx="0" cy="14" rx="22" ry="14" fill="#D9FBE2" stroke="none" />
        <circle cx="-15" cy="-4" r="9.5" fill="#FFFFFF" />
        <circle cx="15" cy="-4" r="9.5" fill="#FFFFFF" />
        <circle cx="-14" cy="-3" r="4.8" fill="${INK}" stroke="none" />
        <circle cx="14" cy="-3" r="4.8" fill="${INK}" stroke="none" />
        <circle cx="-16" cy="-5.5" r="2.1" fill="#FFFFFF" stroke="none" />
        <circle cx="12" cy="-5.5" r="2.1" fill="#FFFFFF" stroke="none" />
        <ellipse cx="-24" cy="7" rx="6" ry="3.8" fill="#FF8FAB" stroke="none" opacity="0.85" />
        <ellipse cx="24" cy="7" rx="6" ry="3.8" fill="#FF8FAB" stroke="none" opacity="0.85" />
        <path d="M -9 10 Q 0 20 9 10" fill="none" stroke="${INK}" stroke-width="3.4" />
        <circle cx="-26" cy="-19" r="3" fill="#B7F4C8" stroke="none" />
      </g>`;
    }

    case 'sparkles': {
      const main = accentOverride ?? '#FFD43B';
      return `<g stroke="${INK}" stroke-width="3.4" stroke-linejoin="round">
        <path d="M -8 -40 Q -4 -12 22 -8 Q -4 -4 -8 24 Q -12 -4 -38 -8 Q -12 -12 -8 -40 Z" fill="${main}" />
        <path d="M 24 4 Q 26 18 40 20 Q 26 22 24 36 Q 22 22 8 20 Q 22 18 24 4 Z" fill="#7DD3FC" />
        <circle cx="28" cy="-24" r="6" fill="#FF8FAB" />
        <circle cx="-30" cy="24" r="4.5" fill="#86EFAC" />
      </g>`;
    }

    case 'crown': {
      const gold = accentOverride ?? '#FFD43B';
      return `<g stroke="${INK}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M -36 24 L -40 -14 L -16 4 L 0 -24 L 16 4 L 40 -14 L 36 24 Z" fill="${gold}" />
        <rect x="-36" y="18" width="72" height="12" rx="6" fill="#FFB703" />
        <circle cx="-40" cy="-16" r="5.5" fill="#FF5C93" />
        <circle cx="0" cy="-26" r="6.5" fill="#38BDF8" />
        <circle cx="40" cy="-16" r="5.5" fill="#4ADE80" />
        <circle cx="0" cy="8" r="5" fill="#FF5C93" stroke-width="2.5" />
        <path d="M -22 12 L -14 12" stroke="#FFFFFF" stroke-width="3" opacity="0.8" />
      </g>`;
    }

    case 'rocket': {
      const body = accentOverride ?? '#FFFFFF';
      return `<g stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M -12 24 C -20 38 -8 46 0 42 C 8 46 20 38 12 24 Z" fill="#FF8A3D" />
        <path d="M -6 24 C -9 32 -2 37 0 34 C 2 37 9 32 6 24 Z" fill="#FFE066" stroke="none" />
        <path d="M -18 4 L -36 22 L -16 24 Z" fill="#FF5C93" />
        <path d="M 18 4 L 36 22 L 16 24 Z" fill="#FF5C93" />
        <path d="M 0 -42 C 20 -26 24 0 18 24 L -18 24 C -24 0 -20 -26 0 -42 Z" fill="${body}" />
        <path d="M -14 -24 Q 0 -30 14 -24 L 0 -42 Z" fill="#FF5C93" />
        <circle cx="0" cy="-4" r="11" fill="#7DD3FC" />
        <circle cx="-3.5" cy="-7" r="3" fill="#FFFFFF" stroke="none" />
      </g>`;
    }

    case 'heart': {
      const pink = accentOverride ?? '#FF5C93';
      return `<g stroke="${INK}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M 0 36 C -22 20 -40 4 -40 -14 C -40 -29 -27 -38 -14 -38 C -5 -38 0 -31 0 -25 C 0 -31 5 -38 14 -38 C 27 -38 40 -29 40 -14 C 40 4 22 20 0 36 Z" fill="${pink}" />
        <path d="M -25 -18 C -25 -25 -18 -29 -12 -27" fill="none" stroke="#FFFFFF" stroke-width="4.2" opacity="0.88" />
        <circle cx="-26" cy="-7" r="2.6" fill="#FFFFFF" stroke="none" opacity="0.85" />
      </g>`;
    }

    case 'diamond': {
      const cyan = accentOverride ?? '#38BDF8';
      return `<g stroke="${INK}" stroke-width="3.5" stroke-linejoin="round">
        <polygon points="-24,-28 24,-28 42,-4 0,38 -42,-4" fill="${cyan}" />
        <polygon points="-24,-28 0,-4 -42,-4" fill="#BAE6FD" />
        <polygon points="24,-28 42,-4 0,-4" fill="#0EA5E9" />
        <polygon points="-14,-28 14,-28 0,-4" fill="#E0F2FE" />
        <line x1="-42" y1="-4" x2="42" y2="-4" />
        <line x1="-14" y1="-4" x2="0" y2="38" />
        <line x1="14" y1="-4" x2="0" y2="38" />
      </g>`;
    }

    case 'flame': {
      const outer = accentOverride ?? '#FF7A2F';
      return `<g stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M 2 -42 C 18 -22 34 -8 34 10 C 34 28 20 40 0 40 C -20 40 -34 28 -34 10 C -34 -4 -24 -16 -16 -24 C -16 -14 -10 -10 -8 -14 C -10 -28 -4 -36 2 -42 Z" fill="${outer}" />
        <path d="M 0 -6 C 12 4 18 14 18 22 C 18 32 10 38 0 38 C -10 38 -18 32 -18 22 C -18 14 -12 4 0 -6 Z" fill="#FFE066" stroke="none" />
        <circle cx="-9" cy="18" r="3" fill="${INK}" stroke="none" />
        <circle cx="9" cy="18" r="3" fill="${INK}" stroke="none" />
        <ellipse cx="-16" cy="23" rx="4" ry="2.4" fill="#FF5C93" stroke="none" opacity="0.7" />
        <ellipse cx="16" cy="23" rx="4" ry="2.4" fill="#FF5C93" stroke="none" opacity="0.7" />
        <path d="M -4 24 Q 0 28 4 24" fill="none" stroke="${INK}" stroke-width="2.6" />
      </g>`;
    }

    case 'shades': {
      const frame = accentOverride ?? '#23202A';
      return `<g stroke="${INK}" stroke-width="3.2" stroke-linejoin="round">
        <rect x="-46" y="-14" width="92" height="10" rx="4" fill="${frame}" />
        <path d="M -42 -10 H -6 V 10 C -6 17 -12 22 -24 22 C -36 22 -42 17 -42 10 Z" fill="${frame}" />
        <path d="M 6 -10 H 42 V 10 C 42 17 36 22 24 22 C 12 22 6 17 6 10 Z" fill="${frame}" />
        <path d="M -35 -3 L -27 -3 L -33 9 L -38 9 Z" fill="#FFFFFF" stroke="none" opacity="0.9" />
        <path d="M -23 -3 L -18 -3 L -24 9 L -28 9 Z" fill="#FFFFFF" stroke="none" opacity="0.55" />
        <path d="M 13 -3 L 21 -3 L 15 9 L 10 9 Z" fill="#FFFFFF" stroke="none" opacity="0.9" />
        <path d="M 25 -3 L 30 -3 L 24 9 L 20 9 Z" fill="#FFFFFF" stroke="none" opacity="0.55" />
      </g>`;
    }

    case 'rainbow': {
      const top = accentOverride ?? '#FF6B9D';
      return `<g stroke="${INK}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M -38 14 A 38 38 0 0 1 38 14" fill="none" stroke="${top}" stroke-width="11" />
        <path d="M -28 14 A 28 28 0 0 1 28 14" fill="none" stroke="#FFD43B" stroke-width="10" />
        <path d="M -18 14 A 18 18 0 0 1 18 14" fill="none" stroke="#4ADE80" stroke-width="9" />
        <path d="M -9 14 A 9 9 0 0 1 9 14" fill="none" stroke="#38BDF8" stroke-width="8" />
        <path d="M -44 14 A 44 44 0 0 1 44 14" fill="none" stroke="${INK}" stroke-width="3.2" />
        <g fill="#FFFFFF" stroke="${INK}" stroke-width="3">
          <path d="M -44 26 H -20 A 8 8 0 0 0 -22 10 A 11 11 0 0 0 -42 12 A 7 7 0 0 0 -44 26 Z" />
          <path d="M 20 26 H 44 A 7 7 0 0 0 42 12 A 11 11 0 0 0 22 10 A 8 8 0 0 0 20 26 Z" />
        </g>
      </g>`;
    }

    case 'moon': {
      const yellow = accentOverride ?? '#FFE066';
      return `<g stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
        <path d="M 16 -36 C -8 -36 -28 -16 -28 8 C -28 30 -8 44 16 40 C 30 37 38 28 40 22 C 20 28 0 14 2 -8 C 4 -22 14 -30 24 -34 C 21 -35 19 -36 16 -36 Z" fill="${yellow}" />
        <path d="M -14 4 Q -9 9 -4 4" fill="none" stroke="${INK}" stroke-width="3" />
        <ellipse cx="-16" cy="14" rx="5" ry="3" fill="#FF8FAB" stroke="none" opacity="0.8" />
        <path d="M 26 -14 L 29 -6 L 37 -3 L 29 0 L 26 8 L 23 0 L 15 -3 L 23 -6 Z" fill="#FFFFFF" stroke-width="2.4" />
      </g>`;
    }

    case 'bolt': {
      const yellow = accentOverride ?? '#FFD43B';
      return `<g stroke="${INK}" stroke-width="3.6" stroke-linejoin="round">
        <polygon points="6,-42 -28,4 -2,4 -12,42 30,-8 4,-8" fill="${yellow}" />
        <path d="M 0 -26 L -14 -4" stroke="#FFFFFF" stroke-width="3.5" stroke-linecap="round" opacity="0.85" />
      </g>`;
    }

    case 'starburst': {
      const purple = accentOverride ?? '#A855F7';
      const pts: string[] = [];
      for (let i = 0; i < 16; i += 1) {
        const angle = (i * Math.PI) / 8 - Math.PI / 2;
        const r = i % 2 === 0 ? 40 : 25;
        pts.push(`${(Math.cos(angle) * r).toFixed(1)},${(Math.sin(angle) * r).toFixed(1)}`);
      }
      return `<g stroke="${INK}" stroke-width="3.5" stroke-linejoin="round">
        <polygon points="${pts.join(' ')}" fill="${purple}" />
        <circle cx="-8" cy="-3" r="3.4" fill="#FFFFFF" stroke="none" />
        <circle cx="8" cy="-3" r="3.4" fill="#FFFFFF" stroke="none" />
        <path d="M -7 7 Q 0 15 7 7" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" />
      </g>`;
    }
  }
}
