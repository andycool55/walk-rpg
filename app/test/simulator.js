// 在雲端 Mac 的模擬 iPhone 裡自動試玩（只有 Debug 版會載入，見 GameViewController.swift）
// 用 console.log 回報，simulator.sh 負責收集和判斷成敗。模擬器沒有計步器，所以走路靠模擬定位
(() => {
  const PHASE = '__PHASE__', say = s => console.log('WALKTEST ' + s), sleep = ms => new Promise(r => setTimeout(r, ms));
  const ok = (name, v, more = '') => say(`${v ? 'PASS' : 'FAIL'} ${name} ${more}`);
  const until = async (f, s) => { for (let i = 0; i < s * 5; i++) { try { if (f()) return true; } catch { } await sleep(200); } return false; };
  const shot = async name => { webkit.messageHandlers.walkShot.postMessage(name); await sleep(4000); };
  const $ = s => document.querySelector(s), toasts = []; addEventListener('error', e => say('FAIL 程式錯誤 ' + e.message));
  if (PHASE === 'restore') localStorage.clear(); // 假裝網頁存檔被系統清掉，看 app 那份能不能救回來
  (async () => {
    ok('遊戲載入', await until(() => self.game && /開始/.test($('#go').textContent), 180)); ok('接上 app 功能', !!self.appNative && Capacitor.isNativePlatform(), 'secure=' + isSecureContext);
    if (PHASE === 'restore') { const s = JSON.parse(localStorage.getItem('walk-rpg-save') || '{}'); ok('存檔還原', s.prog?.novice?.lv >= 4 && game.hero.prog.novice.lv === s.prog.novice.lv, `職業 ${s.prog?.novice?.lv} 級`); return say('DONE'); }
    new MutationObserver(() => toasts.push($('#toast').textContent)).observe($('#toast'), { childList: true, characterData: true, subtree: true });
    await shot('start'); $('#start').click(); await sleep(1500); game.testLevel(3); $('#walk').click();
    ok('模擬器不能計步時有說明', await until(() => toasts.some(t => /改用移動距離/.test(t)), 5), toasts.join('/')); 
    ok('定位後換成真實地圖', await until(() => game.street.proj, 40), toasts.join('/'));
    ok('移動時判斷成走路', await until(() => ['slow', 'walk'].includes(game.info().pace), 25), JSON.stringify(game.pace.state(0) && game.info().pace));
    ok('走路出怪', await until(() => game.info().n + game.info().kills > 0, 40), JSON.stringify(game.info())); await shot('walk');
    ok('地圖來源標示', !$('#credit').hidden); const top = $('#info').getBoundingClientRect().top; ok('上方避開瀏海', top > 40, `top=${top} 畫面=${innerWidth}x${innerHeight}`); await sleep(500); say('DONE');
  })().catch(e => say('FAIL 測試中斷 ' + e.message));
})();
