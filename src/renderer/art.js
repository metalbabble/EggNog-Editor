// Hand-drawn SVG bits shared by the interface.

export const mug = (id) => `
<svg class="mug-art" viewBox="0 0 64 64" aria-hidden="true">
  <defs><clipPath id="${id}"><path d="M12 18h34v34a7 7 0 0 1-7 7H19a7 7 0 0 1-7-7z"/></clipPath></defs>
  <path d="M46 26h5a7 7 0 0 1 7 7v7a9 9 0 0 1-9 9h-3" fill="none" stroke="#c9404a" stroke-width="5"/>
  <path d="M12 18h34v34a7 7 0 0 1-7 7H19a7 7 0 0 1-7-7z" fill="#fffaf0" fill-opacity=".22"/>
  <g clip-path="url(#${id})"><rect class="mug-fill" x="12" y="18" width="34" height="42" fill="#f3d999"/></g>
  <path d="M12 18h34v34a7 7 0 0 1-7 7H19a7 7 0 0 1-7-7z" fill="none" stroke="#c9404a" stroke-width="4"/>
</svg>`;

export const bigMug = `
<svg viewBox="0 0 240 230" aria-hidden="true">
  <ellipse cx="112" cy="216" rx="84" ry="9" fill="#000" opacity=".18"/>
  <path d="M168 88h16a27 27 0 0 1 27 27v18a36 36 0 0 1-36 36h-9" fill="none" stroke="#a92f3b" stroke-width="17"/>
  <path d="M46 64h126v112a36 36 0 0 1-36 36H82a36 36 0 0 1-36-36z" fill="#c9404a"/>
  <path d="M46 112h126v46H46z" fill="#fff6e2"/>
  <g fill="#2f7a55"><path d="M57 149l13-27 13 27zM96 149l13-27 13 27zM135 149l13-27 13 27z"/></g>
  <g fill="#c9404a"><circle cx="89.500" cy="135" r="4"/><circle cx="128.500" cy="135" r="4"/></g>
  <ellipse cx="109" cy="64" rx="63" ry="15" fill="#a92f3b"/>
  <ellipse cx="109" cy="64" rx="55" ry="11" fill="#f3d999"/>
  <path d="M60 60c2-20 20-19 25-13 5-15 31-16 36-1 10-8 32-6 33 14 1 9-20 13-46 13s-49-4-48-13z" fill="#fffaf0"/>
  <g fill="#9a6236"><circle cx="86" cy="55" r="1.800"/><circle cx="98" cy="47" r="1.800"/><circle cx="110" cy="56" r="1.800"/><circle cx="121" cy="49" r="1.800"/><circle cx="133" cy="58" r="1.800"/><circle cx="76" cy="62" r="1.800"/></g>
  <g transform="rotate(16 150 40)">
    <path d="M146 62V22a13 13 0 0 1 26 0v7" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/>
    <path d="M146 62V22a13 13 0 0 1 26 0v7" fill="none" stroke="#d8323f" stroke-width="10" stroke-dasharray="7 9"/>
  </g>
</svg>`;

const deer = (x, y) => `
<g transform="translate(${x} ${y})" fill="#8a5a36" stroke="#8a5a36" stroke-linecap="round" stroke-linejoin="round">
  <ellipse cx="30" cy="34" rx="20" ry="9.500" stroke="none"/>
  <path d="M42 34L52 14l7 4-7 20z" stroke-width="3"/>
  <path d="M50 12c2-5 9-5 13-1l8 5c1 3-1 5-4 5H54z" stroke-width="1"/>
  <g fill="none" stroke-width="4"><path d="M44 40l12 6 6-3M40 42l5 12 7 3M18 41l-7 10-8 1M14 38L2 44l-3 8"/></g>
  <g fill="none" stroke="#d9b078" stroke-width="2.200"><path d="M53 11C48 6 48 1 50-4M49 3l-6-3M56 10c1-5 4-9 9-10M59 4l0-7"/></g>
  <circle cx="60" cy="13.500" r="1.200" fill="#1d1d1d" stroke="none"/>
  <path d="M43 28l9 8" stroke="#c9404a" stroke-width="3"/>
</g>`;

