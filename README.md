# Currency Converter (Alfred 6 UI)

使用 Alfred 6 原生 **Alfred UI Toolkit** 构建的实时汇率换算面板，支持 **36 种全球主流货币**、**30 天 ECB 汇率走势曲线图**（部分币种受 Frankfurter 数据源限制无历史曲线）与**智能算式输入**。

![Currency Converter 预览](./assets/screenshot.png)

## 环境要求

- macOS
- Alfred 6（支持 Alfred UI Toolkit）
- Node.js 18+（零第三方依赖）

## 安装

### 方式一：直接下载安装（推荐）

前往 [Releases](https://github.com/gp0119/alfred-currency-converter/releases/latest) 下载 `alfred-currency-converter.alfredworkflow`，双击即可导入 Alfred 使用。

### 方式二：源码软链接安装（适合开发调试）

将仓库克隆到本地，并软链接到 Alfred 的 workflows 目录：

```bash
git clone https://github.com/gp0119/alfred-currency-converter.git
ln -s "$(pwd)/alfred-currency-converter" "$HOME/Library/Application Support/Alfred/Alfred.alfredpreferences/workflows/alfred-currency-converter"
```

## 触发方式

- **关键词**：`cc`（可在 Alfred 工作流配置中修改），可带参数或简写，如 `cc 100 usd`、`cc $49.9`、`cc 500日元换美元`、`cc 199*3 eur cny`、`2.5k`、`1.5w`
- **Universal Action**：在任意应用中选中价格文本（如 `$299.00`、`¥12000`），通过 Universal Action 直接唤起并自动解析币种与金额
- **Hotkey**：可在工作流中绑定自定义快捷键一键唤起

## 货币设置

点击右上角齿轮图标或按 `⌘,` 打开设置。可以从全部 36 种货币中选择默认源货币和目标货币；保存后下次唤起生效（启动命令中指定的币种优先）。

用 `+` 和 `−` 管理常用货币，拖动调整顺序。保存后，源货币与目标货币下拉菜单仅显示常用货币并按该顺序排列；若列表为空，可从下拉菜单直接进入设置添加。

首次打开时会自动导入已有的 Alfred 货币偏好。如需重置，点击面板中的「恢复默认设置」并保存。

## 工作流配置

在 Alfred 的 **Workflow Configuration** 中可调整以下选项：

- **触发关键词**（`keyword`，默认 `cc`）：唤起汇率换算面板的关键词
- **自动粘贴**（`auto_paste`，默认关闭）：关闭时仅复制到剪贴板，开启后按回车自动粘贴到当前应用

## 工具栏与快捷键

右上角工具栏依次提供：**互换币种**、**复制换算数值**、**刷新实时汇率**、**快捷键与用法**、**货币设置**、**关闭窗口**。

- `↩`：复制换算结果并关闭窗口（可在配置中开启自动粘贴）
- `⌘⇧↩`：复制完整换算式（如 `100 USD = 671.24 CNY`）并关闭
- `⌘C` / `⌘⇧C`：仅复制换算数值 / 仅复制完整换算式（不关闭窗口）
- `⌘S`：一键互换源货币与目标货币
- `⌘,`：打开货币设置
- `⌘R`：强制刷新实时汇率与 30 天历史走势
- `⌘?`：查看快捷键与智能输入速查卡
- `⎋`：关闭快捷键说明弹窗或主窗口
