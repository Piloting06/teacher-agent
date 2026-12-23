# 协作与提交规范

本仓库遵循 Conventional Commits + 分支开发 + PR 合并的流程。规范的目标：历史可读、改动可查、敏感信息不进库。

## 1. 分支规范

从 `main` 拉出功能分支，命名 `类型/简短描述`：

| 前缀 | 用途 | 示例 |
|---|---|---|
| `feat/` | 新功能 | `feat/essay-grading-tool` |
| `fix/` | 缺陷修复 | `fix/search-router-subject-miss` |
| `docs/` | 文档 | `docs/competitive-notes-v2` |
| `refactor/` | 重构（不改行为） | `refactor/worker-prompt-split` |
| `test/` | 补测试 | `test/generation-api-cases` |
| `chore/` | 构建、依赖、配置 | `chore/upgrade-vite` |

> 个人快速迭代允许直接提交 `main`，但涉及生成链路、搜索排序、构建脚本的改动一律走 PR。

## 2. 提交信息规范（Conventional Commits）

格式：`类型(可选范围): 中文描述`，描述用祈使句、不加句号，首行 ≤ 50 字为宜。

```
feat(search): 支持无年级学科时直接返回结果
fix(worker): 修复 DOCX 导出时段落样式丢失
docs: 补充竞品拆解结论到优化清单
chore: 升级 vite 至 6.4.2
```

| 类型 | 用途 |
|---|---|
| `feat` | 新功能 |
| `fix` | 缺陷修复 |
| `docs` | 仅文档变更 |
| `style` | 格式调整（不影响含义） |
| `refactor` | 重构，既非新增也非修复 |
| `perf` | 性能优化 |
| `test` | 测试补充或修正 |
| `chore` | 构建、依赖、工具链、配置 |

范围（可选）：`search`（搜索路由/评测）、`worker`（生成链路）、`ui`（前端界面）、`sites`（Sites 打包）、`docs`、`ci`。

一次提交只做一件事；大改动拆成多个提交，让每条提交可独立回滚。

## 3. PR 规范

1. **开 PR 前自测**：`prototype` 下 `npm run build`、`npm run test:sites`、`npm run test:search` 通过；改了 Python 侧则 `python3 -m unittest discover -s tests` 通过。
2. **使用模板**：PR 描述使用内置模板（背景/改动/自测/截图），UI 改动必须附前后对比截图。
3. **小步合并**：单个 PR 控制在 ~400 行有效改动以内；跨模块改动拆 PR。
4. **合并方式**：默认 squash merge，合并信息沿用规范的提交标题；合并后删除分支。
5. **CI 红灯不合入**：推送与 PR 自动触发测试（`.github/workflows/ci.yml`），失败必须修复后再合。
6. **敏感信息检查**：提交前确认 diff 中无 API Key、`.env.local`、内网地址、真实师生数据。

## 4. 记录约定

- 产品决策、评测结论沉淀到 `docs/`，文件名带版本号（`-v1`、`-v2`），新版本另起新文件不覆盖旧版。
- 每轮竞品/质量审计单独建 `audit-<主题>-<日期>/` 目录，保留原始截图与结论文档。
- 评测语料与结果数据放 `data/`，命名带版本（`-v1`、`-v2`）。
