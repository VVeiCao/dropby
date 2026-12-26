<div align="center">

<img src="public/logo.svg" width="96" alt="">

# Dropby

**看看谁来过你的主页：访客地图、每日访问量、逐条记录。**<br>
运行在你自己的 Cloudflare 免费账号里，公共计数网站崩了也不影响你。

[English](README.md) · [安装](#安装) · [常见问题](#常见问题) · MIT 许可证

<picture><source media="(prefers-color-scheme: dark)" srcset="docs/dashboard-dark.png"><img src="docs/dashboard.png" width="820" alt="仪表盘：访问次数、每日访问量、世界地图、来源和访问记录"></picture>

<sub>图中为演示数据，界面支持中文</sub>

</div>

## 安装

大约 5 分钟，不用写代码。你需要有一个能修改 HTML 的网站，比如 GitHub Pages。

### 1. 注册两个免费账号

[GitHub](https://github.com/signup) 和 [Cloudflare](https://dash.cloudflare.com/sign-up)，已经有的跳过。

### 2. 部署你自己的一份

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/VVeiCao/dropby)

点上面的按钮。

**第一次用要先连接 GitHub：** 点 **New GitHub connection**，选**你自己的账号**（不要选组织），再点 **Install & Authorize**。Cloudflare 要用它把你的那份 Dropby 存到你的 GitHub。之后会跳到 “Select a repository” 页面，不用管它，**回到这里再点一次上面的部署按钮**。

然后填表：

1. **Git account**：选你的账号。
2. **ADMIN_PASSWORD**：决定谁能看你的访客记录。
   - **填 `public`**：不用密码。知道网址的人都能看到每条访问的时间、城市和来源。
   - **填你自己的密码**（至少 8 位）：只有你能看。
3. **SITES**：填你的网站，不带 `https://`，例如 `yourname.github.io`。
4. 其他都不用改，点 **Deploy**，等它完成。

完成后 Cloudflare 会给你一个网址，类似 `https://dropby.yourname.workers.dev`，复制下来。

### 3. 在你的网站里加一行

打开网站的 HTML 文件（一般是 `index.html`），把下面这行粘贴到 `</body>` 前面，网址换成你自己的：

```html
<script defer src="https://dropby.yourname.workers.dev/t.js"></script>
```

保存并发布网站。

### 4. 检查是否成功

先访问一下你的网站，再打开第 2 步得到的网址，设了密码的话先登录。列表最上面应该就是你自己的这次访问，你的网站最下面也会出现访客地图。确认没问题后，可以设置[不统计自己](#不统计自己)。

没有记录？先关掉广告拦截插件，再检查第 3 步的网址是不是你的，以及 `SITES` 和你的网站是否一致。

## 主页上的访客地图

<div align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/map-dark.svg"><img src="docs/map.svg" width="560" alt="世界地图，每个访客位置亮着一盏暖灯"></picture></div>

它会自动出现在你网页的最下面，并跟随网页自己的深浅和颜色。每一盏灯是一个有人来访的地方，世界上较亮的那一侧此刻正是白天。只显示总数和大致位置。

**想调整样式，打开 `https://dropby.yourname.workers.dev/embed`。** 边看预览边选大小、颜色和位置。你的网站下次加载时会自动用上新样式，不用改代码。

> [!IMPORTANT]
> 如果第 2 步保留了 `public`，装好后请马上打开这个页面点一次**保存**。第一个保存的浏览器会成为管理员，只有管理员能改你的地图。

<details>
<summary>想在代码里设置？</summary><br>

写在那行脚本里的选项优先于设置页，例如 `<script defer data-size="400" src="..."></script>`：

| 选项 | 可以填什么 |
|---|---|
| `data-size` | 宽度，例如 `400`（像素）或 `60%` |
| `data-color` | 灯光颜色，任何 CSS 颜色 |
| `data-ink` | 地图和文字颜色，默认跟随你的网页 |
| `data-theme` | `light` 浅色，`dark` 深色卡片 |
| `data-align` | `left`、`center`、`right` |
| `data-count` | `off` 不显示访问次数 |
| `data-link` | `off` 点击地图时不打开仪表盘 |
| `data-map` | `off` 不显示地图，只统计 |

想自己决定位置，就在那里加 `<div id="dropby-map"></div>`。当图片用（例如 GitHub 个人主页）：`![访客](https://dropby.yourname.workers.dev/map.svg)`，深色用 `map.svg?theme=dark`。
</details>

## 不统计自己

在你用的每个浏览器里打开一次 `你的网站/?notrack=1`。想恢复就打开 `你的网站/?notrack=0`。

## 常见问题

<details>
<summary><b>真的免费吗？</b></summary><br>

个人主页可以免费用。Cloudflare 免费版有每日额度（[Workers](https://developers.cloudflare.com/workers/platform/pricing/)、[D1](https://developers.cloudflare.com/d1/platform/pricing/)），远高于普通主页的访问量。万一超出，会暂停统计到 UTC 零点，你的网站照常工作。
</details>

<details>
<summary><b>会保存访客的哪些信息？</b></summary><br>

时间、推算的城市、从哪个网站来、进入的页面和浏览页数。不在你的网站上使用 cookie，也不保存 IP。区分访客用的编号每天更换。请自行确认当地是否要求隐私说明。
</details>

<details>
<summary><b>为什么城市不对，或者少了访问？</b></summary><br>

城市是按 IP 推算的，用 VPN 的人会显示 VPN 所在地。部分广告拦截插件会拦截统计，常见爬虫不计入。两次翻页间隔不到 30 分钟，算同一次访问。
</details>

<details>
<summary><b>为什么还在统计我自己？</b></summary><br>

无痕窗口不会记住设置，Safari 大约一周没访问也可能忘记。重新打开一次 `?notrack=1` 即可。
</details>

<details>
<summary><b>怎么改设置？</b></summary><br>

| 设置 | 在哪里改 | 作用 |
|---|---|---|
| `ADMIN_PASSWORD` | Cloudflare → 你的 Worker → Settings → Variables and Secrets | 查看密码。填 `public` 则知道网址的人都能看，修改后所有人要重新登录 |
| `SITES` | 你那份 repo 里的 `wrangler.jsonc` | 只接受这些网站的访问，例如 `yourname.github.io`，多个用逗号隔开，留空则不限制 |
| `PUBLIC_MAP` | 你那份 repo 里的 `wrangler.jsonc` | 填 `off` 关闭公开小地图 |
</details>

<details>
<summary><b>怎么在自己电脑上运行？</b></summary><br>

```sh
npm install
echo 'ADMIN_PASSWORD="local-password"' > .dev.vars
npm run dev
npm test
```

`scripts/demo-data.mjs` 开头写了怎样导入演示数据。
</details>

<sub>地图轮廓来自 [Natural Earth](https://www.naturalearthdata.com/)，公有领域。字体 [Geist](https://github.com/vercel/geist-font)，SIL 开放字体许可证。</sub>
