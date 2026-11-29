import type { AvatarState } from '../core/machine';

/** SVG do Pomo (tomate-coruja). Os estados são trocados pelo atributo data-state no <svg>. */
export function avatarSvg(): string {
  return (
    '<svg class="pomo" data-state="foco" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
    '<ellipse cx="100" cy="190" rx="52" ry="6" fill="#000" opacity=".12"/>' +
    '<g class="bob">' +
    '<g class="only o-livre"><path d="M30 96 C30 28 170 28 170 96" fill="none" stroke="#1C1F26" stroke-width="7" stroke-linecap="round"/><rect x="21" y="86" width="17" height="34" rx="8" fill="#1C1F26"/><rect x="162" y="86" width="17" height="34" rx="8" fill="#1C1F26"/></g>' +
    '<ellipse class="wl d" cx="34" cy="122" rx="15" ry="28" transform="rotate(12 34 122)"/>' +
    '<ellipse class="wr d" cx="166" cy="122" rx="15" ry="28" transform="rotate(-12 166 122)"/>' +
    '<ellipse class="b" cx="100" cy="114" rx="68" ry="66"/>' +
    '<ellipse cx="100" cy="138" rx="40" ry="32" fill="#fff" opacity=".2"/>' +
    '<path d="M100 50 C90 28 66 24 58 36 C74 36 90 40 100 54Z" fill="#3DBB6E"/>' +
    '<path d="M100 50 C110 28 134 24 142 36 C126 36 110 40 100 54Z" fill="#2FA05B"/>' +
    '<rect x="97" y="38" width="6" height="16" rx="3" fill="#2A8A4E"/>' +
    '<g class="eye"><circle cx="75" cy="98" r="21" fill="#fff"/><circle class="pupil" cx="75" cy="99" r="10" fill="#1C1F26"/><circle cx="79" cy="94" r="3.2" fill="#fff"/></g>' +
    '<g class="eye"><circle cx="125" cy="98" r="21" fill="#fff"/><circle class="pupil" cx="125" cy="99" r="10" fill="#1C1F26"/><circle cx="129" cy="94" r="3.2" fill="#fff"/></g>' +
    '<g class="only o-desc"><path d="M58 100 Q75 112 92 100" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M108 100 Q125 112 142 100" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g>' +
    '<g class="only o-cheek"><circle cx="52" cy="124" r="8" fill="#fff" opacity=".35"/><circle cx="148" cy="124" r="8" fill="#fff" opacity=".35"/></g>' +
    '<path d="M91 116 L109 116 L100 132Z" fill="#FFB020"/>' +
    '<ellipse cx="82" cy="182" rx="13" ry="6" fill="#FFB020"/><ellipse cx="118" cy="182" rx="13" ry="6" fill="#FFB020"/>' +
    '<g class="only o-paus"><rect x="136" y="150" width="9" height="26" rx="3" fill="#fff"/><rect x="152" y="150" width="9" height="26" rx="3" fill="#fff"/></g>' +
    '</g>' +
    '<g font-family="system-ui,sans-serif" font-weight="700" fill="#3DD6A3"><text class="zz" x="140" y="62" font-size="22">z</text><text class="zz zz2" x="152" y="44" font-size="28">Z</text></g>' +
    '<g fill="#FFD43B"><path class="sp" d="M28 52l4 10 10 4-10 4-4 10-4-10-10-4 10-4z"/><path class="sp sp2" d="M172 40l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/><path class="sp sp3" d="M176 108l3 7 7 3-7 3-3 7-3-7-7-3 7-3z"/></g>' +
    '</svg>'
  );
}

export function mountAvatar(host: HTMLElement, size: number): SVGElement {
  host.innerHTML = avatarSvg();
  const svg = host.firstElementChild as SVGElement;
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  return svg;
}

export function setAvatarState(svg: SVGElement, state: AvatarState): void {
  if (svg.getAttribute('data-state') !== state) svg.setAttribute('data-state', state);
}

export const PHASE_COLOR: Record<AvatarState, string> = {
  foco: '#E5484D',
  livre: '#4DA3FF',
  fim: '#E5484D',
  descanso: '#3DD6A3',
  acorda: '#3DD6A3',
  pausado: '#A07578',
};

export const PHASE_LABEL: Record<AvatarState, string> = {
  foco: 'Foco',
  livre: 'Timer livre',
  fim: 'Foco concluído',
  descanso: 'Descanso',
  acorda: 'Descanso terminou',
  pausado: 'Pausado',
};