export const sleighArt = `
<svg width="400" height="120" viewBox="0 -8 400 120" aria-hidden="true">
  <g class="sparkles" fill="#f6d27a"><circle cx="6" cy="84" r="2"/><circle cx="20" cy="70" r="3"/><circle cx="34" cy="92" r="2"/><circle cx="46" cy="60" r="2"/><circle cx="14" cy="100" r="1.500"/></g>
  <path d="M150 56C190 50 220 58 256 52S320 46 350 46" fill="none" stroke="#d9b078" stroke-width="2"/>
  <path d="M70 48c-9-22 14-32 26-22 11 9 9 26 6 30z" fill="#7a4f8c"/><path d="M80 24l8-7 7 8" fill="none" stroke="#f6d27a" stroke-width="3"/>
  <path d="M116 52c-3-22 6-30 17-30s19 10 17 32z" fill="#c9404a"/>
  <path d="M130 42l22 9" stroke="#c9404a" stroke-width="8" stroke-linecap="round"/><circle cx="154" cy="52" r="4.500" fill="#fffaf0"/>
  <circle cx="135" cy="13" r="8.500" fill="#f2c5a0"/>
  <path d="M127 14c1 13 18 14 19 2-3 3-7 0-9-1-3 2-7 2-10-1z" fill="#fffaf0"/>
  <path d="M126 8c1-12 14-13 19-1z" fill="#c9404a"/><path d="M126 8c-6-2-10 1-11 5" stroke="#c9404a" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="114" cy="14" r="3.500" fill="#fffaf0"/>
  <rect x="124" y="6" width="23" height="4.500" rx="2.200" fill="#fffaf0"/>
  <path d="M58 36c-9 0-9 11 0 14 4 22 12 32 30 32h54c17 0 25-13 25-27 0-6-8-6-10-1-4 9-14 8-24 2-14-8-50 3-58-10-5-8-9-10-17-10z" fill="#a3242f"/>
  <path d="M66 54c10 11 40 4 60 10 14 4 26 2 32-4" fill="none" stroke="#f6d27a" stroke-width="3"/>
  <path d="M84 82l-5 12M136 82l5 12" stroke="#f6d27a" stroke-width="4"/>
  <path d="M58 94h108c13 0 17-9 13-16" fill="none" stroke="#f6d27a" stroke-width="4.500" stroke-linecap="round"/>
  ${deer(222, 26)}${deer(312, 18)}
  <circle cx="383" cy="33" r="4.500" fill="#ff4d4d"/>
</svg>`;

export const present = `
<svg class="present-art" viewBox="0 0 260 240" aria-hidden="true">
  <ellipse cx="130" cy="226" rx="104" ry="9" fill="#000" opacity=".25"/>
  <g class="present-box">
    <rect x="38" y="96" width="184" height="128" rx="6" fill="#c9404a"/>
    <g fill="#e06a70"><circle cx="66" cy="130" r="6"/><circle cx="92" cy="168" r="6"/><circle cx="62" cy="200" r="6"/><circle cx="174" cy="126" r="6"/><circle cx="198" cy="164" r="6"/><circle cx="172" cy="200" r="6"/></g>
    <rect x="114" y="96" width="32" height="128" fill="#f0c667"/>
  </g>
  <g class="present-lid">
    <path d="M130 66C96 14 46 26 62 54c9 15 44 16 68 12zM130 66c34-52 84-40 68-12-9 15-44 16-68 12z" fill="#f0c667"/>
    <path d="M126 62C104 36 74 34 80 48c5 9 28 14 46 14zM134 62c22-26 52-28 46-14-5 9-28 14-46 14z" fill="#c8963c"/>
    <rect x="26" y="66" width="208" height="38" rx="6" fill="#d9525b"/>
    <rect x="112" y="66" width="36" height="38" fill="#f6d584"/>
    <rect x="116" y="52" width="28" height="22" rx="8" fill="#f6d584"/>
  </g>
</svg>`;
