/**
 * Plin: robozinho mensageiro que avisa quando há uma versão nova do Pomo.
 * Segura uma plaquinha "Atualização disponível". Animações em plin.css.
 */
export function plinSvg(): string {
  return `<svg class="plin" viewBox="0 0 240 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Atualização disponível">
  <ellipse cx="120" cy="197" rx="56" ry="4" fill="#000" opacity=".15"/>
  <g class="plin-bob">
    <g class="plin-sign">
      <rect x="115" y="80" width="10" height="56" rx="3" fill="#A9824A"/>
      <rect x="22" y="6" width="196" height="78" rx="12" fill="#FFF8E1" stroke="#8A6D3B" stroke-width="4"/>
      <circle cx="56" cy="45" r="21" fill="#7C6CF0"/>
      <path d="M56 32 L43 47 H51 V58 H61 V47 H69 Z" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>
      <g font-family="'Segoe UI',system-ui,sans-serif" font-weight="800" fill="#3B2F8F">
        <text x="84" y="40" font-size="17" textLength="122" lengthAdjust="spacingAndGlyphs">ATUALIZAÇÃO</text>
        <text x="84" y="63" font-size="17" textLength="112" lengthAdjust="spacingAndGlyphs">DISPONÍVEL</text>
      </g>
    </g>
    <line x1="97" y1="126" x2="88" y2="108" stroke="#5A4BC9" stroke-width="4" stroke-linecap="round"/>
    <circle class="plin-ping" cx="87" cy="105" r="6" fill="none" stroke="#FFD43B" stroke-width="2"/>
    <circle class="plin-bulb" cx="87" cy="105" r="6" fill="#FFD43B"/>
    <ellipse cx="101" cy="195" rx="14" ry="5" fill="#FFB020"/>
    <ellipse cx="139" cy="195" rx="14" ry="5" fill="#FFB020"/>
    <ellipse cx="120" cy="158" rx="44" ry="38" fill="#7C6CF0"/>
    <ellipse cx="120" cy="184" rx="26" ry="9" fill="#fff" opacity=".16"/>
    <rect x="90" y="139" width="60" height="36" rx="17" fill="#1E1B3A"/>
    <g class="plin-eye"><circle cx="107" cy="154" r="6.5" fill="#5EE7FF"/><circle cx="109" cy="152" r="2" fill="#fff"/></g>
    <g class="plin-eye"><circle cx="133" cy="154" r="6.5" fill="#5EE7FF"/><circle cx="135" cy="152" r="2" fill="#fff"/></g>
    <path d="M110 165 Q120 173 130 165" fill="none" stroke="#5EE7FF" stroke-width="3" stroke-linecap="round"/>
    <path d="M82 150 C79 130 94 118 112 108" fill="none" stroke="#5A4BC9" stroke-width="12" stroke-linecap="round"/>
    <path d="M158 150 C161 130 146 118 128 108" fill="none" stroke="#5A4BC9" stroke-width="12" stroke-linecap="round"/>
    <ellipse cx="116" cy="103" rx="8" ry="7" fill="#FFB020" stroke="#D98200" stroke-width="2.5"/>
    <ellipse cx="124" cy="103" rx="8" ry="7" fill="#FFB020" stroke="#D98200" stroke-width="2.5"/>
  </g>
</svg>`;
}

export function mountPlin(host: HTMLElement, width: number): SVGElement {
  host.innerHTML = plinSvg();
  const svg = host.firstElementChild as SVGElement;
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(Math.round((width * 200) / 240)));
  return svg;
}
