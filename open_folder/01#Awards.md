## Awards

This desktop hides more than it shows. Every secret you find, and every corner you explore, earns a trophy here.

Your awards stay in this browser. Locked secrets only give a hint.

<award-list></award-list>

<style>
award-list { display: block; margin: 16px 0; }
.aw-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; margin: 20px 0 10px; }
.aw-total { font-weight: 600; }
award-list .aw-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 42%)); justify-content: space-around; gap: 6px 24px; margin: 0; padding: 0; list-style: none; }
@media (max-width: 520px) { award-list .aw-grid { grid-template-columns: minmax(0, 1fr); } }
.aw-section { margin: 0; }
.aw-card { display: flex; gap: 12px; align-items: center; margin: 0; padding: 6px 0; opacity: 0.6; }
.aw-earned { opacity: 1; }
.aw-badge { flex: none; display: flex; flex-direction: column; align-items: center; gap: 4px; }
.aw-circle { display: grid; place-items: center; width: 53px; height: 53px; border-radius: 50%; border: 4px solid color-mix(in srgb, currentColor 35%, transparent); }
.aw-earned .aw-circle { border-color: var(--theme-primary, #4fc1ff); background: color-mix(in srgb, var(--theme-primary, #4fc1ff) 15%, transparent); }
.aw-icon { width: 29px; height: 29px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.aw-earned .aw-icon { stroke: var(--theme-primary, #4fc1ff); }
.aw-stars { display: flex; gap: 1px; font-size: 0.75em; line-height: 1; }
.aw-star { opacity: 0.25; }
.aw-star-on { opacity: 1; color: var(--theme-primary, #4fc1ff); }
.aw-body { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1; }
.aw-name, .aw-desc { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.aw-name { font-weight: 600; }
.aw-desc, .aw-count { font-size: 0.85em; opacity: 0.8; }
@property --p { syntax: "<number>"; inherits: true; initial-value: 0; }
.aw-ring { position: relative; border-color: transparent; }
.aw-ring::before { content: ""; position: absolute; inset: -4px; border-radius: 50%; background: conic-gradient(var(--theme-primary, #4fc1ff) calc(var(--p) * 1%), color-mix(in srgb, currentColor 35%, transparent) 0); -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 4.5px), #000 calc(100% - 4px)); mask: radial-gradient(farthest-side, transparent calc(100% - 4.5px), #000 calc(100% - 4px)); animation: aw-ring-fill 1.6s ease-out both; }
@keyframes aw-ring-fill { from { --p: 0; } }
@media (prefers-reduced-motion: reduce) { .aw-ring::before { animation: none; } }
</style>
