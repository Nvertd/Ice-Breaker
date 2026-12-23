// What players see in the change log, newest first, as short titles in every language. Small changes made
// close together share one entry, and the ones nobody would miss are left out. build is the one a change
// came with. Write 'new' for a new entry: `npm run stamp` fills in the build.
export const CHANGES = [
  {
    date: '2026-12-23',
    items: [
      { build: 'f5e434d', en: 'Home page tiles you can play with', 'zh-Hant': '首頁的牌可以互動' },
      { build: 'ece10ac', en: 'Tiles snap to matching sets from further away', 'zh-Hant': '牌會從更遠處吸附到相配的牌組' },
      { build: 'ece10ac', en: 'The table starts small and adds rows as it fills', 'zh-Hant': '牌桌一開始較小，牌多了會增加列數' },
      { build: 'bc5b2f0', en: 'Traditional Chinese', 'zh-Hant': '繁體中文' },
      { build: '25b9636', en: 'Place your own tiles freely, with spaces', 'zh-Hant': '自己的牌可以隨意擺放，也能留空格' },
      { build: 'ff52812', en: 'More room on iPhones: swipe up to hide the address bar', 'zh-Hant': 'iPhone 空間更大：向上滑隱藏網址列' },
      { build: '641ef5a', en: 'Full screen button', 'zh-Hant': '全螢幕按鈕' },
      { build: '0815af6', en: 'Arrange your rack by dragging, even between turns', 'zh-Hant': '拖動整理牌架，別人的回合也行' },
      { build: '0815af6', en: 'More room for the table and names on phones', 'zh-Hant': '手機上的牌桌和名字有更多空間' },
      { build: '6c5b5a9', en: '30 and 45 second turns, or your own time', 'zh-Hant': '30 秒和 45 秒回合，或自訂時間' },
    ],
  },
  {
    date: '2026-12-22',
    items: [
      { build: 'c56db58', en: 'Matches: best of 3, 5 or 7', 'zh-Hant': '比賽：3、5 或 7 局制' },
      { build: '482f0eb', en: 'Fixed tiles vanishing from the rack', 'zh-Hant': '修正牌架上的牌消失的問題' },
      { build: '26f536b', en: 'Bots move one piece at a time', 'zh-Hant': '電腦一次移動一組牌' },
      { build: 'bff6c72', en: 'Sorting puts complete sets first', 'zh-Hant': '排列時先放完整的牌組' },
      { build: '5529278', en: 'Free placement on a grid, and grabbing whole chains', 'zh-Hant': '在格子上自由擺放，並能拿起整串牌' },
      { build: '5529278', en: 'New tile colors: red, blue, yellow and white', 'zh-Hant': '新的牌色：紅、藍、黃、白' },
      { build: 'fa4d3b5', en: 'First version', 'zh-Hant': '第一個版本' },
    ],
  },
];
