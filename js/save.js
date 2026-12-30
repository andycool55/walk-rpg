// 進度存在這支手機的瀏覽器裡。只存等級、經驗、步數，不存攻擊力等數值，這樣改數值後舊存檔照樣能用
const KEY = 'walk-rpg-save';
export function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
export function save(part) { try { localStorage.setItem(KEY, JSON.stringify({ ...load(), ...part })); } catch { /* 不能存檔時照樣能玩 */ } }
