/** 查看器、图片编辑与截图共用的线框图标；颜色始终由当前主题决定。 */
export const UI_ICON_PATHS = {
  keyboard:
    '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M11 10h.01M15 10h.01M19 10h.01M7 14h.01M10 14h7"/>',
  folder: '<path d="M3 7V5h7l2 2h9v12H3z"/>',
  image:
    '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="1.5"/><path d="m21 15-6-6-7 8-3-3-2 2"/>',
  pencil: '<path d="m14 5 5 5M4 20l4-1L20 7l-4-4L4 15z"/>',
  scan: '<path d="M8 3H3v5M16 3h5v5M3 16v5h5M21 16v5h-5"/>',
  rect: '<rect x="4" y="5" width="16" height="14" rx="2"/>',
  circle: '<circle cx="12" cy="12" r="7.5"/>',
  arrow: '<path d="M5 19 19 5M13 5h6v6"/>',
  pen: '<path d="M4 19Q6 7 8.5 13T12 12t3.5 1T20 5"/>',
  mosaic:
    '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  text: '<path d="M5 5V3h14v2M12 3v18"/>',
  number: '<circle cx="12" cy="12" r="9"/><path d="m10 9 2-2v10M9 17h6"/>',
  highlight: '<path d="m8 14 7-10 5 4-8 9-4-3ZM4 21h16M5 17l3-3 4 3-4 2H5Z"/>',
  redact: '<rect x="3" y="6" width="18" height="12" rx="1" fill="currentColor" stroke="none"/>',
  close: '<path d="m7 7 10 10M17 7 7 17"/>',
  linkOff: '<path d="M9 17H7A5 5 0 0 1 7 7M15 7h2a5 5 0 0 1 4 8M8 12h4M2 2l20 20"/>',
  refresh:
    '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8M21 3v5h-5M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16M8 16H3v5"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  copy: '<rect x="8" y="8" width="11" height="11" rx="1.5"/><path d="M16 8V5H5v11h3"/>',
  save: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  beautify:
    '<rect x="3" y="3" width="18" height="18" rx="3"/><rect x="7" y="7" width="10" height="10" rx="1"/><path d="m15 3 6 6"/>',
} as const;

export function iconSvg(path: string) {
  return `<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
}

export function uiIcon(name: keyof typeof UI_ICON_PATHS) {
  return iconSvg(UI_ICON_PATHS[name]);
}
