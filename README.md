# 教师 AI 工作站 · Teacher Agent

简体中文 | [English](README.en.md)

**面向一线教师的 AI 工作站：自然语言意图路由 + 120 项教学工作流工具 + 真实可编辑 DOCX 成果交付。**

<sub>An AI workstation for educators combining a zero-dependency natural-language intent search router, 120 structured teaching workflows, local document parsing, and editable DOCX deliverables.</sub>

[![CI](https://github.com/Piloting06/teacher-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/Piloting06/teacher-agent/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-19%20%2B%20Vite-0f172a?style=flat-square)
![Python](https://img.shields.io/badge/search__router-Python%20stdlib-0f172a?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-0f172a?style=flat-square)

> 老师只需说日常人话（如「明天这节二次函数公开课怎么上」「帮我把这份月考成绩单整理成家长会发言稿」），系统自动理解意图、路由到对应工具并补全专业参数，直接输出可编辑、可下载的 Word / 教案 / 题单等真实文档。

<p align="center">
  <img src="design/teacher-ai-home-search-refined-v1.png" width="100%" alt="教师 AI 工作站首页与自然语言搜索界面" />
</p>

## 目录结构

| 目录 | 内容 |
| --- | --- |
| `prototype/` | 主 Web 应用：React 19 + Vite 前端 + Cloudflare Worker 生成链路（`worker/`），支持本地 DOCX 生成（`docx`）与 PDF/Word/表格解析（`pdfjs-dist`、`mammoth`、`xlsx`） |
| `search_router/` | 零外部依赖的 Python 教师工具自然语言搜索路由（意图词典、工具别名与澄清规则在 `taxonomy.py`，排序打分在 `router.py`） |
| `scripts/` | 搜索索引构建、检索评测脚本（Python）与产品介绍演示文档生成脚本（Node） |
| `tests/` | Python 搜索路由单元测试（标准库 `unittest`） |
| `data/` | 检索评测语料、基线结果与生成质量验证数据（JSON） |
| `docs/` | 120 项教师全生命周期需求地图、产品站点地图、搜索路由设计、检索评测与生成链路优化文档 |
| `design/` | 界面设计定稿预览图 |

## 快速开始

### 1. 自然语言搜索路由与评测（Python 3.10+，零第三方依赖）

```bash
python3 -m unittest discover -s tests -v          # 运行搜索路由单元测试
python3 scripts/evaluate_search.py                # 运行自然语言检索评测
```

### 2. 前端工作站原型（React 19 + Vite + Worker）

```bash
cd prototype
pnpm install           # 或 npm install
pnpm run dev           # 本地开发预览
pnpm run build         # 生产构建与 Worker 打包准备
pnpm run test:sites    # Sites Worker 打包测试
pnpm run test:search   # 前端搜索引擎测试
```

> 若需启用在线大模型生成链路，请复制 `prototype/.env.example` 为 `prototype/.env.local` 并填入自己的 API Key。`.env.local` 已被 `.gitignore` 忽略，请勿提交真实密钥。

## 文档导览

- [教师AI全生命周期需求地图-v1.md](docs/教师AI全生命周期需求地图-v1.md) — 120 项教师工作工具总表
- [教师AI产品站点地图-v1.md](docs/教师AI产品站点地图-v1.md) — 信息架构与页面规划
- [搜索路由原型说明-v1.md](docs/搜索路由原型说明-v1.md) — 自然语言搜索路由设计
- [教师自然语言搜索评测-v2.md](docs/教师自然语言搜索评测-v2.md) — 检索质量与排序评测
- [生成链路深度优化-v1.md](docs/生成链路深度优化-v1.md) — 生成链路稳定性与文档导出方案

## 协作与协议

提交规范与 PR 流程见 [CONTRIBUTING.md](CONTRIBUTING.md)；本项目采用 [MIT License](LICENSE) 开源。
