# 個人簡歷網頁（Google Sheets 後台 ＋ 免費靜態託管）

這是一個**完全免費、免維護伺服器**的科技簡約風個人簡歷網頁（支援深色／淺色切換、手機電腦自適應、一鍵匯出 A4 PDF）：
- **資料維護**：全部在 **Google 試算表** 裡修改，改完重整網頁立刻更新（每一列都有「顯示 TRUE/FALSE」開關，想暫時隱藏某段經歷一鍵切換）。
- **前端託管**：免費部署到 **GitHub Pages** 或 **Vercel**，網址乾淨專業、完全沒有 Google Apps Script 灰色警告橫幅！

---

## 5 分鐘上線步驟

### 步驟 1：建立你的 Google 試算表後台
1. 打開 [sheets.new](https://sheets.new) 建立一份空白試算表，左上角改名為 `我的個人簡歷資料庫`。
2. 點上方選單 **「擴充功能 → Apps Script」**。
3. 把預設程式碼刪掉，將 [gas/ResumeApi.gs](./gas/ResumeApi.gs) 全選複製貼上，按 `Cmd+S` 存檔。
4. 上方函式選單選 **`initResumeTemplate`** → 按 **▶ 執行**（第一次會要求 Google 授權，點進階 → 允許）。
   - ✨ 程式會自動幫你建好 **6 個分頁（基本資料、聯絡方式、工作經歷、技能專長、學歷與證照、專案作品）** 與可編輯的範例資料！
5. 點右上角 **部署 → 新增部署作業 → ⚙ 選「網頁應用程式」**：
   - 執行身分：**我**
   - 誰可以存取：**所有人**
   - 點 **部署**，複製產生的 `/exec` 網址。

### 步驟 2：把 API 網址貼進前端
1. 打開 [app.js](./app.js) 第 7 行：
   ```javascript
   const RESUME_API_URL = '貼上剛剛複製的_/exec_網址';
   ```
2. （可選）順手改一下 [index.html](./index.html) 裡的 `<title>` 與 `og:title` / `og:description`，分享到 LINE 時縮圖文字會顯示你的名字。

### 步驟 3：免費部署上線（二選一，都免綁卡！）

#### 方式 A：GitHub Pages（最經典免費）
1. 在 [GitHub](https://github.com/new) 建一個新的 **Public** Repository（例如命名 `resume`）。
2. 把 `index.html`、`styles.css`、`app.js` 這 3 個檔案上傳（或 `git push`）上去。
3. 到該 Repo 的 **Settings → Pages**：
   - Source 選 **Deploy from a branch** → Branch 選 `main` / `/ (root)` → 按 Save。
4. 等 1 分鐘，你的專屬簡歷網址 **`https://你的GitHub帳號.github.io/resume/`** 就上線了！

#### 方式 B：Vercel（更新最快）
1. 前往 [vercel.com](https://vercel.com) 用 GitHub 登入 → 點 **Add New Project** 匯入剛剛的 Repo → 直接按 **Deploy**。
2. 30 秒拿到 `https://你的專案.vercel.app`，之後每次改 GitHub 都會自動更新。

---

## 日常維護技巧
- **改內容**：直接打開你的 Google 試算表修改文字、新增經歷或把「顯示」欄改成 `FALSE`。
- **立刻看更新**：網頁有 60 秒快取讓訪客秒開；剛改完試算表想立刻看最新畫面，只要在網址後面加上 **`?refresh=1`**（例如 `https://.../resume/?refresh=1`）重整即可！
- **存成 PDF 寄給 HR**：直接點網頁右上角 **「PDF」** 按鈕，選擇「另存為 PDF」，已內建乾淨白底 A4 排版！
