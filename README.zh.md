<div align="center">

# Dropby

**看看谁来过你的主页：访客地图、每日访问量、逐条记录。**<br>
运行在你自己的 Cloudflare 免费账号里，公共计数网站崩了也不影响你。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/VVeiCao/dropby)

[English](README.md) · [安装](#安装) · [常见问题](#常见问题) · MIT 许可证

<img src="docs/dashboard.png" width="820" alt="仪表盘：访问次数、每日访问量、世界地图、来源和访问记录">

<sub>图中为演示数据，界面支持中文</sub>

</div>

> [!NOTE]
> **测试中。** 本地测试已全部通过，一键部署还在真实账号上试用。

## 安装

**1. 点上面的按钮。** 登录 [Cloudflare](https://dash.cloudflare.com/sign-up) 和 GitHub（都免费），设一个至少 8 位的 `ADMIN_PASSWORD`，其他都不用改。

**2. 在你的网站里粘贴一行**，放在 `</body>` 前：

```html
<script defer src="https://你的地址.workers.dev/t.js"></script>
```

**3. 打开 `https://你的地址.workers.dev`**，输入密码就能看。

`你的地址.workers.dev` 是第 1 步完成后 Cloudflare 显示的网址。

## 在主页上放小地图

<img src="docs/map.png" width="420" alt="带圆点和总访问次数的世界地图">

```html
<img src="https://你的地址.workers.dev/map.svg" width="400" alt="访客地图" onerror="this.remove()">
```

可选。所有人都能看到，但只显示汇总。深色页面在网址后加 `?theme=dark`。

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
| `ADMIN_PASSWORD` | Cloudflare → 你的 Worker → Settings → Variables and Secrets | 查看密码，改了以后所有人要重新登录 |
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

<sub>地图轮廓来自 [Natural Earth](https://www.naturalearthdata.com/)，公有领域。</sub>
