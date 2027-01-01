# 考研政治研习（随身 PWA）

移动端优先、支持离线与桌面全屏安装的考研政治预习、讲义背诵与刷题站点，通过 GitHub Actions 自动部署至 GitHub Pages。

## 在线地址

`https://changer-czh.github.io/kaoyan-zhengzhi/`

## 目录说明

- `老师讲义/`：原版讲义图片（同步复制至 `site/public/notes/`）
- `基础预习/`：基础过关 `.docx` 题库
- `周测/`：每周真题周测 `.docx`
- `scripts/`：图标生成与 `.docx` 题干抽取辅助脚本
- `site/`：Vite + React + TypeScript PWA 前端工程

## 本地开发与构建

```bash
cd site
npm install
npm run dev
npm run build
```

## 更新资料流程

1. 将新的 `.docx` 或讲义图片放入对应文件夹。
2. 运行 `node scripts/extract-docx.mjs <docx路径>` 辅助抽取题干与选项（可选），整理并校对答案解析后更新 `site/src/data/` 与 `site/src/data/version.ts`。
3. 提交并推送至 `main` 分支，GitHub Actions 会自动重新构建并发布；手机端下次打开时会弹出轻量更新提示，点击即可刷新到最新题库。
