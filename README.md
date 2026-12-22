# 家用記帳

可以自己排版、自己挑功能的家用記帳 PWA。不需要後端，資料只存在每個人自己的裝置裡。

## 檔案

| 檔案 | 內容 |
|---|---|
| `index.html` | 主頁面 |
| `app.css` | 外觀 |
| `core.js` | 工具函式、資料儲存、事件系統、模組系統（安裝、權限、API） |
| `fx.js` | 動畫與操作回饋 |
| `widgets.js` | 核心小工具、版面畫布、拖曳排序、外觀設定 |
| `modules.js` | 所有模組：預算提醒、定期收支、圖表分析、快速範本 |
| `pages.js` | 各個頁面：首頁、紀錄、記一筆、模組市場、模組詳情、設定 |
| `app.js` | 畫面切換、所有點擊處理、啟動流程 |
| `manifest.json` | PWA 設定（名稱、圖示、全螢幕） |
| `sw.js` | 離線功能（有網路抓最新版，沒網路用快取） |
| `icon.svg` | App 圖示 |

## 架構重點

- **金額**一律用整數存，單位是「分」（185 元 = `18500`）。
- **日期**存成 `YYYY-MM-DD` 字串。
- **資料**存在 `localStorage` 的 `ledger-v1`，格式見 `core.js` 的 `L.seed()`。
- **模組**用 `L.register({...})` 註冊，可以提供：
  - `impl.widgets`：小工具（`name`、`desc`、`sizes`、`render(api, inst)`）
  - `impl.hooks`：事件（`app:ready`、`transaction:added`、`transaction:updated`、`transaction:deleted`）
  - `impl.slots`：插槽畫面（`record.form.extra`、`settings.panel`）
  - `impl.actions`：按鈕動作，按鈕寫 `data-action="mod:<模組id>:<動作>"`
- 模組只能透過 `L.api(id)` 存取資料，並受 `permissions` 限制。
- 核心程式不可以直接判斷是哪個模組。

## 版本

- v1.0.0：第一版。核心記帳、可自訂版面、模組市場、4 個模組、備份與還原、離線使用。
