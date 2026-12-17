# PCL 文档（中文版镜像）

本仓库是 [Point Cloud Library (PCL)](https://pointclouds.org/) 1.15.1-dev 文档的本地化静态镜像，包含：

- **tutorials/**：官方教程（Sphinx 生成，已完成中文化）；
- **advanced/**：进阶文档（Sphinx 生成，已完成中文化）；
- **doxygen-api/**：Doxygen API 参考文档（含部分中文覆盖层）。

所有页面均为静态 HTML，不依赖构建步骤，可部署到任何静态 HTTP 托管服务。

📣 项目介绍与宣传展示见 [宣传文档.md](宣传文档.md)。

## 在线访问

GitHub Pages 已启用：

```
https://aoldcat1997.github.io/pcl_document/
```

打开后进入根目录 `index.html` 导航页，可跳转到教程、进阶文档与 API 文档。仓库包含 `.nojekyll` 文件，因此 GitHub Pages 会按原样静态托管（不经过 Jekyll 处理，下划线目录 `_static/`、`_images/` 等可正常访问）。

## 关于 Gitee Pages 的重要说明

**Gitee Pages 服务已于 2024 年 5 月下线**，Gitee 官方在反馈仓库中回复“由于不可抗原因，Pages 服务已经下线，暂无具体计划再次上线”。当前：

- 仓库的「服务」菜单中不再有 Gitee Pages 入口；
- 访问 `https://gitee.com/<用户>/<仓库>/pages` 会返回 404；
- 因此无法通过 Gitee 仓库直接开启静态网页托管，`https://changdong199700.gitee.io/pcl_docu/` 不可用。

本仓库的文件仍完整保存在 Gitee，可正常浏览、克隆和下载；要获得可点击访问的网页站点，请使用下面的本地或第三方静态托管方式。

## 本地查看（推荐先验证）

在仓库根目录执行任一方式（都需要通过 HTTP 访问）：

```bash
# 方式一：Python 内置静态服务
python3 -m http.server 8000
# 浏览器打开 http://127.0.0.1:8000/

# 方式二：使用仓库自带脚本（默认 8000 端口，自动选择空闲端口并打开浏览器）
python3 serve_docs.py
```

> 注意：不要直接双击 HTML 以 `file://` 方式打开。页面通过 `fetch()` 加载 `pcl-zh/*.tsv` 译文文件，`file://` 下会被浏览器拦截，导致无法切换中文。

## 发布为在线站点

仓库根目录已有入口页 `index.html`，且所有链接和资源均为相对路径，可直接用于任意静态托管：

| 平台 | 部署方式 |
|---|---|
| **GitHub Pages** | ✅ 已配置：`https://aoldcat1997.github.io/pcl_document/`（分支 `main`，目录 `/`） |
| **Cloudflare Pages** | 导入 Git 仓库，构建命令留空，输出目录填 `/` |
| **Netlify / Vercel** | 导入仓库，构建命令留空，发布目录填 `/` |
| **腾讯云 EdgeOne Pages** | 导入 Git 仓库部署，国内访问可直连（绑定大陆节点自定义域名需 ICP 备案） |
| **阿里云 OSS / 腾讯云 COS** | 开启静态网站托管，将本仓库全部文件上传，默认首页设为 `index.html` |
| **自建服务器** | 将仓库目录作为 Nginx / Apache 的站点根目录即可 |

部署完成后访问站点根路径即进入 `index.html` 导航页。

## 页面说明

- **中英文切换**：教程、进阶文档及 Doxygen API 页面右下角均有「中文 / EN」按钮，语言偏好保存在浏览器 `localStorage`。
- **翻译实现**：
  - `tutorials/_static/pcl-zh-overlay.js` + `tutorials/_static/pcl-zh/<page>.tsv`
  - `advanced/_static/pcl-zh-overlay.js` + `advanced/_static/pcl-zh/<page>.tsv`
  - `doxygen-api/pcl-zh-overlay.js` + `doxygen-api/pcl-zh/dict.tsv`、`<page>.tsv`
  - 页面 HTML 中已静态注入对应的 overlay 脚本（因此无需 Python 服务也能在静态托管上生效）。
- **链接本地化**：原指向 `pointclouds.org/documentation/...`、`pcl.readthedocs.io/...` 的文档链接已改为本地相对路径，可直接跳转到仓库内对应页面。
- **源码清单页**：`doxygen-api/*_source.html` 为 Doxygen 生成的源码浏览页，保持原始代码展示。

## 目录结构

```
.
├── index.html              # 静态入口页
├── README.md               # 本说明
├── serve_docs.py           # 本地 HTTP 查看脚本
├── 文档入口.command         # macOS 双击启动脚本
├── tutorials/              # Sphinx 教程 + 中文覆盖层
├── advanced/               # Sphinx 进阶文档 + 中文覆盖层
└── doxygen-api/            # Doxygen API 参考文档 + 中文覆盖层
```

## 维护说明

- 翻译抽取/生成工具位于同级目录 `../translate_work/`（不随本仓库发布）。
- 修改译文后，需要重新生成对应 `<page>.tsv`；若新增页面，请同时确认页面 HTML 中已注入 overlay 脚本（参考 `translate_work/inject_static.py`）。
- 文档内容版权归 Point Cloud Library 及其贡献者所有。
