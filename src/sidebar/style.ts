import { SLOT_SELECTOR } from "./layout-css";

/**
 * 見出し行と 純正の一覧へ足すボタンの見た目
 */
export const STYLE = `
.dwf-row{box-sizing:border-box;flex:none;height:34px;margin-top:4px;border-radius:var(--dsw-radius-md);padding:0 8px;padding-inline-start:calc(8px + var(--dwf-indent,0px));cursor:pointer;user-select:none;color:var(--dsw-alias-label-secondary);display:flex;align-items:center;gap:6px}
.dwf-row.dwf-top{margin-top:4px}
.dwf-row.dwf-first{margin-top:0}
.dwf-row:hover,.dwf-row.dwf-menuOpen{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}
.dwf-row{position:relative}
.dwf-row.dwf-drop-inside{background:var(--dsw-alias-interactive-bg-hover);box-shadow:inset 0 0 0 1px var(--dsw-alias-state-business-primary)}
.dwf-row.dwf-drop-before:before,.dwf-row.dwf-drop-after:after{content:"";position:absolute;left:calc(8px + var(--dwf-indent,0px));right:4px;height:2px;border-radius:1px;background:var(--dsw-alias-state-business-primary);pointer-events:none}
.dwf-row.dwf-drop-before:before{top:-3px}
.dwf-row.dwf-drop-after:after{bottom:-3px}
.dwf-slot{width:16px;height:20px;color:var(--dsw-alias-label-tertiary);flex:none;display:inline-flex;align-items:center;justify-content:center}
.dwf-arrow{transition:transform .15s var(--ds-ease-in-out)}
.dwf-arrowOpen{transform:rotate(90deg)}
.dwf-emoji{font-size:14px;line-height:1}
.dwf-title{flex:1;min-width:0;font-size:13px;font-weight:600;line-height:20px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
.dwf-count{flex:none;color:var(--dsw-alias-label-tertiary);font-size:11px;line-height:16px}
.dwf-row:is(:hover,:focus-within,.dwf-menuOpen) .dwf-count{display:none}
.dwf-actions{flex:none;height:20px;align-items:center;gap:15px;display:none}
.dwf-row:is(:hover,:focus-within,.dwf-menuOpen) .dwf-actions{display:inline-flex}
@media(hover:none){.dwf-actions{display:inline-flex}}
div.dwf-folderMenu[data-anchor-side]{position-try-fallbacks:none;inset:auto;left:var(--dwf-menu-left,12px);top:max(var(--dsh-frame-overlay-top,12px),var(--dwf-menu-top,12px))}
.dwf-folderMenu:not([data-dwf-positioned]){visibility:hidden}
.dwf-iconButton{border-radius:var(--dsw-radius-xs);cursor:pointer;width:16px;height:16px;color:var(--dsw-alias-label-tertiary);background:0 0;border:none;flex:none;justify-content:center;align-items:center;padding:0;display:inline-flex}
.dwf-iconButton:hover{color:var(--dsw-alias-label-primary)}
.dwf-headerButton{border-radius:var(--dsw-radius-sm);cursor:pointer;width:28px;height:28px;color:var(--dsw-alias-label-secondary);background:0 0;border:none;flex:none;justify-content:center;align-items:center;padding:0;display:inline-flex}
.dwf-headerButton:hover{background:var(--dsw-alias-interactive-bg-hover)}
${SLOT_SELECTOR} > :first-child > :first-child:has(input[tabindex="0"]) > .dwf-headerButton{display:none}
${SLOT_SELECTOR} [role="tree"]:has(> .dwf-row[class*="dwf-drop-"]) > :not(.dwf-row){&::before,&::after{display:none !important}}
${SLOT_SELECTOR} :has(> [role="tree"] > .dwf-row[class*="dwf-drop-"]) > span[aria-hidden="true"]{display:none !important}
.dwf-pickerModal{width:min(440px,100%);padding-bottom:0}
.dwf-picker{display:flex;flex-direction:column;gap:8px;margin:0 -24px;min-inline-size:0;border:0;padding:0}
.dwf-pickerSearch{margin:0 16px}
.dwf-pickerMain{display:flex;height:320px;border-top:.5px solid var(--dsw-alias-border-l2)}
.dwf-pickerRail{flex:none;display:flex;flex-direction:column;gap:2px;padding:6px;overflow-y:auto;background:var(--dsw-alias-bg-layer-1);border-right:.5px solid var(--dsw-alias-border-l2)}
.dwf-pickerRailButton{width:32px;height:32px;flex:none;border:none;border-radius:var(--dsw-radius-sm);background:0 0;cursor:pointer;color:var(--dsw-alias-label-tertiary);display:inline-flex;align-items:center;justify-content:center;filter:grayscale(1);opacity:.7}
.dwf-pickerRailButton:hover,.dwf-pickerRailButton[aria-selected=true]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);filter:none;opacity:1}
.dwf-pickerRailButton .dwf-emoji{font-size:18px}
.dwf-pickerScroll{flex:1;min-width:0;overflow-y:auto;padding:0 10px 10px;position:relative}
.dwf-pickerHead{position:sticky;top:0;z-index:1;margin:0;padding:10px 4px 6px;font-size:11px;font-weight:600;letter-spacing:.02em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary);background:var(--dsw-alias-bg-layer-2)}
.dwf-pickerGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(36px,1fr));gap:2px}
.dwf-pickerItem{height:36px;border:none;border-radius:var(--dsw-radius-sm);background:0 0;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary);padding:0}
.dwf-pickerItem .dwf-emoji{font-size:22px}
.dwf-pickerItem:hover,.dwf-pickerItem:focus-visible{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary);outline:none}
.dwf-pickerItem[aria-pressed=true]{box-shadow:inset 0 0 0 1.5px var(--dsw-alias-state-business-primary)}
.dwf-pickerEmpty{margin:24px 0;text-align:center;color:var(--dsw-alias-label-tertiary);font-size:13px}
.dwf-pickerFooter{display:flex;align-items:center;gap:10px;padding:10px 16px;border-top:.5px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-bg-layer-1)}
.dwf-pickerPreview{width:28px;height:28px;flex:none;display:inline-flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-primary)}
.dwf-pickerPreview .dwf-emoji{font-size:24px}
.dwf-picker{position:relative}
.dwf-pickerCell{position:relative;display:block}
.dwf-pickerCell .dwf-pickerItem{width:100%}
.dwf-pickerRemove{position:absolute;top:-3px;right:-3px;width:16px;height:16px;border-radius:50%;border:none;padding:0;cursor:pointer;display:none;align-items:center;justify-content:center;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);box-shadow:0 0 0 .5px var(--dsw-alias-border-l4)}
.dwf-pickerCell:hover .dwf-pickerRemove,.dwf-pickerRemove:focus-visible{display:inline-flex}
.dwf-pickerRemove:hover{color:var(--dsw-alias-state-error-primary,#e5484d)}
.dwf-pickerAdd{border:1px dashed var(--dsw-alias-border-l4);color:var(--dsw-alias-label-tertiary)}
.dwf-pickerCustomHint{margin:6px 4px 0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}
.dwf-pickerDrop{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:600;color:var(--dsw-alias-state-business-primary);background:color-mix(in srgb,var(--dsw-alias-bg-layer-2) 85%,transparent);border:2px dashed var(--dsw-alias-state-business-primary);border-radius:var(--dsw-radius-md);pointer-events:none}
[data-slot="sidebar.workspaces"] [role="tree"]:has(> .dwf-row) + [aria-hidden="true"]{display:none !important}
[data-slot="sidebar.workspaces"] [role="tree"]:has(> .dwf-row) [data-row-key]{transform:none !important}
.dwf-customImage{display:block;object-fit:contain}
.dwf-customTint{display:inline-block;background:currentColor;-webkit-mask-size:contain;mask-size:contain;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;-webkit-mask-position:center;mask-position:center}
.dwf-pickerName{flex:1;min-width:0;font-size:13px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dwf-modalBody{display:flex;flex-direction:column;gap:8px}
.dwf-modalText{color:var(--dsw-alias-label-secondary);font-size:13px;line-height:20px;margin:0}
.dwf-modalAction{min-width:72px}
`;
