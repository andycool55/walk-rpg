// 進度存在這支手機的瀏覽器裡。只存等級、經驗、步數、裝備編號，不存攻擊力等數值，這樣改數值後舊存檔照樣能用
// 手機 app 會另外存一份在 app 的儲存空間，開啟時先還原（app/src/boot.js）
const KEY = 'walk-rpg-save', OLD = KEY + '-old', HEAD = 'WALKRPG1'; let frozen = false; // frozen：匯入後等重新載入，這段時間不要再寫進度
export function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
export function save(part) { if (frozen) return; try { const s = JSON.stringify({ ...load(), ...part }); localStorage.setItem(KEY, s); self.appNative?.save(s); } catch { /* 不能存檔時照樣能玩 */ } }

/* ---------- 匯出和匯入：一串文字，自己收好，不會上傳 ---------- */
const sum = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
export function toCode(o = load()) { const b = btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))); return `${HEAD}.${b}.${sum(b)}`; }
export function fromCode(text) { // 看不懂或少了一段就回傳 null
  const [h, b, c, more] = String(text).replace(/\s+/g, '').split('.'); if (h !== HEAD || !b || more !== undefined || c !== sum(b)) return null;
  try { const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), x => x.charCodeAt(0)))); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch { return null; }
}
const put = async s => { localStorage.setItem(KEY, s); frozen = true; await self.appNative?.save(s); };
export async function replace(o) { const now = localStorage.getItem(KEY); if (now) localStorage.setItem(OLD, now); await put(JSON.stringify(o)); } // 換成匯入的進度，原本的留一份
export const hasOld = () => { try { return !!localStorage.getItem(OLD); } catch { return false; } };
export async function undo() { const s = localStorage.getItem(OLD), now = localStorage.getItem(KEY); if (!s) return; if (now) localStorage.setItem(OLD, now); await put(s); }
