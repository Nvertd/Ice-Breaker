// All text lives here, one block per language. Every text change covers all of them; a test compares
// the blocks. To add a language, translate a block, and list it in LANGUAGES and matchLanguage below.
export const STRINGS = {
  en: {
    sep: ', ', title: 'Ice Breaker', tagline: 'Lay runs and groups, rearrange the table, and empty your rack first.',
    madeBy: 'Inspired by Rummikub, invented by Ephraim Hertzano.\nmade by {maker} with {claude}',
    fullScreen: 'Full screen', exitFull: 'Leave full screen',
    swipeUp: 'Swipe up', swipeWhy: 'Hides the address bar', language: 'Language',
    toLight: 'Switch to light mode', toDark: 'Switch to dark mode', allGames: 'All games', yourName: 'Your name', namePlaceholder: 'Name',
    nameRule: 'English letters and numbers, up to {n}', randomName: 'Random name', changePicture: 'Change picture', removePicture: 'Remove picture',
    createRoom: 'Create a room', roomCode: 'Room code', join: 'Join', joinRoom: 'Join room {code}', backTo: 'Back to room {code}', howTo: 'How to play', changeLog: 'Change log',
    rulesShort: 'Rules', settings: 'Settings', save: 'Save', cancel: 'Cancel', close: 'Close', profile: 'Your profile', editProfile: 'Edit your profile',
    copyLink: 'Copy invite link', clickCopy: 'Click to copy link', copyCode: 'Copy room code', codeCopied: 'Room code copied', copied: 'Link copied',
    qrLabel: 'QR code that opens the invite link for room {code}', random: 'Random', host: 'Host', offline: 'Offline', openSeat: 'Open seat',
    removePlayer: 'Remove {name}', start: 'Start game', waitHost: 'Waiting for {name} to start the game.', debug: 'Debug mode', debugWhat: 'What debug mode does',
    debugOn: 'Debug', getLog: 'Debug log', logIntro: 'Everything recorded in this room so far. It will be public once saved.', logAll: 'All', logLatest: 'Latest: {name}', logSave: 'Save to GitHub',
    logDownload: 'Download', logUpload: 'Open GitHub upload',
    logLong: 'This log is too long to hand over directly. Download it, then drop the file on the GitHub upload page.', waiting: 'Waiting for {names} to rejoin',
    waitTitle: 'Waiting for players to rejoin', waitText: 'Play resumes when everyone is back.', again: 'Play again', backToRoom: 'Back to room',
    seeBoard: 'See the table', result: 'Result', waitAgain: 'Waiting for the host to start again.', endGame: 'End game', endSure: 'End this game for everyone?',
    endText: 'Everyone goes back to the room, and this game is lost.', endMatch: 'Everyone goes back to the room, and this match is lost.', keepPlaying: 'Keep playing', notice_ended: '{name} ended the game',
    notice_back: '{name} brought everyone back to the room', leave: 'Leave', stay: 'Stay', leaveSure: 'Leave this room?',
    leaveText: 'You can come back from the home page for 10 minutes.', leaveLast: 'Nobody else is here, so you will need the room code to come back.',
    connecting: 'Connecting to the room\u2026', reconnecting: 'Connection lost. Reconnecting\u2026', stepServer: 'Reach the game server', stepJoin: 'Join the room',
    attempt: 'Attempt {n}', slow: 'This is taking longer than usual.',
    whyServer: 'Your browser can\u2019t reach the game server. Check your connection, or try another network.',
    whyRoom: 'The server answered, but the room didn\u2019t. Try reloading the page.', details: 'Connection details', connInfo: 'Connection info',
    connIntro: 'What this browser saw while connecting. If someone is stuck, send this and their report.', copyReport: 'Copy report', sendReport: 'Send to GitHub',
    reportCopied: 'Report copied', err_missing: 'There is no open room with that code. Check it with your host.',
    err_playing: 'That room is in the middle of a game. Ask the host to return to the room, then join.', err_removed: 'The host removed you from the room.',
    err_bad: 'Could not join. Reload and try again.', err_picture: 'That file could not be read as a picture. Try a JPG or PNG.',
    err_code: 'Room codes have 5 letters or numbers.',
    goesFirst: 'Who goes first', needPlayers: 'Invite a friend or add a bot to start.', err_full: 'That room already has 6 players.',
    debugInfo: 'Records moves, connections, errors and each player\u2019s browser, without names or tiles. Nothing is sent until the host saves the log to GitHub, where it is public.',
    reportNote: 'No names, tiles or network addresses are included. Sending needs a GitHub account, and the report will be public.',
    clock: 'Time per turn', noClock: 'No limit', match: 'Match', oneGame: '1 game', bestOf: 'Best of {n}', matchInfo: 'All {n} games are played. The most points in total win.',
    gameOf: 'Game {n} of {of}', standings: 'Points after {n} of {of}', gameNo: 'Game {n}', total: 'Total', nextGame: 'Next game', waitNext: 'Waiting for the host to start the next game.',
    youWinMatch: 'You win the match', winsMatch: '{name} wins the match', tie: 'Tie: {names}', mostPoints: 'Most points after {n} games', minutes: '{n} min', seconds: '{n} s', customTime: 'Your own time', timeRule: 'From 10 seconds to 30 minutes', unitS: 'Seconds', unitM: 'Minutes',
    addBot: 'Add bot', botLevel: 'Bot difficulty', levelOf: '{n} of 5', custom: 'Custom', advanced: 'Advanced',
    trait: {
      reach: ['Rearranging', 'Sets a bot can take apart at once'],
      patience: ['Patience', 'How long it looks for more moves'],
      notice: ['Attention', 'Chance to notice each tile it holds'],
      math: ['Arithmetic', 'Chance to spot its first 30 points'],
      habit: ['Personality', 'How often habits beat good sense'],
      pace: ['Speed', 'How quickly it moves'],
    },
    wholeTable: 'Whole table', percent: '{n}%',

    color: { red: 'red', blue: 'blue', yellow: 'yellow', white: 'white' }, tile: '{color} {n}', joker: 'joker',
    table: 'Table', rack: 'Your rack', tilesLeft: '{n} tiles', notOpen: 'Still needs 30 points for a first move',
    yourTurn: 'Your turn', turnOf: '{name}\u2019s turn', playOrDraw: 'Lay a tile, or draw', playOrPass: 'Lay a tile, or pass', openFirst: 'First move: {n} points of your own',
    why: { sets: 'Some sets aren\u2019t finished', own: 'Your first move can only use your own tiles', points: '{n} of 30 points' }, ready: 'Looks good',
    thinking: 'Thinking\u2026', laid: ['', '{name} laid 1 tile', '{name} laid {n} tiles'], opened: '{name} broke the ice', drew: '{name} drew a tile', passed: '{name} passed',
    done: 'Done', draw: 'Draw', pass: 'Pass', undo: 'Undo', reset: 'Take everything back', byRun: 'Sort into runs', byGroup: 'Sort into groups', stays: 'Tiles from the table stay on the table',
    youWin: 'You win', wins: '{name} wins', winEmpty: 'Rack empty', winLow: 'No moves left. Lowest rack wins with {n}.',
    rules: [
      ['Goal', 'Be the first to lay every tile on your rack.'],
      ['Sets', 'A run is three or more tiles of one color in a row. A group is three or four tiles of one number in different colors.'],
      ['Break the ice', 'Your first move must be worth at least 30 points, using only your own tiles. A tile is worth its number.'],
      ['Your turn', 'After that, lay at least one tile per turn. You may take sets apart and rearrange the whole table, as long as every set is complete when you finish. If you can\u2019t or don\u2019t want to, draw a tile.'],
      ['Moving tiles', 'Drag tiles to any place on the table, or tap them and then tap where they go. Tiles that touch make a set. Shift-click a tile, or press and hold it, to take everything next to it that belongs with it. You can drag tiles around your rack at any time and leave spaces, also while others play. The sort button tidies it up again.'],
      ['Jokers', 'The snowflake stands for any tile. It can be moved once you have broken the ice, but it stays on the table.'],
      ['Time', 'When time runs out, a finished move counts. Otherwise your tiles come back and you draw one.'],
      ['Points', 'Everyone else loses what is left on their rack, 30 for a joker, and the winner gets the total. When the pile is empty and nobody can play, the lowest rack wins.'],
      ['Matches', 'A best of 3, 5 or 7 plays every game and adds up the points. The highest total wins, whoever won the most games.'],
    ],
  },
  'zh-Hant': {
    sep: '、', title: 'Ice Breaker', tagline: '湊出順組和群組，重組牌桌，搶先出完手上的牌。',
    madeBy: '靈感來自 Ephraim Hertzano 發明的拉密（Rummikub）。\n由 {maker} 與 {claude} 共同製作',
    fullScreen: '全螢幕', exitFull: '離開全螢幕',
    swipeUp: '向上滑', swipeWhy: '隱藏網址列', language: '語言',
    toLight: '切換為淺色模式', toDark: '切換為深色模式', allGames: '所有遊戲', yourName: '你的名字', namePlaceholder: '名字',
    nameRule: '只能用英文字母和數字，最多 {n} 個字', randomName: '隨機名字', changePicture: '更換頭像', removePicture: '移除頭像',
    createRoom: '建立房間', roomCode: '房間代碼', join: '加入', joinRoom: '加入房間 {code}', backTo: '回到房間 {code}', howTo: '玩法說明', changeLog: '更新紀錄',
    rulesShort: '規則', settings: '設定', save: '儲存', cancel: '取消', close: '關閉', profile: '個人資料', editProfile: '編輯個人資料',
    copyLink: '複製邀請連結', clickCopy: '點一下複製連結', copyCode: '複製房間代碼', codeCopied: '已複製房間代碼', copied: '已複製連結',
    qrLabel: '房間 {code} 的邀請連結 QR 碼', random: '隨機', host: '房主', offline: '離線', openSeat: '空位',
    removePlayer: '移除 {name}', start: '開始遊戲', waitHost: '等待 {name} 開始遊戲。', debug: '除錯模式', debugWhat: '除錯模式的用途',
    debugOn: '除錯中', getLog: '除錯紀錄', logIntro: '這個房間到目前為止的所有紀錄。儲存後會公開。', logAll: '全選', logLatest: '最新：{name}', logSave: '存到 GitHub',
    logDownload: '下載', logUpload: '開啟 GitHub 上傳頁',
    logLong: '這份紀錄太長，無法直接帶過去。請先下載，再把檔案拖到 GitHub 上傳頁。', waiting: '等待 {names} 重新加入',
    waitTitle: '等待玩家回來', waitText: '全員回來後會自動繼續。', again: '再玩一局', backToRoom: '回到房間',
    seeBoard: '查看牌桌', result: '結果', waitAgain: '等待房主再開一局。', endGame: '結束遊戲', endSure: '要結束所有人的這一局嗎？',
    endText: '所有人會回到房間，這一局無法復原。', endMatch: '所有人會回到房間，這場比賽無法復原。', keepPlaying: '繼續玩', notice_ended: '{name} 結束了遊戲',
    notice_back: '{name} 帶大家回到房間', leave: '離開', stay: '留下', leaveSure: '要離開房間嗎？',
    leaveText: '10 分鐘內可以從首頁回來。', leaveLast: '房間裡沒有其他人了，之後要輸入房間代碼才能回來。',
    connecting: '正在連線到房間…', reconnecting: '連線中斷，正在重新連線…', stepServer: '連上遊戲伺服器', stepJoin: '加入房間',
    attempt: '第 {n} 次嘗試', slow: '連線時間比平常久。',
    whyServer: '瀏覽器連不上遊戲伺服器。請檢查網路，或換個網路試試。',
    whyRoom: '伺服器有回應，但房間沒有。請重新整理頁面。', details: '連線細節', connInfo: '連線資訊',
    connIntro: '連線時，這個瀏覽器看到的狀況。如果有人卡住，請送出這份和對方的報告。', copyReport: '複製報告', sendReport: '送到 GitHub',
    reportCopied: '已複製報告', err_missing: '找不到這個代碼的房間，請向房主確認。',
    err_playing: '這個房間正在遊戲中。請房主先回到房間，你再加入。', err_removed: '房主把你移出了房間。',
    err_bad: '無法加入，請重新整理再試一次。', err_picture: '無法讀取這個圖片檔，請改用 JPG 或 PNG。',
    err_code: '房間代碼是 5 個英文字母或數字。',
    goesFirst: '誰先開始', needPlayers: '邀請朋友或加入電腦才能開始。', err_full: '這個房間已經有 6 位玩家。',
    debugInfo: '記錄出牌、連線、錯誤和每位玩家的瀏覽器資訊，不含名字和手牌。在房主把紀錄存到 GitHub 之前，不會送出任何內容；存上去之後任何人都看得到。',
    reportNote: '不包含名字、手牌或網路位址。送出需要 GitHub 帳號，而且報告會公開。',
    clock: '每回合時間', noClock: '不限時', match: '比賽', oneGame: '1 局', bestOf: '{n} 局制', matchInfo: '{n} 局全部打完，總分最高的人獲勝。',
    gameOf: '第 {n} 局，共 {of} 局', standings: '{n}/{of} 局後的積分', gameNo: '第 {n} 局', total: '總分', nextGame: '下一局', waitNext: '等待房主開始下一局。',
    youWinMatch: '你贏得比賽', winsMatch: '{name} 贏得比賽', tie: '平手：{names}', mostPoints: '{n} 局後總分最高', minutes: '{n} 分鐘', seconds: '{n} 秒', customTime: '自訂時間', timeRule: '10 秒到 30 分鐘', unitS: '秒', unitM: '分鐘',
    addBot: '加入電腦', botLevel: '電腦強度', levelOf: '{n} / 5', custom: '自訂', advanced: '進階',
    trait: {
      reach: ['重組能力', '一次能拆開幾組牌'],
      patience: ['耐心', '花多久尋找更多走法'],
      notice: ['專注', '注意到每張手牌的機率'],
      math: ['算術', '看出自己湊滿 30 點的機率'],
      habit: ['個性', '多常憑習慣而不是判斷出牌'],
      pace: ['速度', '出手有多快'],
    },
    wholeTable: '整個牌桌', percent: '{n}%',

    color: { red: '紅', blue: '藍', yellow: '黃', white: '白' }, tile: '{color} {n}', joker: '百搭牌',
    table: '牌桌', rack: '你的牌架', tilesLeft: '{n} 張牌', notOpen: '還沒破冰，首次出牌需要 30 點',
    yourTurn: '輪到你了', turnOf: '輪到 {name}', playOrDraw: '出牌，或拿一張', playOrPass: '出牌，或跳過', openFirst: '破冰：用自己的牌湊 {n} 點',
    why: { sets: '有牌組還沒完成', own: '破冰只能用自己的牌', points: '{n} / 30 點' }, ready: '可以出牌',
    thinking: '思考中…', laid: ['', '{name} 出了 1 張牌', '{name} 出了 {n} 張牌'], opened: '{name} 破冰了', drew: '{name} 拿了一張牌', passed: '{name} 跳過',
    done: '完成', draw: '拿牌', pass: '跳過', undo: '復原', reset: '全部收回', byRun: '依順組排列', byGroup: '依群組排列', stays: '桌上的牌必須留在桌上',
    youWin: '你贏了', wins: '{name} 獲勝', winEmpty: '牌出完了', winLow: '無牌可出，剩 {n} 點，最低者獲勝。',
    rules: [
      ['目標', '搶先出完牌架上所有的牌。'],
      ['牌組', '順組是三張以上同色的連續數字。群組是三張或四張數字相同、顏色不同的牌。'],
      ['破冰', '第一次出牌必須只用自己的牌，而且總共至少 30 點。每張牌的點數就是它的數字。'],
      ['輪到你時', '破冰之後，每回合至少出一張牌。你可以拆開牌組、重組整個牌桌，只要結束時每一組都完整。不能出或不想出，就從共用牌堆拿一張牌。'],
      ['移動牌', '把牌拖到桌上任何位置，或先點牌、再點要放的地方。相鄰的牌會成為一組。按住 Shift 點一張牌，或長按它，可以拿起旁邊同組的所有牌。牌架上的牌隨時可以拖動，也能留空格，別人的回合也行。按排列按鈕就會重新整理。'],
      ['百搭牌', '雪花可以代替任何一張牌。破冰之後可以移動它，但它必須留在桌上。'],
      ['時間', '時間到時，已完成的出牌算數。否則牌會收回，並拿一張。'],
      ['計分', '其他人依牌架上剩下的點數扣分，百搭牌算 30 點，贏家得到這些分數的總和。共用牌堆拿完又沒有人能出牌時，剩下點數最低的人獲勝。'],
      ['比賽', '3、5 或 7 局制會打完每一局並加總分數。總分最高的人獲勝，不看誰贏的局數多。'],
    ],
  },
};

export const LANGUAGES = { en: 'English', 'zh-Hant': '繁體中文' };
const KEY = 'ice-breaker:lang';
// Which of our languages suits a browser language such as zh-TW.
export const matchLanguage = tag => (/^zh\b/i.test(tag) ? 'zh-Hant' : /^en\b/i.test(tag) ? 'en' : null);
let current = 'en';
export const language = () => current;
export function setLanguage(tag, keep = true) {
  if (!STRINGS[tag]) return;
  current = tag;
  if (globalThis.document) document.documentElement.lang = tag;
  if (keep) try { localStorage.setItem(KEY, tag); } catch {}
}
let saved;
try { saved = globalThis.localStorage?.getItem(KEY); } catch {}
// The player's own choice first, then the device's languages in order.
setLanguage(STRINGS[saved] ? saved : (globalThis.navigator?.languages ?? []).map(matchLanguage).find(Boolean) ?? 'en', false);

export const t = (key, vars = {}) => {
  const s = STRINGS[current][key] ?? STRINGS.en[key] ?? key;
  return typeof s === 'string' ? fill(s, vars) : s;
};
export const fill = (s, vars) => s.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
