// 進度存在這支手機的瀏覽器裡。只存等級、經驗、步數，不存攻擊力等數值，這樣改數值後舊存檔照樣能用
// 手機 app 會另外存一份在 app 的儲存空間，開啟時先還原（app/src/boot.js）
const KEY = 'walk-rpg-save';
export function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
export function save(part) { try { const s = JSON.stringify({ ...load(), ...part }); localStorage.setItem(KEY, s); self.appNative?.save(s); } catch { /* 不能存檔時照樣能玩 */ } }
